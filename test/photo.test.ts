import { describe, expect, it } from 'vitest';
import { photograph, print, PRESETS, scene, seeded, type Gray, type Preset } from '../src/index.ts';

/** White page with a black square of 10 mm at (100, 50) mm and a grey row below. 4 pixels per mm. */
function page(): Gray {
	const [width, height] = [840, 1188];
	const data = new Uint8Array(width * height).fill(255);
	for (let y = 200; y < 240; y++) data.fill(0, y * width + 400, y * width + 440);
	for (let y = 400; y < 480; y++) data.fill(200, y * width + 80, y * width + 760);
	return { data, width, height };
}
const mark = { text: 'mark', x: 100, y: 50, width: 10, height: 10 };
const small = (preset: Preset, seed: string) => {
	const s = scene(preset, seed);
	[s.photo.width, s.photo.height] = [483, 644];
	return s;
};
const at = (g: Gray, [x, y]: [number, number]) => g.data[Math.round(y) * g.width + Math.round(x)];

describe('creased', () => {
	it('gives the same photo for the same seed', () => {
		const take = (seed: string) => photograph(page(), small('train', seed), seed).image.data;
		expect(take('a')).toEqual(take('a'));
		expect(take('a')).not.toEqual(take('b'));
	});

	it.each(Object.keys(PRESETS) as Preset[])('knows where the print is: %s', (preset) => {
		for (const seed of ['1', '2', '3']) {
			const { image, words, sheet } = photograph(page(), small(preset, seed), seed, [mark]);
			const { corners } = words[0];
			const middle = [0, 1].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4);
			const above = [middle[0], middle[1] - 25];
			expect(at(image, middle as [number, number])).toBeLessThan(
				0.5 * at(image, above as [number, number])
			);
			for (const [x, y] of sheet) {
				expect(x).toBeGreaterThan(-60);
				expect(x).toBeLessThan(image.width + 60);
				expect(y).toBeGreaterThan(-60);
				expect(y).toBeLessThan(image.height + 60);
			}
		}
	});

	it('prints grey as dots of the same average', () => {
		const printer = { dotPitch: 1.6, dotMin: 0, wear: 0 };
		const { data, width } = print(page(), printer, 4, seeded('x'));
		const row = Array.from({ length: 60 }, (_, y) =>
			Array.from(data.subarray((410 + y) * width + 100, (410 + y) * width + 740))
		).flat();
		const mean = row.reduce((a, b) => a + b, 0) / row.length;
		expect(Math.min(...row)).toBeLessThan(60);
		expect(Math.max(...row)).toBe(255);
		expect(Math.abs(mean - 200)).toBeLessThan(12);
	});
});
