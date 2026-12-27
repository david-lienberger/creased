/**
 * Draws the pictures of the README. One invoice, one seed: every picture is the state of the
 * program after one more step.
 *
 *   npm run docs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import { drawInvoice } from '../src/layout.ts';
import {
	choose,
	INVOICE,
	makeInvoice,
	merge,
	photograph,
	print,
	scene,
	seeded
} from '../src/index.ts';
import type { Gray, InvoiceSettings, Scene, Step } from '../src/index.ts';
import { pagesOf } from '../src/pages.ts';

const OUT = join(import.meta.dirname, 'steps');
mkdirSync(OUT, { recursive: true });

const INK = '#1c1c1a';
const PAPER = '#fbfbf9';

function canvasOf(g: Gray): Canvas {
	const canvas = createCanvas(g.width, g.height);
	const ctx = canvas.getContext('2d');
	const img = ctx.createImageData(g.width, g.height);
	for (let i = 0; i < g.data.length; i++) img.data.fill(g.data[i], 4 * i, 4 * i + 3);
	for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
	ctx.putImageData(img, 0, 0);
	return canvas;
}

/** The whole picture on the left, a detail of it on the right. */
function show(name: string, g: Gray, detail: { x: number; y: number; width: number }) {
	const height = 560;
	const width = Math.round((height * g.width) / g.height);
	const out = createCanvas(width + 24 + 620, height);
	const ctx = out.getContext('2d');
	ctx.fillStyle = PAPER;
	ctx.fillRect(0, 0, out.width, out.height);
	const picture = canvasOf(g);
	ctx.imageSmoothingQuality = 'high';
	// halve first: a direct jump to a small size makes patterns of the printed dots
	const half = createCanvas(g.width / 2, g.height / 2);
	half.getContext('2d').drawImage(picture, 0, 0, half.width, half.height);
	ctx.drawImage(half, 0, 0, width, height);
	const h = (detail.width * height) / 620;
	ctx.drawImage(picture, detail.x, detail.y, detail.width, h, width + 24, 0, 620, height);
	ctx.strokeStyle = INK;
	ctx.lineWidth = 1.5;
	const f = height / g.height;
	ctx.strokeRect(detail.x * f, detail.y * f, detail.width * f, h * f);
	ctx.strokeRect(width + 24.75, 0.75, 618.5, height - 1.5);
	writeFileSync(join(OUT, `${name}.jpg`), out.toBuffer('image/jpeg', 86));
}

const settings = choose<InvoiceSettings>(
	merge(INVOICE, {
		language: 'en',
		trade: 'bicycle',
		currency: 'EUR',
		lines: 11,
		columns: ['number', 'text', 'quantity', 'unit', 'price', 'amount'],
		numbers: '1,234.50',
		vat: 20,
		discount: null,
		look: { font: 'sans', size: 9.5, table: 'stripes', shade: 0.8, band: false }
	}),
	'readme'
);
const invoice = makeInvoice(settings, seeded('readme'));
const { pdf, pages } = await drawInvoice(invoice, settings);
const [{ image: clean, size }] = await pagesOf(pdf);
const mm = clean.width / size[0];
const words = pages[0];

const s = merge<Scene>(scene('train', 'readme'), {
	paper: {
		width: size[0],
		height: size[1],
		creases: [{ at: 150, angle: 20, slant: 0.4 }],
		curl: 1,
		showThrough: 0.05
	},
	printer: { dotPitch: 0.68, dotMin: 0.09, wear: 0.1 },
	camera: {
		pitch: 7,
		yaw: -5,
		roll: 3,
		defocus: [0.7, 1],
		shake: { length: 3, angle: 35 },
		noise: 2.5,
		smoothing: 0.6,
		sharpening: 0.8
	},
	light: { exposure: 205, shadows: [{ from: 0.45, to: 2, angle: 8, soft: 0.02, dark: 0.45 }] }
});

// the same words in every picture
const target = words.find((w) => w.field === 'lines.1.text')!;
const onPage = { x: (target.x - 24) * mm, y: (target.y - 9) * mm, width: 62 * mm };
show('1-page', clean, onPage);
const printed = print(clean, s.printer, mm, seeded('readme-print'));
show('2-print', printed, onPage);

// the sheet alone, seen from the side: what the program knows as a surface in space
const side = merge<Scene>(s, {
	camera: { pitch: -58, yaw: 0, roll: 14, fill: 0.86, shift: [0, 0], distance: 700 },
	light: { angle: 90, direct: 0.8 }
});
const look = (view: Scene, wanted: Step, name: string) => {
	const at = photograph(printed, view, 'readme', words).words.find(
		(w) => w.field === 'lines.1.text'
	)!.corners[0];
	const detail = { x: Math.max(0, at[0] - 190), y: Math.max(0, at[1] - 70), width: 500 };
	photograph(printed, view, 'readme', words, clean, (step, image) => {
		if (step === wanted) show(name, image, detail);
	});
};
look(side, 'paper', '3-fold');

const pocket = merge<Scene>(s, {
	paper: { crumple: { depth: 10, facet: 30, pattern: 6 } },
	camera: { pitch: 3, yaw: -2, roll: 1, shake: { length: 0 } },
	light: { direct: 0.6, shadows: [] }
});
look(pocket, 'phone', '3b-crumple');

const photo = photograph(printed, s, 'readme', words, clean);
const [x, y] = photo.words.find((w) => w.field === 'lines.1.text')!.corners[0];
const detail = { x: x - 190, y: y - 70, width: 500 };
const names: Partial<Record<Step, string>> = {
	paper: '4-camera',
	shadow: '5-shadow',
	focus: '6-focus',
	shake: '7-shake',
	noise: '8-noise',
	phone: '9-phone'
};
photograph(printed, s, 'readme', words, clean, (step, image) => {
	const name = names[step];
	if (name) show(name, image, detail);
});

// and the truth: every word, framed where the program says it is
const framed = canvasOf(photo.image);
const ctx = framed.getContext('2d');
ctx.lineWidth = 2;
for (const w of photo.words) {
	ctx.strokeStyle = w.field?.endsWith('amount') || w.field === 'total' ? '#d1432b' : '#2b62d1';
	ctx.beginPath();
	for (const [px, py] of w.corners) ctx.lineTo(px, py);
	ctx.closePath();
	ctx.stroke();
}
const right = photo.words.find((w) => w.field === 'lines.1.amount')!.corners[1];
const box = { x: right[0] - 560, y: right[1] - 150, width: 600, height: 542 };
const truth = createCanvas(1067, 560);
const t = truth.getContext('2d');
t.fillStyle = PAPER;
t.fillRect(0, 0, truth.width, truth.height);
t.drawImage(framed, 0, 0, 420, 560);
t.drawImage(framed, box.x, box.y, box.width, box.height, 444, 0, 620, 560);
writeFileSync(join(OUT, '10-truth.jpg'), truth.toBuffer('image/jpeg', 86));
console.log(`${OUT}: 11 pictures`);
