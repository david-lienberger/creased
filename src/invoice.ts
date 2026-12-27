/** What an invoice says: goods, quantities and sums. How it looks is up to layout.ts. */
import { catalogue, PEOPLE, type Good, type Language, type Trade } from './catalogue.ts';
import type { Open } from './choose.ts';
import type { Random } from './random.ts';

export type Column = 'date' | 'number' | 'text' | 'quantity' | 'unit' | 'price' | 'amount';
export type Mistake = 'none' | 'line' | 'sum' | 'twice';

export interface InvoiceSettings {
	language: Language;
	trade: Trade;
	/** Your own goods instead of the invented ones. */
	goods: Good[] | null;
	currency: string;
	lines: number;
	columns: Column[];
	/** Thousands and decimal sign as in the example. */
	numbers: "1'234.50" | '1.234,50' | '1,234.50' | '1 234,50';
	dates: 'dd.mm.yyyy' | 'dd/mm/yyyy' | 'yyyy-mm-dd';
	/** Percent, or null for none. */
	vat: number | null;
	discount: number | null;
	/** Amounts are rounded to this many hundredths. */
	rounding: number;
	/** Something wrong on purpose: a line, the sum, or a line charged twice. */
	mistake: Mistake;
	look: {
		font: 'sans' | 'serif' | 'mono';
		/** Points. */
		size: number;
		table: 'plain' | 'rules' | 'stripes' | 'grid';
		/** Grey of shaded rows, 0 black to 1 white. */
		shade: number;
		band: boolean;
	};
}

/** What is drawn at random when a recipe does not say otherwise. */
export const INVOICE: Open<InvoiceSettings> = {
	language: { oneOf: ['de', 'en', 'fr', 'it'] },
	trade: { oneOf: ['bicycle', 'garden', 'print'] },
	goods: null,
	currency: { oneOf: ['CHF', 'EUR'] },
	lines: { from: 4, to: 14, step: 1 },
	columns: {
		oneOf: [
			['number', 'text', 'quantity', 'unit', 'price', 'amount'],
			['date', 'number', 'text', 'quantity', 'price', 'amount'],
			['quantity', 'unit', 'text', 'price', 'amount'],
			['date', 'text', 'amount']
		]
	},
	numbers: { oneOf: ["1'234.50", '1.234,50', '1,234.50', '1 234,50'] },
	dates: { oneOf: ['dd.mm.yyyy', 'dd/mm/yyyy', 'yyyy-mm-dd'] },
	vat: { oneOf: [null, 8.1, 20] },
	discount: { oneOf: [null, null, 5, 10] },
	rounding: { oneOf: [1, 5] },
	mistake: 'none',
	look: {
		font: { oneOf: ['sans', 'sans', 'serif', 'mono'] },
		size: { from: 7.5, to: 10, step: 0.5 },
		table: { oneOf: ['plain', 'rules', 'stripes', 'grid'] },
		shade: { from: 0.75, to: 0.92 },
		band: { oneOf: [true, false] }
	}
};

export interface InvoiceLine extends Good {
	/** ISO date. */
	date: string;
	quantity: number;
	/** As printed, in hundredths. */
	amount: number;
}

export interface Invoice {
	number: string;
	date: string;
	customer: string;
	from: { name: string; street: string; town: string; contact: string };
	to: { name: string; street: string; town: string };
	currency: string;
	lines: InvoiceLine[];
	/** All in hundredths, as printed. */
	subtotal: number;
	discount: { percent: number; amount: number } | null;
	vat: { percent: number; amount: number } | null;
	total: number;
	/** What is wrong on purpose, where, and what would be right. */
	mistake: { kind: Mistake; line?: number; right?: number } | null;
}

const isoDay = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);

export function makeInvoice(s: InvoiceSettings, r: Random): Invoice {
	const { name, goods } = catalogue(s.trade, s.language);
	const range = s.goods?.length ? s.goods : goods;
	const round = (v: number) => Math.round(v / s.rounding) * s.rounding;
	const first = 19_700 + Math.floor(r() * 1000);
	const days = [...Array(s.lines)].map(() => Math.floor(r() * 3) * 9).sort((a, b) => a - b);
	const lines = days.map((day): InvoiceLine => {
		const good = r.pick(range);
		const quantity = r.chance(0.5) ? 1 : 1 + Math.floor(r() * 12);
		return { ...good, date: isoDay(first + day), quantity, amount: round(quantity * good.price) };
	});

	let mistake: Invoice['mistake'] = null;
	/** Another amount of about the same size, as if a digit was mistyped. */
	const mistype = (v: number) => {
		const place = 10 ** r.pick(v >= 10_000 ? [2, 3] : [2]);
		const digit = Math.floor(v / place) % 10;
		return v + (((digit + 1 + Math.floor(r() * 8)) % 10) - digit) * place || v + place;
	};
	if (s.mistake === 'twice' && lines.length > 0) {
		const line = Math.floor(r() * lines.length);
		lines.splice(line + 1, 0, { ...lines[line] });
		mistake = { kind: 'twice', line: line + 1 };
	} else if (s.mistake === 'line' && lines.length > 0) {
		const line = Math.floor(r() * lines.length);
		mistake = { kind: 'line', line, right: lines[line].amount };
		lines[line].amount = mistype(lines[line].amount);
	}

	const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);
	const discount =
		s.discount === null
			? null
			: { percent: s.discount, amount: -round((subtotal * s.discount) / 100) };
	const net = subtotal + (discount?.amount ?? 0);
	const vat = s.vat === null ? null : { percent: s.vat, amount: round((net * s.vat) / 100) };
	let total = net + (vat?.amount ?? 0);
	if (s.mistake === 'sum') {
		mistake = { kind: 'sum', right: total };
		total = mistype(total);
	}

	const [person, street, town] = r.pick(PEOPLE);
	const date = isoDay(first + 27 + Math.floor(r() * 10));
	return {
		number: `${date.slice(0, 4)}-${1000 + Math.floor(r() * 9000)}`,
		date,
		customer: String(10_000 + Math.floor(r() * 90_000)),
		from: {
			name,
			street: `Musterstrasse ${1 + Math.floor(r() * 90)}`,
			town: '0000 Musterstadt',
			contact: 'Tel. 000 000 00 00 · info@example.com'
		},
		to: { name: person, street, town },
		currency: s.currency,
		lines,
		subtotal,
		discount,
		vat,
		total,
		mistake
	};
}

export function money(hundredths: number, form: InvoiceSettings['numbers']): string {
	const [, group, decimal] = /^1(.)234(.)50$/.exec(form)!;
	const v = Math.abs(hundredths);
	const whole = String(Math.floor(v / 100)).replace(/\B(?=(\d{3})+$)/g, group);
	return `${hundredths < 0 ? '-' : ''}${whole}${decimal}${String(v % 100).padStart(2, '0')}`;
}

export function day(iso: string, form: InvoiceSettings['dates']): string {
	const [y, m, d] = iso.split('-');
	return form.replace('dd', d).replace('mm', m).replace('yyyy', y);
}
