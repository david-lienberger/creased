import { describe, expect, it } from 'vitest';
import { crumpled } from '../src/crumple.ts';
import { scene } from '../src/index.ts';
import { project } from '../src/paper.ts';

const [W, H] = [210, 297];
const places = Array.from({ length: 600 }, (_, i) => [(i * 37) % W, (i * 53) % H] as const);

describe('crumpled paper', () => {
	it('is the same sheet for the same pattern, and as deep as asked', () => {
		const heights = (pattern: number, depth = 8) => {
			const s = crumpled({ depth, facet: 30, pattern }, W, H);
			return places.map(([x, y]) => s.height(x, y));
		};
		expect(heights(1)).toEqual(heights(1));
		expect(heights(1)).not.toEqual(heights(2));
		const order = heights(3).sort((a, b) => a - b);
		expect(order[540] - order[60]).toBeGreaterThan(6);
		expect(order[540] - order[60]).toBeLessThan(10);
	});

	it('has no steps: neighbouring places are at nearly the same height', () => {
		const s = crumpled({ depth: 14, facet: 22, pattern: 5 }, W, H);
		for (const [x, y] of places) {
			expect(Math.abs(s.height(x + 0.3, y) - s.height(x, y))).toBeLessThan(0.6);
			expect(Math.abs(s.height(x, y + 0.3) - s.height(x, y))).toBeLessThan(0.6);
		}
	});

	it('gets a little shorter, never longer, because paper does not stretch', () => {
		const [x, y] = crumpled({ depth: 10, facet: 30, pattern: 7 }, W, H).shorter(W, H);
		for (const less of [x, y]) {
			expect(less).toBeGreaterThan(0);
			expect(less).toBeLessThan(0.1 * H);
		}
	});

	it('moves the print out of line', () => {
		const s = scene('pocket', 'line');
		s.paper.creases = [];
		s.paper.curl = 0;
		const bend = (depth: number) => {
			s.paper.crumple.depth = depth;
			const view = project(s);
			const [a, b] = [view.place(20, 100), view.place(190, 100)];
			return Math.max(
				...Array.from({ length: 16 }, (_, i) => {
					const p = view.place(25 + i * 10, 100);
					return Math.abs(p[1] - a[1] - ((b[1] - a[1]) * (p[0] - a[0])) / (b[0] - a[0]));
				})
			);
		};
		expect(bend(0)).toBeLessThan(1);
		expect(bend(12)).toBeGreaterThan(3);
	});
});
