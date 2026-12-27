/**
 * The curve in the video: the same invoices with a little more camera shake each time, read by
 * Tesseract with its English data. Counts the words that are read exactly as printed.
 *
 *   node docs/video/measure.ts out/ path/to/eng [part of parts]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createWorker } from 'tesseract.js';
import { jpeg } from '../../src/pages.ts';
import { make, readRecipe } from '../../src/recipe.ts';

const [out, lang, part = '0', parts = '1'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const SHAKES = [0, 2, 4, 6, 8, 10, 12, 14];
const INVOICES = 6;

const worker = await createWorker('eng', 1, {
	langPath: lang,
	cachePath: out,
	cacheMethod: 'none'
});
let job = 0;
for (let n = 1; n <= INVOICES; n++)
	for (const length of SHAKES) {
		if (job++ % Number(parts) !== Number(part)) continue;
		const file = join(out, `${n}-${length}`);
		if (existsSync(`${file}.json`)) continue;
		const made = await make(
			readRecipe({
				seed: 'video',
				output: ['photo', 'truth'],
				invoice: { language: 'en', currency: 'EUR', numbers: '1,234.50' },
				photo: {
					preset: 'kitchen',
					camera: { shake: { length, angle: 30 } },
					light: { shadows: [] }
				}
			}),
			n
		);
		const { image, words } = made.pages[0].photo!;
		const picture = jpeg(image, 88);
		writeFileSync(`${file}.jpg`, picture);
		const { data } = await worker.recognize(picture, {}, { blocks: true });
		const read = (data.blocks ?? []).flatMap((b) =>
			b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words))
		);
		const list = words.map((w) => {
			const [xs, ys] = [w.corners.map((c) => c[0]), w.corners.map((c) => c[1])];
			const got = read
				.filter(({ bbox: b }) => {
					const [x, y] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
					return (
						x > Math.min(...xs) && x < Math.max(...xs) && y > Math.min(...ys) && y < Math.max(...ys)
					);
				})
				.map((r) => r.text)
				.join(' ')
				.trim();
			return { ...w, got };
		});
		const right = list.filter((w) => w.got === w.text).length;
		writeFileSync(`${file}.json`, JSON.stringify({ n, length, right, of: list.length, list }));
		console.log(n, length, right, list.length);
	}
await worker.terminate();

// whoever finishes last adds it all up
const files = SHAKES.map((s) =>
	Array.from({ length: INVOICES }, (_, i) => join(out, `${i + 1}-${s}.json`))
);
if (files.flat().every((f) => existsSync(f))) {
	const curve = files.map((list, i) => {
		const all = list.map((f) => JSON.parse(readFileSync(f, 'utf8')));
		const sum = (key: string) => all.reduce((n, x) => n + x[key], 0);
		return { shake: SHAKES[i], right: sum('right'), of: sum('of') };
	});
	writeFileSync(join(out, 'measured.json'), JSON.stringify(curve, null, '\t') + '\n');
}
