/**
 * Every sheet of paper in the video, made by creased itself.
 *
 *   node docs/video/assets.ts out/ fonts/ [part of parts]
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, GlobalFonts, type SKRSContext2D } from '@napi-rs/canvas';
import { merge, photograph, print, scene, seeded } from '../../src/index.ts';
import type { Gray, Preset, Scene } from '../../src/index.ts';
import { jpeg } from '../../src/pages.ts';
import { project } from '../../src/paper.ts';
import { make, readRecipe, truthOf } from '../../src/recipe.ts';

const [out, fonts, part = '0', parts = '1'] = process.argv.slice(2);
for (const [file, name] of [
	['martian-mono-latin-800-normal.woff2', 'Black'],
	['martian-mono-latin-400-normal.woff2', 'Mono']
])
	GlobalFonts.registerFromPath(join(fonts, file), name);
for (const d of ['title', 'end', 'fold', 'steps', 'hook', 'wall', 'one'])
	mkdirSync(join(out, d), { recursive: true });

const jobs: [file: string, run: () => void | Promise<void>][] = [];
const save = (file: string, g: Gray, q = 92) => writeFileSync(join(out, file), jpeg(g, q));

/** 0 before `from`, 1 after `to`, smooth between. */
const ramp = (t: number, from: number, to: number) => {
	const k = Math.max(0, Math.min(1, (t - from) / (to - from)));
	return 1 - (1 - k) ** 3;
};
/** Jumps to each value at its beat, as fast as a hand. */
const hits = (t: number, list: [at: number, value: number][], time = 0.16) =>
	list.reduce((v, [at, value]) => v + (value - v) * ramp(t, at, at + time), 0);

// The title and the end are printed on wide sheets.
const [W, H, MM] = [320, 180, 12];
/** Drawn once, used for many frames. */
const once = <T>(f: () => T) => {
	let v: T | undefined;
	return () => (v ??= f());
};
function sheet(draw: (ctx: SKRSContext2D) => void): Gray {
	const c = createCanvas(W * MM, H * MM);
	const ctx = c.getContext('2d');
	ctx.fillStyle = '#fff';
	ctx.fillRect(0, 0, c.width, c.height);
	ctx.fillStyle = '#000';
	ctx.scale(MM, MM);
	draw(ctx);
	const px = ctx.getImageData(0, 0, c.width, c.height).data;
	return {
		width: c.width,
		height: c.height,
		data: Uint8Array.from({ length: c.width * c.height }, (_, i) => px[4 * i])
	};
}
const text = (ctx: SKRSContext2D, s: string, x: number, y: number, size: number, font = 'Mono') => {
	ctx.font = `${size}px ${font}`;
	ctx.fillText(s, x, y);
};
const wide = (over: object): Scene =>
	merge<Scene>(scene('desk', 'video'), {
		photo: { width: 1920, height: 1080 },
		paper: { width: W, height: H, curl: 0, creases: [], showThrough: 0 },
		printer: { dotPitch: 0, wear: 0.05 },
		camera: { pitch: 0, yaw: 0, roll: 0, shift: [0, 0], distance: 520, noise: 1.2 },
		light: { angle: 215, direct: 0.7, exposure: 238 },
		table: { brightness: 26, texture: 0.5, borders: 0, dark: 20 },
		...over
	});

const taglines = [
	'Invents invoices',
	'and photographs them: folded,',
	'crumpled, half in the shade.'
];
const title = [0, 1, 2, 3].map((n) =>
	once(() =>
		sheet((ctx) => {
			text(ctx, 'creased', 50, 94, 48, 'Black');
			taglines.slice(0, n).forEach((s, i) => text(ctx, s, 52, 114 + i * 11.5, 8));
		})
	)
);
for (let f = 0; f < 120; f++) {
	const t = f / 30;
	const file = `title/${String(f).padStart(3, '0')}.jpg`;
	jobs.push([
		file,
		() => {
			const s = merge<Scene>(wide({}), {
				paper: {
					crumple: {
						depth: hits(t, [
							[0.5, 6],
							[1, 13],
							[1.5, 24],
							[2, 11]
						]),
						facet: 40,
						pattern: 11
					}
				},
				camera: {
					fill: 1.22 - 0.34 * ramp(t, 2, 2.6) - 0.02 * (t > 2 ? t - 2 : 0),
					roll: -2.5 * ramp(t, 2, 2.6),
					pitch: 6 * ramp(t, 2, 2.6),
					yaw: 9 * ramp(t, 2, 2.6)
				}
			});
			const n = t < 2 ? 0 : 3;
			save(file, photograph(title[n](), s, 'video').image);
		}
	]);
}

const end = once(() =>
	sheet((ctx) => {
		text(ctx, 'creased', 50, 94, 48, 'Black');
		text(ctx, 'For testing and training document readers.', 52, 112, 6.6);
		text(ctx, 'No model, no graphics card, no network.', 52, 122.5, 6.6);
		text(ctx, '$ node src/cli.ts make out', 52, 135, 8);
		text(ctx, 'MIT licence', 52, 146, 6.6);
	})
);
for (let f = 0; f < 75; f++) {
	const t = f / 30;
	const file = `end/${String(f).padStart(3, '0')}.jpg`;
	jobs.push([
		file,
		() => {
			const s = merge<Scene>(wide({}), {
				paper: {
					crumple: {
						depth:
							46 +
							hits(t, [
								[0.02, -10],
								[0.5, -28],
								[1, -39],
								[1.5, -43]
							]),
						facet: 40,
						pattern: 4
					}
				},
				camera: { fill: 0.72 + 0.5 * ramp(t, 0, 1.9), roll: 8 - 8 * ramp(t, 0, 1.6) }
			});
			save(file, photograph(end(), s, 'video').image);
		}
	]);
}

// One invoice through the whole program.
const recipe = readRecipe({
	seed: 'film',
	output: ['photo', 'truth'],
	invoice: {
		language: 'en',
		trade: 'bicycle',
		currency: 'EUR',
		lines: 11,
		columns: ['number', 'text', 'quantity', 'unit', 'price', 'amount'],
		numbers: '1,234.50',
		vat: 20,
		discount: null,
		look: { font: 'sans', size: 9.5, table: 'stripes', shade: 0.8, band: false }
	},
	photo: {
		preset: 'train',
		paper: {
			creases: [{ at: 150, angle: 20, slant: 0.4 }],
			crumple: { depth: 9, facet: 30, pattern: 6 },
			curl: 1,
			showThrough: 0.05,
			below: null
		},
		printer: { dotPitch: 0.68, dotMin: 0.09, wear: 0.1 },
		camera: {
			pitch: 6,
			yaw: -5,
			roll: 3,
			fill: 0.93,
			shift: [0, 0],
			defocus: [0.8, 1.1],
			shake: { length: 4, angle: 35 },
			noise: 3,
			smoothing: 0.6,
			sharpening: 0.8
		},
		light: {
			direct: 0.55,
			exposure: 210,
			shadows: [{ from: 0.52, to: 2, angle: 8, soft: 0.02, dark: 0.45 }]
		},
		table: { brightness: 60, borders: 1, texture: 3 }
	}
});
let cached: Awaited<ReturnType<typeof make>> | null = null;
const film = async () => (cached ??= await make({ ...recipe, output: ['truth'] }, 1));

jobs.push([
	'steps/truth.json',
	async () => {
		const made = await make(recipe, 1);
		const [{ clean, words, scene: s }] = made.pages;
		const mm = clean.width / s.paper.width;
		save('steps/page.jpg', clean);
		const printed = print(clean, s.printer, mm, seeded('film-print'));
		save('steps/print.jpg', printed);
		photograph(printed, s, 'film', words, clean, (step, image) => save(`steps/${step}.jpg`, image));
		writeFileSync(join(out, 'steps/truth.json'), JSON.stringify(truthOf(made)));
	}
]);
// more pictures than elsewhere: this is the one to look at
for (let f = 0; f < 216; f++) {
	const t = f / 72;
	const file = `fold/${String(f).padStart(3, '0')}.jpg`;
	jobs.push([
		file,
		async () => {
			const [{ clean, scene: base }] = (await film()).pages;
			const side = ramp(t, 0, 2 / 3);
			const s = merge<Scene>(base, {
				photo: { width: 1920, height: 1080 },
				paper: {
					creases: [{ at: 150, angle: hits(t, [[0.5, 34]], 0.125), slant: 0.4 }],
					crumple: {
						depth: hits(
							t,
							[
								[1.5, 8],
								[1.75, 17]
							],
							0.125
						),
						facet: 30,
						pattern: 6
					}
				},
				camera: {
					pitch: -60 * side,
					yaw: 0,
					roll: 24 * side + 5.76 * t,
					fill: 0.94 - 0.024 * t,
					distance: 700,
					noise: 1,
					shake: { length: 0 },
					defocus: [0.5, 0.5]
				},
				light: { angle: 90, direct: 0.8, exposure: 225, shadows: [] },
				table: { brightness: 26, texture: 0.5, borders: 0, dark: 20 }
			});
			const printed = print(clean, { ...s.printer, dotPitch: 0 }, clean.width / 210, seeded('p'));
			save(file, photograph(printed, s, 'film', [], clean).image);
			const { place } = project(s);
			const grid = [];
			for (let j = 0; j <= 54; j++)
				for (let i = 0; i <= 38; i++) {
					const [x, y] = place((i / 38) * s.paper.width, (j / 54) * s.paper.height);
					grid.push([+x.toFixed(1), +y.toFixed(1)]);
				}
			writeFileSync(join(out, file.replace('jpg', 'json')), JSON.stringify(grid));
		}
	]);
}

const kinds: Preset[] = ['kitchen', 'pocket', 'train', 'storm', 'pocket'];
const wall = (n: number, preset: Preset, photo: object) =>
	make(
		readRecipe({
			seed: 'wall',
			output: ['photo'],
			invoice: { look: { band: { oneOf: [true, false] } } },
			photo: { preset, ...photo }
		}),
		n
	);
for (let n = 0; n < 1000; n++) {
	const file = `wall/${String(n).padStart(3, '0')}.jpg`;
	jobs.push([
		file,
		async () => {
			const preset = kinds[Math.floor(seeded(`kind ${n}`)() * kinds.length)];
			const small = await wall(n, preset, { photo: { width: 480, height: 640 } });
			const { image, words } = small.pages[0].photo!;
			const boxes = words.map((w) => [
				/amount$|^total$|^vat$|^subtotal$/.test(w.field ?? '') ? 1 : 0,
				...w.corners.flat().map((v) => Math.round(v * 10) / 10)
			]);
			writeFileSync(join(out, file.replace('jpg', 'json')), JSON.stringify(boxes));
			save(file, image);
		}
	]);
}
for (const n of (process.env.HOOK ?? '').split(',').filter(Boolean).map(Number))
	jobs.push([
		`hook/${n}.jpg`,
		async () =>
			save(`hook/${n}.jpg`, (await wall(n, kinds[n % kinds.length], {})).pages[0].photo!.image)
	]);

// One recipe, one value changed at a time; the seed keeps all the others.
const values = { language: 'en', font: 'sans', dark: 0 };
for (const [n, change] of [{}, { language: 'fr' }, { font: 'mono' }, { dark: 0.5 }].entries()) {
	const { language, font, dark } = Object.assign(values, change);
	const recipe = readRecipe({
		seed: '42',
		output: ['photo'],
		invoice: { language, lines: 9, look: { font, table: 'stripes' } },
		photo: {
			preset: 'kitchen',
			paper: { crumple: { depth: 20, facet: 32, pattern: 6 } },
			camera: { shake: { length: 0 } },
			light: {
				direct: 0.6,
				exposure: 222,
				shadows: [{ from: 0.6, to: 2, angle: 14, soft: 0.02, dark }]
			}
		}
	});
	jobs.push([
		`one/${n}.jpg`,
		async () => save(`one/${n}.jpg`, (await make(recipe, 1)).pages[0].photo!.image)
	]);
}

const only = process.env.ONLY;
for (const [k, [file, run]] of jobs.entries())
	if (
		k % Number(parts) === Number(part) &&
		!existsSync(join(out, file)) &&
		(!only || file.startsWith(only))
	)
		await run();
