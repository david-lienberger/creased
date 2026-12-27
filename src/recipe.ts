/** From one recipe (JSON) to any number of invoices, their photos and the truth about both. */
import { choose, merge, type Open } from './choose.ts';
import { INVOICE, makeInvoice, type Invoice, type InvoiceSettings } from './invoice.ts';
import { drawInvoice } from './layout.ts';
import { pagesOf } from './pages.ts';
import { photograph, type Photo } from './photograph.ts';
import { PRESETS, scene, type Preset } from './presets.ts';
import { print } from './print.ts';
import { seeded } from './random.ts';
import type { Gray, Scene, Word } from './types.ts';

export type Output = 'pdf' | 'page' | 'photo' | 'truth';

export interface Recipe {
	seed: string;
	count: number;
	/** What to write: the PDF, the clean page as PNG, the photo as JPEG, the truth as JSON. */
	output: Output[];
	/** Anything from InvoiceSettings; what is missing is drawn at random. */
	invoice: Open<InvoiceSettings>;
	/** `preset` and anything from Scene on top of it. */
	photo: { preset: Open<Preset> } & Record<string, unknown>;
}

export const RECIPE: Recipe = {
	seed: '1',
	count: 1,
	output: ['pdf', 'photo', 'truth'],
	invoice: INVOICE,
	photo: { preset: 'kitchen' }
};

export function readRecipe(json: unknown): Recipe {
	const { photo, ...rest } = (json ?? {}) as Partial<Recipe>;
	return {
		...merge({ ...RECIPE, photo: undefined }, rest),
		photo: { ...RECIPE.photo, ...photo }
	} as Recipe;
}

export interface MadePage {
	/** The page as it left the computer. */
	clean: Gray;
	words: Word[];
	scene: Scene;
	photo: Photo | null;
}

export interface Made {
	seed: string;
	settings: InvoiceSettings;
	invoice: Invoice;
	pdf: Uint8Array;
	pages: MadePage[];
}

/** Number `n` of a recipe. Does not depend on the others, so they can be made in any order. */
export async function make(recipe: Recipe, n: number): Promise<Made> {
	const seed = `${recipe.seed}-${n}`;
	// separate random numbers for each part: another camera leaves the invoice as it is
	const settings = choose<InvoiceSettings>(recipe.invoice, `${seed}/invoice`);
	const invoice = makeInvoice(settings, seeded(`${seed}/goods`));
	const { pdf, pages: words } = await drawInvoice(invoice, settings);
	const { preset, ...over } = recipe.photo;
	const wanted = recipe.output.some((o) => o !== 'pdf');
	const clean = wanted ? await pagesOf(pdf) : [];
	const pages = clean.map(({ image, size }, k): MadePage => {
		const at = `${seed}/page${k + 1}`;
		const name = choose<Preset>(preset, `${seed}/preset`);
		if (!(name in PRESETS)) throw new Error(`no preset "${name}"`);
		const s = choose<Scene>(merge(scene(name, at), over, 'photo.') as Open<Scene>, `${at}/scene`);
		[s.paper.width, s.paper.height] = size;
		let photo: Photo | null = null;
		if (recipe.output.includes('photo')) {
			const sheet = print(image, s.printer, image.width / size[0], seeded(`${at}/print`));
			const back = s.paper.showThrough > 0 ? (clean[k + 1] ?? clean[0]).image : null;
			photo = photograph(sheet, s, at, words[k], back);
		}
		return { clean: image, words: words[k], scene: s, photo };
	});
	return { seed, settings, invoice, pdf, pages };
}

/** Everything there is to know, for the `.json` next to the pictures. */
export const truthOf = ({ seed, settings, invoice, pages }: Made) => ({
	seed,
	settings,
	invoice,
	pages: pages.map(({ scene, words, photo }) => ({
		scene,
		/** Millimetres on the paper. */
		words,
		/** Pixels in the photo. */
		photo: photo && { sheet: photo.sheet, words: photo.words }
	}))
});
