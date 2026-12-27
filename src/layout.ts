/** Invoice → PDF, remembering for every word where it stands and what it means. */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import { LABELS } from './catalogue.ts';
import { day, money, type Column, type Invoice, type InvoiceSettings } from './invoice.ts';
import type { Word } from './types.ts';

const [WIDTH, HEIGHT] = [595.28, 841.89];
const MM = 25.4 / 72;
const [LEFT, RIGHT, BOTTOM] = [56, WIDTH - 48, 96];

const FONTS = {
	sans: [StandardFonts.Helvetica, StandardFonts.HelveticaBold],
	serif: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold],
	mono: [StandardFonts.Courier, StandardFonts.CourierBold]
} as const;

const RIGHT_ALIGNED = new Set<Column>(['quantity', 'price', 'amount']);

export interface Drawn {
	pdf: Uint8Array;
	/** Words of each page. */
	pages: Word[][];
}

export async function drawInvoice(inv: Invoice, s: InvoiceSettings): Promise<Drawn> {
	const doc = await PDFDocument.create();
	// the same invoice gives the same bytes
	const when = new Date(`${inv.date}T00:00:00Z`);
	doc.setCreationDate(when);
	doc.setModificationDate(when);
	const [font, bold] = await Promise.all(FONTS[s.look.font].map((f) => doc.embedFont(f)));
	const label = LABELS[s.language];
	const { size, table, shade } = s.look;
	const pages: Word[][] = [];
	let page!: PDFPage;
	let words!: Word[];

	/** One piece of text; `field` says what it is, e.g. "lines.2.amount". Returns its width. */
	const write = (
		text: string,
		x: number,
		y: number,
		field?: string,
		{ f = font, at = size, right = false }: { f?: PDFFont; at?: number; right?: boolean } = {}
	) => {
		const width = f.widthOfTextAtSize(text, at);
		const left = right ? x - width : x;
		page.drawText(text, { x: left, y, size: at, font: f });
		// a number with a space in it ("1 234,50") stays one word
		const parts = /^-?[\d ]+[.,]\d\d$/.test(text) ? [text] : text.split(' ');
		let from = 0;
		for (const part of parts) {
			const start = text.indexOf(part, from);
			from = start + part.length;
			if (part)
				words.push({
					text: part,
					...(field ? { field } : {}),
					x: (left + f.widthOfTextAtSize(text.slice(0, start), at)) * MM,
					y: (HEIGHT - y - 0.74 * at) * MM,
					width: f.widthOfTextAtSize(part, at) * MM,
					height: 0.95 * at * MM
				});
		}
		return width;
	};
	const rule = (y: number, thickness = 0.6) =>
		page.drawLine({
			start: { x: LEFT - 4, y },
			end: { x: RIGHT + 4, y },
			thickness,
			color: rgb(0, 0, 0)
		});

	const cell = (c: Column, i: number) => {
		const l = inv.lines[i];
		if (c === 'date') return day(l.date, s.dates);
		if (c === 'price' || c === 'amount') return money(l[c], s.numbers);
		return String(l[c]);
	};
	// every column as wide as its widest entry; the description takes what is left
	const gap = 1.4 * size;
	const widths = s.columns.map((c) =>
		c === 'text'
			? 0
			: Math.max(
					bold.widthOfTextAtSize(label[c], size),
					...inv.lines.map((_, i) => font.widthOfTextAtSize(cell(c, i), size))
				)
	);
	const used = widths.reduce((a, b) => a + b + gap, -gap);
	const forText = Math.max(8 * size, RIGHT - LEFT - used);
	let x = LEFT;
	const columns = s.columns.map((c, i) => {
		const width = c === 'text' ? forText : widths[i];
		const column = { c, left: x, right: x + width };
		x += width + gap;
		return column;
	});
	const wrap = (text: string) => {
		const lines = [''];
		for (const word of text.split(' ')) {
			const longer = `${lines.at(-1)} ${word}`.trim();
			if (lines.at(-1) && font.widthOfTextAtSize(longer, size) > forText) lines.push(word);
			else lines[lines.length - 1] = longer;
		}
		return lines;
	};
	const heading = (y: number) => {
		for (const { c, left, right } of columns)
			write(label[c], RIGHT_ALIGNED.has(c) ? right : left, y, `heading.${c}`, {
				f: bold,
				right: RIGHT_ALIGNED.has(c)
			});
		if (table !== 'plain') rule(y - 0.5 * size);
		return y - 1.9 * size;
	};
	const newPage = () => {
		page = doc.addPage([WIDTH, HEIGHT]);
		words = [];
		pages.push(words);
		// always there: nobody should be able to send this as a real invoice
		write(label.sample, LEFT, 40, 'sample', { at: 7.5 });
		if (s.look.band)
			page.drawRectangle({
				x: 0,
				y: HEIGHT - 26,
				width: WIDTH,
				height: 26,
				color: rgb(0.35, 0.35, 0.35)
			});
	};

	newPage();
	let y = HEIGHT - 70;
	write(inv.from.name, LEFT, y, 'from.name', { f: bold, at: 13 });
	write(`${inv.from.street}, ${inv.from.town}`, LEFT, (y -= 15), 'from.address');
	write(inv.from.contact, LEFT, (y -= 1.4 * size), 'from.contact');
	y = HEIGHT - 150;
	write(inv.to.name, 330, y, 'to.name');
	write(inv.to.street, 330, (y -= 1.4 * size), 'to.address');
	write(inv.to.town, 330, (y -= 1.4 * size), 'to.address');
	y = HEIGHT - 225;
	const title = write(`${label.invoice} `, LEFT, y, undefined, { f: bold, at: 13 });
	write(inv.number, LEFT + title, y, 'number', { f: bold, at: 13 });
	y -= 6;
	for (const [name, text, field] of [
		[label.date, day(inv.date, s.dates), 'date'],
		[label.customer, inv.customer, 'customer']
	]) {
		const w = write(`${name}: `, LEFT, (y -= 1.5 * size));
		write(text, LEFT + w, y, field);
	}

	y = heading(y - 34);
	let carried = 0;
	const top = (at: number) => at + 0.95 * size;
	inv.lines.forEach((line, i) => {
		const text = s.columns.includes('text') ? wrap(line.text) : [''];
		const height = (0.45 + 1.25 * text.length) * size;
		if (y - height < BOTTOM) {
			const carry = (field: string) => {
				write(label.carry, LEFT, y, undefined);
				write(money(carried, s.numbers), columns.at(-1)!.right, y, field, { right: true });
			};
			const amounts = s.columns.at(-1) === 'amount';
			if (amounts) carry('carry');
			newPage();
			y = heading(HEIGHT - 80);
			if (amounts) {
				carry('carry');
				y -= 1.7 * size;
			}
		}
		if (table === 'stripes' && i % 2 === 0)
			page.drawRectangle({
				x: LEFT - 4,
				y: top(y) - height,
				width: RIGHT - LEFT + 8,
				height,
				color: rgb(shade, shade, shade)
			});
		if (table === 'grid') rule(top(y) - height, 0.35);
		for (const { c, left, right } of columns)
			if (c === 'text')
				text.forEach((t, n) => write(t, left, y - 1.25 * n * size, `lines.${i}.text`));
			else
				write(cell(c, i), RIGHT_ALIGNED.has(c) ? right : left, y, `lines.${i}.${c}`, {
					right: RIGHT_ALIGNED.has(c)
				});
		carried += line.amount;
		y -= height;
	});
	if (table === 'rules' || table === 'stripes') rule(top(y));

	const sums: [string, number, string][] = [];
	if (inv.discount || inv.vat) sums.push([label.subtotal, inv.subtotal, 'subtotal']);
	if (inv.discount)
		sums.push([`${label.discount} ${inv.discount.percent} %`, inv.discount.amount, 'discount']);
	if (inv.vat) sums.push([`${label.vat} ${inv.vat.percent} %`, inv.vat.amount, 'vat']);
	sums.push([`${label.total} ${inv.currency}`, inv.total, 'total']);
	if (y - (sums.length + 3) * 1.6 * size < 56) {
		newPage();
		y = HEIGHT - 80;
	}
	y -= 0.6 * size;
	for (const [name, amount, field] of sums) {
		const f = field === 'total' ? bold : font;
		write(name, RIGHT - 9 * size, y, `label.${field}`, { f, right: true });
		write(money(amount, s.numbers), RIGHT, y, field, { f, right: true });
		y -= 1.6 * size;
	}
	write(label.terms, LEFT, y - 1.5 * size);
	const all = doc.getPages();
	if (all.length > 1)
		all.forEach((p, n) => {
			[page, words] = [p, pages[n]];
			write(`${label.page} ${n + 1}/${all.length}`, RIGHT, 40, 'page', { at: 7.5, right: true });
		});
	return { pdf: await doc.save(), pages };
}
