/** PDF → pages as grey pictures with their words, and grey picture → JPEG (Node, @napi-rs/canvas). */
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { fileURLToPath } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Gray, Word } from './types.ts';

export interface Page {
	image: Gray;
	/** Size of the page in millimetres. */
	size: [width: number, height: number];
	words: Word[];
}

const MM = 25.4 / 72;
/** The fonts that come with pdf.js, so that a page looks the same on every machine. */
// pdf.js wants a slash at the end, also on Windows
const FONTS = fileURLToPath(
	new URL('../../standard_fonts/', import.meta.resolve('pdfjs-dist/legacy/build/pdf.mjs'))
).replaceAll('\\', '/');

export async function pagesOf(pdf: Uint8Array, dpi = 300): Promise<Page[]> {
	const task = pdfjs.getDocument({
		data: pdf.slice(),
		verbosity: 0,
		standardFontDataUrl: FONTS,
		useSystemFonts: false
	});
	try {
		const doc = await task.promise;
		const pages: Page[] = [];
		for (let n = 1; n <= doc.numPages; n++) {
			const page = await doc.getPage(n);
			const viewport = page.getViewport({ scale: dpi / 72 });
			const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
			await page.render({ canvas, viewport, background: 'white' } as never).promise;
			const size = page.getViewport({ scale: 1 });
			const words: Word[] = [];
			for (const item of (await page.getTextContent()).items) {
				if (!('str' in item) || !item.str.trim()) continue;
				const [x, y] = [item.transform[4], item.transform[5]];
				words.push({
					text: item.str,
					x: x * MM,
					y: (size.height - y - item.height) * MM,
					width: item.width * MM,
					height: item.height * MM
				});
			}
			pages.push({
				image: toGray(canvas as Canvas),
				size: [size.width * MM, size.height * MM],
				words
			});
			page.cleanup();
		}
		return pages;
	} finally {
		await task.destroy();
	}
}

function toGray(canvas: Canvas): Gray {
	const { width, height } = canvas;
	const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data;
	const data = new Uint8Array(width * height);
	for (let i = 0, j = 0; i < data.length; i++, j += 4)
		data[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
	return { data, width, height };
}

export const png = (g: Gray): Buffer => draw(g, [1, 1, 1], 0).toBuffer('image/png');

/** With the slightly warm tone of indoor light. */
export const jpeg = (g: Gray, quality: number): Buffer =>
	draw(g, [1.01, 1, 0.97], 1).toBuffer('image/jpeg', quality);

function draw(g: Gray, tone: [number, number, number], lift: number): Canvas {
	const canvas = createCanvas(g.width, g.height);
	const ctx = canvas.getContext('2d');
	const img = ctx.createImageData(g.width, g.height);
	for (let i = 0, j = 0; i < g.data.length; i++, j += 4) {
		const v = g.data[i];
		img.data[j] = Math.min(255, v * tone[0] + lift);
		img.data[j + 1] = v * tone[1];
		img.data[j + 2] = v * tone[2];
		img.data[j + 3] = 255;
	}
	ctx.putImageData(img, 0, 0);
	return canvas;
}
