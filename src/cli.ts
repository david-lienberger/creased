#!/usr/bin/env node
/** See `usage` below or the README. */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { jpeg, pagesOf, png } from './pages.ts';
import { photograph } from './photograph.ts';
import { PRESETS, scene, type Preset } from './presets.ts';
import { print } from './print.ts';
import { seeded } from './random.ts';
import { make, readRecipe, truthOf } from './recipe.ts';

const usage = `usage:
  make [recipe.json] <folder>   invent invoices and photograph them
  photo <file.pdf> <folder>     photograph pages you already have

  --preset ${Object.keys(PRESETS).join('|')}
  --count n    how many
  --seed s     same seed, same result
  --jobs n     processes at once (make only)`;

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		preset: { type: 'string' },
		count: { type: 'string' },
		seed: { type: 'string' },
		jobs: { type: 'string', default: '1' },
		share: { type: 'string', default: '0/1' }
	}
});
const [command, ...rest] = positionals;
const fail = (message: string): never => {
	console.error(message);
	process.exit(1);
};
const whole = (text: string, name: string) =>
	/^[1-9]\d*$/.test(text) ? Number(text) : fail(`--${name} must be a whole number above 0`);
if (values.preset && !(values.preset in PRESETS)) fail(usage);

async function makeAll(out: string, file?: string) {
	const recipe = readRecipe(file ? JSON.parse(readFileSync(file, 'utf8')) : {});
	if (values.seed) recipe.seed = values.seed;
	if (values.count) recipe.count = whole(values.count, 'count');
	if (values.preset) recipe.photo.preset = values.preset as Preset;
	mkdirSync(out, { recursive: true });
	const jobs = Math.min(whole(values.jobs, 'jobs'), recipe.count);
	if (jobs > 1) {
		const self = fileURLToPath(import.meta.url);
		const args = process.argv
			.slice(2)
			.filter((a, i, all) => a !== '--jobs' && all[i - 1] !== '--jobs' && !a.startsWith('--jobs='));
		const codes = await Promise.all(
			Array.from(
				{ length: jobs },
				(_, i) =>
					new Promise((done) =>
						spawn(process.execPath, [self, ...args, '--share', `${i}/${jobs}`], {
							stdio: 'inherit'
						}).on('close', done)
					)
			)
		);
		process.exit(codes.some((c) => c !== 0) ? 1 : 0);
	}
	const [share, shares] = values.share.split('/').map(Number);
	for (let n = 1; n <= recipe.count; n++) {
		if (n % shares !== share) continue;
		const made = await make(recipe, n);
		const name = join(out, made.seed);
		const has = (o: (typeof recipe.output)[number]) => recipe.output.includes(o);
		if (has('pdf')) writeFileSync(`${name}.pdf`, made.pdf);
		if (has('truth')) writeFileSync(`${name}.json`, JSON.stringify(truthOf(made), null, 1));
		made.pages.forEach((p, k) => {
			if (has('page')) writeFileSync(`${name}-p${k + 1}.png`, png(p.clean));
			if (p.photo)
				writeFileSync(`${name}-p${k + 1}.jpg`, jpeg(p.photo.image, p.scene.photo.quality));
		});
		console.log(name);
	}
}

async function photoAll(pdf: string, out: string) {
	mkdirSync(out, { recursive: true });
	const pages = await pagesOf(new Uint8Array(readFileSync(pdf)));
	const count = whole(values.count ?? '1', 'count');
	for (const [n, page] of pages.entries())
		for (let k = 1; k <= count; k++) {
			const seed = `${values.seed ?? '1'}-${n + 1}-${k}`;
			const s = scene((values.preset ?? 'kitchen') as Preset, seed);
			[s.paper.width, s.paper.height] = page.size;
			const mm = page.image.width / page.size[0];
			const printed = print(page.image, s.printer, mm, seeded(seed + 'print'));
			const back = s.paper.showThrough > 0 ? (pages[n + 1] ?? pages[0]).image : null;
			const photo = photograph(printed, s, seed, page.words, back);
			const name = join(out, `${basename(pdf, '.pdf')}-p${n + 1}-${k}`);
			writeFileSync(`${name}.jpg`, jpeg(photo.image, s.photo.quality));
			writeFileSync(
				`${name}.json`,
				JSON.stringify({ seed, scene: s, sheet: photo.sheet, words: photo.words })
			);
			console.log(`${name}.jpg`);
		}
}

try {
	if (command === 'make' && rest.length === 2) await makeAll(rest[1], rest[0]);
	else if (command === 'make' && rest.length === 1) await makeAll(rest[0]);
	else if (command === 'photo' && rest.length === 2) await photoAll(rest[0], rest[1]);
	else fail(usage);
} catch (e) {
	fail(e instanceof Error ? e.message : String(e));
}
