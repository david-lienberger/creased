/** The sheet in space: creased, crumpled, curled, seen by a camera. Lengths in millimetres. */
import { crumpled } from './crumple.ts';
import type { Point, Scene } from './types.ts';

const RAD = Math.PI / 180;
/** How far from a crease the paper is bent, not flat. */
const CREASE_RADIUS = 3;

export interface Projection {
	/** Millimetres from the top left of the sheet → pixel in the photo. */
	place(x: number, y: number): Point;
	/** Light on the paper there, 1 where it is flat. */
	light(x: number, y: number): number;
}

/**
 * Paper does not stretch: along its height the sheet is a curve whose slope changes at the creases,
 * and the position on it is the length along that curve. A slanted crease is one whose place
 * depends on x.
 */
export function project(scene: Scene): Projection {
	const { paper, camera, light, photo } = scene;
	const { width: W, height: H } = paper;
	const crumple = paper.crumple.depth > 0 ? crumpled(paper.crumple, W, H) : null;
	const slope = (x: number, y: number) => {
		let a = 0;
		for (const c of paper.creases) {
			const at = c.at + Math.tan(c.slant * RAD) * (x - W / 2);
			a += c.angle * (0.5 - 0.5 * Math.tanh((y - at) / CREASE_RADIUS));
			a -= c.angle / 2;
		}
		// curl: a flat arch along the height
		return a * RAD + ((4 * paper.curl) / H) * (1 - (2 * y) / H);
	};
	const STEPS = 297;
	const COLUMNS = 8;
	const across: { along: Float64Array; up: Float64Array }[] = [];
	for (let c = 0; c <= COLUMNS; c++) {
		const along = new Float64Array(STEPS + 1);
		const up = new Float64Array(STEPS + 1);
		for (let k = 0; k < STEPS; k++) {
			const a = slope((c / COLUMNS) * W, ((k + 0.5) / STEPS) * H);
			along[k + 1] = along[k] + (Math.cos(a) * H) / STEPS;
			up[k + 1] = up[k] + (Math.sin(a) * H) / STEPS;
		}
		// the sheet rests on the table at its lowest point
		const low = Math.min(...up);
		for (let k = 0; k <= STEPS; k++) up[k] -= low;
		across.push({ along, up });
	}
	const at = (list: 'along' | 'up', x: number, y: number) => {
		const c = Math.max(0, Math.min(COLUMNS - 1e-6, (x / W) * COLUMNS));
		const k = Math.max(0, Math.min(STEPS - 1e-6, (y / H) * STEPS));
		const [c0, k0] = [Math.floor(c), Math.floor(k)];
		const [fc, fk] = [c - c0, k - k0];
		const [p, q] = [across[c0][list], across[c0 + 1][list]];
		return (
			(p[k0] * (1 - fk) + p[k0 + 1] * fk) * (1 - fc) + (q[k0] * (1 - fk) + q[k0 + 1] * fk) * fc
		);
	};

	const [sp, cp] = [Math.sin(camera.pitch * RAD), Math.cos(camera.pitch * RAD)];
	const [sy, cy] = [Math.sin(camera.yaw * RAD), Math.cos(camera.yaw * RAD)];
	const [sr, cr] = [Math.sin(camera.roll * RAD), Math.cos(camera.roll * RAD)];
	const raw = (x: number, y: number): Point => {
		// centre of the sheet is the origin, z towards the camera; beyond the edge the paper goes on
		const inX = Math.max(0, Math.min(W, x));
		const inY = Math.max(0, Math.min(H, y));
		const [lessX, lessY] = crumple?.shorter(inX, inY) ?? [0, 0];
		const X = x - W / 2 - lessX;
		const Y = at('along', inX, inY) + (y - inY) - H / 2 - lessY;
		const Z = at('up', inX, inY) + (crumple?.height(inX, inY) ?? 0);
		const y1 = Y * cp - Z * sp;
		const z1 = Y * sp + Z * cp;
		const x2 = X * cy + z1 * sy;
		const z2 = -X * sy + z1 * cy;
		const k = camera.distance / (camera.distance - z2);
		return [(x2 * cr - y1 * sr) * k, (x2 * sr + y1 * cr) * k];
	};
	const edge: Point[] = [];
	for (let k = 0; k <= 20; k++)
		edge.push(
			raw((k / 20) * W, 0),
			raw((k / 20) * W, H),
			raw(0, (k / 20) * H),
			raw(W, (k / 20) * H)
		);
	const [xs, ys] = [edge.map((p) => p[0]), edge.map((p) => p[1])];
	const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const zoom = camera.fill * Math.min(photo.width / (x1 - x0), photo.height / (y1 - y0));
	const ox = photo.width * (0.5 + camera.shift[0]) - ((x0 + x1) / 2) * zoom;
	const oy = photo.height * (0.5 + camera.shift[1]) - ((y0 + y1) / 2) * zoom;

	const [aside, towards] = [Math.cos(light.angle * RAD), Math.sin(light.angle * RAD)];
	return {
		place: (x, y) => {
			const p = raw(x, y);
			return [p[0] * zoom + ox, p[1] * zoom + oy];
		},
		light: (x, y) => {
			// light from one side at 45 degrees: a slope towards it is brighter
			const [inX, inY] = [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))];
			const a = slope(inX, inY);
			let lit = Math.cos(a) - Math.sin(a) * towards;
			if (crumple) {
				const [right, down] = crumple.slope(inX, inY);
				const rise = Math.tan(a) + down;
				lit = (1 - rise * towards - right * aside) / Math.hypot(1, rise, right);
			}
			return 1 - light.direct + light.direct * Math.max(0, lit);
		}
	};
}
