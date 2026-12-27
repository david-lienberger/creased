/** Paper that was squeezed: flat facets that meet in sharp ridges. Lengths in millimetres. */
import { seeded } from './random.ts';

export interface Crumple {
	/** How far the ridges stand out from the valleys; 0 is smooth paper. */
	depth: number;
	/** Usual width of a facet. */
	facet: number;
	/** Which crumple: another number, another sheet. */
	pattern: number;
}

export interface Surface {
	height(x: number, y: number): number;
	/** Rise per millimetre to the right and downwards. */
	slope(x: number, y: number): [number, number];
	/** By how much the sheet got shorter up to this place, because paper does not stretch. */
	shorter(x: number, y: number): [number, number];
}

const GRID = 1.5;

/** Large facets everywhere, smaller ones only where the hand squeezed: size and height of each. */
const LAYERS = [
	{ size: 2.6, tall: 1, everywhere: true },
	{ size: 1.1, tall: 0.42, everywhere: false },
	{ size: 0.5, tall: 0.17, everywhere: false }
];

/**
 * The lowest of many planes is a surface of flat facets. With planes that touch a bowl, the facets
 * are cells around their points of contact. The difference of two such surfaces has no bowl left,
 * only facets and ridges, up and down.
 */
export function crumpled({ depth, facet, pattern }: Crumple, W: number, H: number): Surface {
	const r = seeded(`crumple ${pattern}`);
	const planes = (size: number) => {
		// sorted into squares, so that only planes nearby are looked at
		const nx = Math.ceil((1.6 * W) / size);
		const ny = Math.ceil((1.6 * H) / size);
		const cells = Array.from({ length: nx * ny }, (_, c) => {
			const [x, y] = [
				((c % nx) + r()) * size - 0.3 * W,
				(Math.floor(c / nx) + r()) * size - 0.3 * H
			];
			return [x, y, r.around(0, 0.3 * size ** 2)] as const;
		});
		return (x: number, y: number) => {
			const [cx, cy] = [Math.floor((x + 0.3 * W) / size), Math.floor((y + 0.3 * H) / size)];
			let low = Infinity;
			for (let j = Math.max(0, cy - 3); j <= Math.min(ny - 1, cy + 3); j++)
				for (let i = Math.max(0, cx - 3); i <= Math.min(nx - 1, cx + 3); i++) {
					const [px, py, lift] = cells[j * nx + i];
					low = Math.min(low, px * px + py * py + lift - 2 * (px * x + py * y));
				}
			return low;
		};
	};
	const grips = Array.from({ length: 3 }, () => ({
		x: r.between(0.2, 0.8) * W,
		y: r.between(0.15, 0.85) * H,
		reach: r.between(0.18, 0.34) * W
	}));
	const squeezed = (x: number, y: number) =>
		1 -
		grips.reduce(
			(left, g) =>
				left * (1 - Math.exp(-(((x - g.x) / g.reach) ** 2 + ((y - g.y) / g.reach) ** 2))),
			1
		);
	// a little out of line, because no ridge is quite straight
	const waves = Array.from({ length: 4 }, () => [r.between(0.02, 0.07), r() * 6, r.between(1, 3)]);
	const bend = (v: number, k: number) => waves[k][2] * Math.sin(v * waves[k][0] + waves[k][1]);

	const [nx, ny] = [Math.ceil(W / GRID), Math.ceil(H / GRID)];
	const wide = nx + 1;
	const h = new Float64Array(wide * (ny + 1));
	for (const { size, tall, everywhere } of LAYERS) {
		const [up, down] = [planes(size * facet), planes(size * facet)];
		const unit = tall / (size * facet) ** 2;
		for (let j = 0; j <= ny; j++)
			for (let i = 0; i <= nx; i++) {
				const [x, y] = [(i / nx) * W, (j / ny) * H];
				const [u, v] = [x + bend(y, 0) + bend(y, 1), y + bend(x, 2) + bend(x, 3)];
				h[j * wide + i] += (up(u, v) - down(u, v)) * unit * (everywhere ? 1 : squeezed(x, y));
			}
	}
	// depth is the distance between the lower and the upper tenth, not between two extremes
	const order = Float64Array.from(h).sort();
	const [low, high] = [order[(order.length * 0.1) | 0], order[(order.length * 0.9) | 0]];
	const k = depth / Math.max(1e-9, high - low);
	for (let i = 0; i < h.length; i++) h[i] = (h[i] - low) * k;

	const [dx, dy] = [W / nx, H / ny];
	const [across, along] = [new Float64Array(h.length), new Float64Array(h.length)];
	for (let j = 0; j <= ny; j++)
		for (let i = 0; i <= nx; i++) {
			const at = j * wide + i;
			if (i > 0) across[at] = across[at - 1] + dx - dx / Math.hypot(1, (h[at] - h[at - 1]) / dx);
			if (j > 0)
				along[at] = along[at - wide] + dy - dy / Math.hypot(1, (h[at] - h[at - wide]) / dy);
		}
	const read = (list: Float64Array, x: number, y: number) => {
		const u = Math.max(0, Math.min(nx - 1e-6, x / dx));
		const v = Math.max(0, Math.min(ny - 1e-6, y / dy));
		const [i, j] = [Math.floor(u), Math.floor(v)];
		const [fu, fv] = [u - i, v - j];
		const at = j * wide + i;
		return (
			(list[at] * (1 - fu) + list[at + 1] * fu) * (1 - fv) +
			(list[at + wide] * (1 - fu) + list[at + wide + 1] * fu) * fv
		);
	};
	const height = (x: number, y: number) => read(h, x, y);
	return {
		height,
		slope: (x, y) => [
			(height(x + GRID / 2, y) - height(x - GRID / 2, y)) / GRID,
			(height(x, y + GRID / 2) - height(x, y - GRID / 2)) / GRID
		],
		shorter: (x, y) => [read(across, x, y), read(along, x, y)]
	};
}
