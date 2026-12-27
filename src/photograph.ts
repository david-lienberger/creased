/** Printed page → photo: table, sheet, light and shadows, then lens, hand, sensor and phone. */
import { project } from './paper.ts';
import { seeded, type Random } from './random.ts';
import type { Gray, PlacedWord, Point, Scene, Word } from './types.ts';

/** Size of the triangles the sheet is made of; ridges of crumpled paper need small ones. */
const MESH = 5;
const FINE_MESH = 1.5;
const RAD = Math.PI / 180;

function table(scene: Scene, r: Random): Float32Array {
	const { width: w, height: h } = scene.photo;
	const { brightness, texture, borders, dark } = scene.table;
	const out = new Float32Array(w * h);
	const waves = Array.from({ length: 4 }, () => [
		r.between(-1, 1) / 60,
		r.between(-1, 1) / 60,
		r() * 6
	]);
	// straight edges (tray, table, window sill) with something dark behind
	const edges = Array.from({ length: Math.round(borders) }, () => {
		const a = r.pick([0, 90, 180, 270]) * RAD + r.between(-0.08, 0.08);
		const size = Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h;
		return [Math.cos(a), Math.sin(a), size * r.between(0.4, 0.49), r.between(4, 14)];
	});
	// sin(ax + by + c), taken apart so that no sine is needed per pixel
	const along = (f: (v: number) => number) =>
		waves.map(([a]) => Float64Array.from({ length: w }, (_, x) => f(a * x)));
	const [sin, cos] = [along(Math.sin), along(Math.cos)];
	for (let y = 0, i = 0; y < h; y++) {
		const cy = waves.map(([, b, c]) => Math.cos(b * y + c));
		const sy = waves.map(([, b, c]) => Math.sin(b * y + c));
		for (let x = 0; x < w; x++, i++) {
			let v = brightness;
			for (let n = 0; n < waves.length; n++) v += texture * (sin[n][x] * cy[n] + cos[n][x] * sy[n]);
			for (const [a, b, c, wide] of edges) {
				const d = (x - w / 2) * a + (y - h / 2) * b - c;
				if (d > wide) v = dark;
				else if (d > 0) v = brightness * 1.35;
			}
			out[i] = v;
		}
	}
	return out;
}

/** Draw the sheet into `into`, which holds the light coming from each place. */
function lay(
	into: Float32Array,
	page: Gray,
	back: Gray | null,
	scene: Scene,
	moved: Point,
	blank: boolean
) {
	const { width: w, height: h } = scene.photo;
	const { width: W, height: H, white, showThrough } = scene.paper;
	const view = project(scene);
	const mesh = scene.paper.crumple.depth > 0 ? FINE_MESH : MESH;
	const nx = Math.ceil(W / mesh);
	const ny = Math.ceil(H / mesh);
	const vertices: { p: Point; u: number; v: number; light: number }[] = [];
	for (let j = 0; j <= ny; j++)
		for (let i = 0; i <= nx; i++) {
			const [x, y] = [(i / nx) * W, (j / ny) * H];
			const p = view.place(x, y);
			vertices.push({
				p: [p[0] + moved[0], p[1] + moved[1]],
				u: (i / nx) * (page.width - 1.01),
				v: (j / ny) * (page.height - 1.01),
				light: view.light(x, y)
			});
		}
	const sum = new Float32Array(w * h);
	const cover = new Uint8Array(w * h);
	const S = 2;
	const sample = (g: Gray, u: number, v: number) => {
		const x = u | 0;
		const y = v | 0;
		const [fx, fy] = [u - x, v - y];
		const k = y * g.width + x;
		const d = g.data;
		return (
			(d[k] * (1 - fx) + d[k + 1] * fx) * (1 - fy) +
			(d[k + g.width] * (1 - fx) + d[k + g.width + 1] * fx) * fy
		);
	};
	const triangle = (a: number, b: number, c: number) => {
		const [A, B, C] = [vertices[a], vertices[b], vertices[c]];
		const [ax, ay, bx, by, cx, cy] = [...A.p, ...B.p, ...C.p].map((n) => n * S);
		const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
		if (Math.abs(area) < 1e-6) return;
		const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5));
		const x1 = Math.min(w * S - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
		const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5));
		const y1 = Math.min(h * S - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
		for (let y = y0; y <= y1; y++)
			for (let x = x0; x <= x1; x++) {
				const [px, py] = [x + 0.5, y + 0.5];
				const kb = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area;
				const kc = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area;
				const ka = 1 - kb - kc;
				if (ka < 0 || kb < 0 || kc < 0) continue;
				const k = ((y / S) | 0) * w + ((x / S) | 0);
				if (cover[k] >= S * S) continue;
				const u = A.u * ka + B.u * kb + C.u * kc;
				const v = A.v * ka + B.v * kb + C.v * kc;
				let value = blank ? 1 : sample(page, u, v) / 255;
				if (back && !blank)
					value *= 1 - showThrough * (1 - sample(back, page.width - 1.01 - u, v) / 255);
				sum[k] +=
					(0.06 + 0.94 * value) * white * 255 * (A.light * ka + B.light * kb + C.light * kc);
				cover[k]++;
			}
	};
	for (let j = 0; j < ny; j++)
		for (let i = 0; i < nx; i++) {
			const k = j * (nx + 1) + i;
			triangle(k, k + 1, k + nx + 2);
			triangle(k, k + nx + 2, k + nx + 1);
		}
	// the paper takes away light around it
	const near = blurred(
		Float32Array.from(cover, (c) => c / (S * S)),
		w,
		h,
		9
	);
	for (let i = 0; i < into.length; i++) {
		const c = cover[i] / (S * S);
		if (c < 1) into[i] *= 1 - 0.45 * near[i];
		into[i] = into[i] * (1 - c) + sum[i] / (S * S);
	}
}

/** Running average, three times: close to a wide Gaussian at any width. */
function wide(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
	const r = Math.max(1, Math.round(sigma));
	const pass = (a: Float32Array, lines: number, length: number, next: number, step: number) => {
		const out = new Float32Array(a.length);
		for (let l = 0; l < lines; l++) {
			const o = l * next;
			let sum = a[o] * (r + 1);
			for (let k = 1; k <= r; k++) sum += a[o + Math.min(length - 1, k) * step];
			for (let k = 0; k < length; k++) {
				out[o + k * step] = sum / (2 * r + 1);
				sum += a[o + Math.min(length - 1, k + r + 1) * step] - a[o + Math.max(0, k - r) * step];
			}
		}
		return out;
	};
	let a = src;
	for (let n = 0; n < 3; n++) a = pass(pass(a, h, w, w, 1), w, h, 1, w);
	return a;
}

function blurred(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
	if (sigma < 0.25) return src;
	if (sigma > 4) return wide(src, w, h, sigma);
	const r = Math.ceil(sigma * 2.5);
	const kernel = Array.from({ length: r + 1 }, (_, i) => Math.exp(-(i ** 2) / (2 * sigma * sigma)));
	const total = 2 * kernel.reduce((a, b) => a + b, 0) - 1;
	const mid = src.map((v) => v / total);
	for (let k = 1; k <= r; k++) {
		const f = kernel[k] / total;
		for (let y = 0; y < h; y++) {
			const o = y * w;
			for (let x = 0; x < w; x++)
				mid[o + x] += f * (src[o + (x < k ? 0 : x - k)] + src[o + (x + k < w ? x + k : w - 1)]);
		}
	}
	const out = mid.map((v) => v / total);
	for (let k = 1; k <= r; k++) {
		const f = kernel[k] / total;
		for (let y = 0; y < h; y++) {
			const o = y * w;
			const up = Math.max(0, y - k) * w;
			const down = Math.min(h - 1, y + k) * w;
			for (let x = 0; x < w; x++) out[o + x] += f * (mid[up + x] + mid[down + x]);
		}
	}
	return out;
}

/** Movement during the exposure: the picture is spread along a slightly bent path. */
function shaken(
	src: Float32Array,
	w: number,
	h: number,
	shake: Scene['camera']['shake'],
	r: Random
) {
	if (shake.length < 0.5) return src;
	const n = Math.max(3, Math.ceil(shake.length * 1.5));
	const bend = r.between(-0.35, 0.35);
	const path = Array.from({ length: n }, (_, i) => {
		const t = i / (n - 1) - 0.5;
		const a = shake.angle * RAD + bend * t * 2;
		return [t * shake.length * Math.cos(a), t * shake.length * Math.sin(a)];
	});
	const out = new Float32Array(src.length);
	for (const [dx, dy] of path) {
		const [ix, iy] = [Math.floor(dx), Math.floor(dy)];
		const [fx, fy] = [dx - ix, dy - iy];
		for (let y = 0, i = 0; y < h; y++) {
			const y0 = Math.max(0, Math.min(h - 1, y + iy)) * w;
			const y1 = Math.max(0, Math.min(h - 1, y + iy + 1)) * w;
			for (let x = 0; x < w; x++, i++) {
				const x0 = Math.max(0, Math.min(w - 1, x + ix));
				const x1 = Math.max(0, Math.min(w - 1, x + ix + 1));
				out[i] +=
					((src[y0 + x0] * (1 - fx) + src[y0 + x1] * fx) * (1 - fy) +
						(src[y1 + x0] * (1 - fx) + src[y1 + x1] * fx) * fy) /
					n;
			}
		}
	}
	return out;
}

/** The stages of a photo, in order. */
export const STEPS = ['table', 'paper', 'shadow', 'focus', 'shake', 'noise', 'phone'] as const;
export type Step = (typeof STEPS)[number];

export interface Photo {
	image: Gray;
	/** Corners of the sheet in the photo, clockwise from the top left. */
	sheet: [Point, Point, Point, Point];
	words: PlacedWord[];
}

/**
 * @param page the printed page (see print.ts), any resolution
 * @param back what is printed on the back, or null
 */
export function photograph(
	page: Gray,
	scene: Scene,
	seed: string,
	words: Word[] = [],
	back: Gray | null = null,
	/** Called with the picture after every stage, for looking at how a photo comes about. */
	onStep?: (step: Step, image: Gray) => void
): Photo {
	const r = seeded(seed + 'photo');
	const { width: w, height: h } = scene.photo;
	const { camera, light, paper } = scene;
	let px: Float32Array = table(scene, r);
	const picture = (): Gray => ({
		data: Uint8Array.from(px, (v) => Math.max(0, Math.min(255, v))),
		width: w,
		height: h
	});
	const show = (step: Step) => onStep?.(step, picture());
	show('table');
	const view = project(scene);
	const [p0, p1] = [view.place(0, 0), view.place(paper.width, 0)];
	const mm = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / paper.width;
	if (paper.below) lay(px, page, null, scene, [paper.below[0] * mm, paper.below[1] * mm], true);
	lay(px, page, back, scene, [0, 0], false);

	show('paper');

	const bands = light.shadows.map((s) => ({
		...s,
		cos: Math.cos(s.angle * RAD),
		sin: Math.sin(s.angle * RAD)
	}));
	const step = (d: number, soft: number) => 1 / (1 + Math.exp(-d / soft));
	for (let y = 0, i = 0; y < h; y++)
		for (let x = 0; x < w; x++, i++) {
			let v = (px[i] / 255) * (light.exposure / paper.white);
			for (const s of bands) {
				const d = ((x - w / 2) * s.cos + (y - h / 2) * s.sin) / w + 0.5;
				v *= 1 - s.dark * step(d - s.from, s.soft) * step(s.to - d, s.soft);
			}
			px[i] = v;
		}

	show('shadow');
	const [sharp, soft] = [Math.min(...camera.defocus), Math.max(...camera.defocus)];
	const a = blurred(px, w, h, sharp);
	if (soft - sharp > 0.2) {
		const b = blurred(px, w, h, soft);
		const down = camera.defocus[1] > camera.defocus[0];
		px = a.map((v, i) => {
			const t = Math.floor(i / w) / h;
			const k = down ? t : 1 - t;
			return v * (1 - k) + b[i] * k;
		});
	} else px = a;
	show('focus');
	px = shaken(px, w, h, camera.shake, r);
	show('shake');
	// more light, less visible noise
	for (let i = 0; i < px.length; i++)
		px[i] +=
			camera.noise * (0.5 + 6 / Math.sqrt(Math.max(4, px[i]))) * (r() + r() + r() - 1.5) * 1.6;
	show('noise');
	// the phone smooths the noise away and sharpens what is left
	if (camera.smoothing > 0) {
		const b = blurred(px, w, h, 0.9);
		px = px.map((v, i) => v * (1 - camera.smoothing) + b[i] * camera.smoothing);
	}
	if (camera.sharpening > 0) {
		const b = blurred(px, w, h, 1.6);
		px = px.map((v, i) => v + 1.6 * camera.sharpening * (v - b[i]));
	}
	show('phone');
	return {
		image: picture(),
		sheet: [
			view.place(0, 0),
			view.place(paper.width, 0),
			view.place(paper.width, paper.height),
			view.place(0, paper.height)
		],
		words: words.map(({ text, field, x, y, width, height }) => ({
			text,
			...(field ? { field } : {}),
			corners: [
				view.place(x, y),
				view.place(x + width, y),
				view.place(x + width, y + height),
				view.place(x, y + height)
			]
		}))
	};
}
