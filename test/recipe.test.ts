import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { choose, INVOICE, makeInvoice, merge, seeded, type InvoiceSettings } from '../src/index.ts';
import { drawInvoice } from '../src/layout.ts';
import { money } from '../src/invoice.ts';
import { make, readRecipe, truthOf } from '../src/recipe.ts';

const settings = (seed: string, over = {}) => choose<InvoiceSettings>(merge(INVOICE, over), seed);
const invoice = (seed: string, over = {}) => makeInvoice(settings(seed, over), seeded(seed));
const seeds = Array.from({ length: 200 }, (_, i) => `s${i}`);

describe('choose', () => {
	it('fixing one value leaves the others as they were', () => {
		const before = settings('a');
		expect(settings('a', { currency: 'USD' })).toEqual({ ...before, currency: 'USD' });
	});
	it('leaves an object alone that merely has a from and a to', () => {
		const shadow = { from: 0.2, to: 0.6, angle: 3 };
		expect(choose(shadow, 'x')).toEqual(shadow);
	});
	it('stays in its range and reaches both ends', () => {
		const drawn = new Set(seeds.map((s) => choose({ from: 1, to: 3, step: 1 }, s)));
		expect([...drawn].sort()).toEqual([1, 2, 3]);
	});
	it('names a misspelt setting', () => {
		expect(() => readRecipe({ invoice: { look: { fnt: 'sans' } } })).toThrow('invoice.look.fnt');
		expect(() => readRecipe({ cuont: 3 })).toThrow('cuont');
	});
});

describe('invoice', () => {
	const sum = (seed: string, over = {}) => {
		const inv = invoice(seed, over);
		return { inv, right: inv.subtotal + (inv.discount?.amount ?? 0) + (inv.vat?.amount ?? 0) };
	};
	it('adds up', () => {
		for (const seed of seeds) {
			const { inv, right } = sum(seed, { rounding: 1 });
			expect(inv.total).toBe(right);
			expect(inv.lines.reduce((s, l) => s + l.amount, 0)).toBe(inv.subtotal);
			for (const l of inv.lines) expect(l.amount).toBe(l.quantity * l.price);
			expect(inv.mistake).toBeNull();
		}
	});
	it('makes the mistake it was asked for, and says so', () => {
		for (const seed of seeds) {
			const wrong = sum(seed, { mistake: 'sum' });
			expect(wrong.inv.total).not.toBe(wrong.right);
			expect(wrong.inv.mistake).toEqual({ kind: 'sum', right: wrong.right });

			const { lines, mistake } = invoice(seed, { mistake: 'line', rounding: 1 });
			const l = lines[mistake!.line!];
			expect(l.amount).not.toBe(l.quantity * l.price);
			expect(mistake!.right).toBe(l.quantity * l.price);
			expect(l.amount).toBeGreaterThan(0);

			const twice = invoice(seed, { mistake: 'twice' });
			expect(twice.lines[twice.mistake!.line!]).toEqual(twice.lines[twice.mistake!.line! - 1]);
		}
	});
	it('writes money in every form', () => {
		expect(money(123450, "1'234.50")).toBe("1'234.50");
		expect(money(-123456789, '1.234,50')).toBe('-1.234.567,89');
		expect(money(5, '1 234,50')).toBe('0,05');
	});
});

describe('layout', () => {
	it('keeps every word on the page and off the others', async () => {
		for (const seed of seeds.slice(0, 60)) {
			const s = settings(seed, { lines: { from: 1, to: 60, step: 1 } });
			const inv = makeInvoice(s, seeded(seed));
			const { pages } = await drawInvoice(inv, s);
			for (const words of pages) {
				const off = words.filter(
					(w) => w.x < 5 || w.x + w.width > 205 || w.y < 0 || w.y + w.height > 292
				);
				const onTop = words.filter((a, i) =>
					words.slice(i + 1).some((b) => {
						const x = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
						const y = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
						return x > 0.1 && y > 0.4;
					})
				);
				expect([seed, off, onTop]).toEqual([seed, [], []]);
			}
			// every amount is somewhere on the paper
			const fields = pages.flat().map((w) => w.field);
			inv.lines.forEach((_, i) => expect(fields).toContain(`lines.${i}.amount`));
			expect(fields).toContain('total');
			expect(fields.filter((f) => f === 'sample').length).toBeGreaterThanOrEqual(pages.length);
		}
	});
});

describe('recipe', () => {
	it('gives the same files again, down to the byte', async () => {
		const recipe = readRecipe({
			seed: 't',
			invoice: { lines: 4 },
			photo: { photo: { width: 483, height: 644 } }
		});
		const [a, b] = [await make(recipe, 1), await make(recipe, 1)];
		expect(Buffer.from(a.pdf).equals(b.pdf)).toBe(true);
		expect(truthOf(a)).toEqual(truthOf(b));
		expect(Buffer.from(a.pages[0].photo!.image.data).equals(b.pages[0].photo!.image.data)).toBe(
			true
		);
	}, 60_000);
	it('all examples can be read', () => {
		const folder = new URL('../examples/', import.meta.url);
		for (const f of readdirSync(folder))
			readRecipe(JSON.parse(readFileSync(new URL(f, folder), 'utf8')));
	});
});
