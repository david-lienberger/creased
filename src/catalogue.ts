/** Invented businesses and goods in four languages. Every number, name and price is made up. */
export type Language = 'de' | 'en' | 'fr' | 'it';

export interface Good {
	number: string;
	text: string;
	/** Price per unit in hundredths. */
	price: number;
	unit: string;
}

type Texts = [de: string, en: string, fr: string, it: string];
const LANGUAGES: Language[] = ['de', 'en', 'fr', 'it'];
const HOUR: Texts = ['Std.', 'h', 'h', 'ore'];
const PIECE: Texts = ['Stk.', 'pcs', 'pce', 'pz'];
const METRE: Texts = ['m', 'm', 'm', 'm'];

const TRADES: Record<
	string,
	{ name: Texts; prefix: string; goods: [text: Texts, price: number, unit: Texts][] }
> = {
	bicycle: {
		name: ['Velowerkstatt Beispiel', 'Example Cycles', 'Cycles Exemple', 'Bici Esempio'],
		prefix: 'V',
		goods: [
			[
				['Bremsen einstellen', 'Brake adjustment', 'Réglage des freins', 'Regolazione freni'],
				2450,
				PIECE
			],
			[
				['Kette ersetzen', 'Chain replacement', 'Remplacement de la chaîne', 'Sostituzione catena'],
				3890,
				PIECE
			],
			[
				[
					'Bremsbeläge, Paar',
					'Brake pads, pair',
					'Plaquettes de frein, paire',
					'Pastiglie freno, coppia'
				],
				1675,
				PIECE
			],
			[
				['Laufrad zentrieren', 'Wheel truing', 'Dévoilage de roue', 'Centratura ruota'],
				4220,
				PIECE
			],
			[
				[
					'Schlauch 28 Zoll',
					'Inner tube 28 inch',
					'Chambre à air 28 pouces',
					'Camera d’aria 28 pollici'
				],
				890,
				PIECE
			],
			[
				[
					'Reifen, pannensicher',
					'Tyre, puncture resistant',
					'Pneu anti-crevaison',
					'Copertone antiforatura'
				],
				5435,
				PIECE
			],
			[
				[
					'Schaltkabel ersetzen, inklusive Einstellen der Gänge',
					'Gear cable replacement, including indexing',
					'Remplacement du câble de vitesse, réglage compris',
					'Sostituzione cavo cambio, regolazione inclusa'
				],
				3160,
				PIECE
			],
			[
				['Arbeitszeit Werkstatt', 'Workshop labour', 'Main-d’œuvre atelier', 'Manodopera officina'],
				9600,
				HOUR
			],
			[
				['Lichtanlage prüfen', 'Lighting check', 'Contrôle de l’éclairage', 'Controllo luci'],
				1540,
				PIECE
			],
			[
				['Pedale, Aluminium', 'Pedals, aluminium', 'Pédales, aluminium', 'Pedali, alluminio'],
				6275,
				PIECE
			]
		]
	},
	garden: {
		name: ['Gartenbau Muster', 'Sample Gardens', 'Jardins Modèle', 'Giardini Modello'],
		prefix: 'G',
		goods: [
			[['Hecke schneiden', 'Hedge trimming', 'Taille de haie', 'Taglio siepe'], 1185, METRE],
			[
				[
					'Rasen mähen und Schnittgut abführen',
					'Lawn mowing and removal of clippings',
					'Tonte et évacuation de l’herbe',
					'Taglio prato e smaltimento erba'
				],
				7450,
				HOUR
			],
			[['Lavendel im Topf', 'Lavender, potted', 'Lavande en pot', 'Lavanda in vaso'], 925, PIECE],
			[
				['Rindenmulch, Sack', 'Bark mulch, bag', 'Écorces de pin, sac', 'Corteccia, sacco'],
				1360,
				PIECE
			],
			[
				['Beet anlegen', 'Laying out a bed', 'Création d’un massif', 'Creazione aiuola'],
				8230,
				HOUR
			],
			[
				['Randstein setzen', 'Setting edging stones', 'Pose de bordures', 'Posa cordoli'],
				3415,
				METRE
			],
			[
				[
					'Apfelbaum, Halbstamm',
					'Apple tree, half standard',
					'Pommier demi-tige',
					'Melo, mezzo fusto'
				],
				11890,
				PIECE
			],
			[
				[
					'Bewässerung prüfen',
					'Irrigation check',
					'Contrôle de l’arrosage',
					'Controllo irrigazione'
				],
				5605,
				PIECE
			],
			[['Anfahrt', 'Travel', 'Déplacement', 'Trasferta'], 4500, PIECE],
			[
				[
					'Pflanzerde, 40 Liter',
					'Potting soil, 40 litres',
					'Terreau, 40 litres',
					'Terriccio, 40 litri'
				],
				1295,
				PIECE
			]
		]
	},
	print: {
		name: ['Druckerei Fiktiv', 'Fictional Press', 'Imprimerie Fictive', 'Tipografia Fittizia'],
		prefix: 'D',
		goods: [
			[
				[
					'Visitenkarten, 250 Stück',
					'Business cards, set of 250',
					'Cartes de visite, lot de 250',
					'Biglietti da visita, 250 pezzi'
				],
				6840,
				PIECE
			],
			[
				['Plakat A2, matt', 'Poster A2, matt', 'Affiche A2, mate', 'Manifesto A2, opaco'],
				1975,
				PIECE
			],
			[
				[
					'Satz und Gestaltung',
					'Typesetting and design',
					'Composition et mise en page',
					'Composizione e grafica'
				],
				11500,
				HOUR
			],
			[
				[
					'Broschüre, 16 Seiten, geheftet',
					'Booklet, 16 pages, stapled',
					'Brochure, 16 pages, agrafée',
					'Opuscolo, 16 pagine, spillato'
				],
				385,
				PIECE
			],
			[['Korrekturabzug', 'Proof', 'Épreuve', 'Bozza di stampa'], 2230, PIECE],
			[['Falzen', 'Folding', 'Pliage', 'Piegatura'], 4715, HOUR],
			[
				[
					'Papier 120 g, Paket',
					'Paper 120 gsm, ream',
					'Papier 120 g, ramette',
					'Carta 120 g, risma'
				],
				2660,
				PIECE
			],
			[
				[
					'Stempel, selbstfärbend',
					'Stamp, self-inking',
					'Tampon auto-encreur',
					'Timbro autoinchiostrante'
				],
				3990,
				PIECE
			],
			[
				[
					'Etiketten auf Rolle, wetterfest und ablösbar',
					'Labels on a roll, weatherproof and removable',
					'Étiquettes en rouleau, résistantes et amovibles',
					'Etichette in rotolo, resistenti e rimovibili'
				],
				8155,
				PIECE
			],
			[['Lieferung', 'Delivery', 'Livraison', 'Consegna'], 1400, PIECE]
		]
	}
};

export type Trade = 'bicycle' | 'garden' | 'print';

export function catalogue(trade: Trade, language: Language): { name: string; goods: Good[] } {
	const n = LANGUAGES.indexOf(language);
	const t = TRADES[trade];
	if (!t || n < 0) throw new Error(`no goods for "${trade}" in "${language}"`);
	return {
		name: t.name[n],
		goods: t.goods.map(([text, price, unit], i) => ({
			number: `${t.prefix}-${1040 + i * 17}`,
			text: text[n],
			price,
			unit: unit[n]
		}))
	};
}

export const PEOPLE: [name: string, street: string, town: string][] = [
	['Erika Beispiel', 'Musterweg 7', '0000 Musterhausen'],
	['Max Mustermann', 'Beispielgasse 14', '0000 Beispielstadt'],
	['Lea Fiktiv', 'Erfundenplatz 21', '0000 Fiktivdorf'],
	['Jean Modèle', 'Rue Fictive 3', '0000 Exempleville']
];

export interface Labels {
	invoice: string;
	date: string;
	customer: string;
	number: string;
	text: string;
	quantity: string;
	unit: string;
	price: string;
	amount: string;
	subtotal: string;
	discount: string;
	vat: string;
	total: string;
	carry: string;
	page: string;
	terms: string;
	sample: string;
}

export const LABELS: Record<Language, Labels> = {
	de: {
		invoice: 'Rechnung',
		date: 'Datum',
		customer: 'Kunden-Nr.',
		number: 'Art.-Nr.',
		text: 'Bezeichnung',
		quantity: 'Menge',
		unit: 'Einh.',
		price: 'Preis',
		amount: 'Betrag',
		subtotal: 'Zwischentotal',
		discount: 'Rabatt',
		vat: 'MWST',
		total: 'Total',
		carry: 'Übertrag',
		page: 'Seite',
		terms: 'Zahlbar innert 30 Tagen.',
		sample: 'MUSTER: erfunden, nicht bezahlen'
	},
	en: {
		invoice: 'Invoice',
		date: 'Date',
		customer: 'Customer no.',
		number: 'Item no.',
		text: 'Description',
		quantity: 'Qty',
		unit: 'Unit',
		price: 'Price',
		amount: 'Amount',
		subtotal: 'Subtotal',
		discount: 'Discount',
		vat: 'VAT',
		total: 'Total',
		carry: 'Carried forward',
		page: 'Page',
		terms: 'Payable within 30 days.',
		sample: 'SAMPLE: invented, do not pay'
	},
	fr: {
		invoice: 'Facture',
		date: 'Date',
		customer: 'N° client',
		number: 'N° art.',
		text: 'Désignation',
		quantity: 'Qté',
		unit: 'Unité',
		price: 'Prix',
		amount: 'Montant',
		subtotal: 'Sous-total',
		discount: 'Rabais',
		vat: 'TVA',
		total: 'Total',
		carry: 'Report',
		page: 'Page',
		terms: 'Payable dans les 30 jours.',
		sample: 'SPÉCIMEN : fictif, ne pas payer'
	},
	it: {
		invoice: 'Fattura',
		date: 'Data',
		customer: 'N. cliente',
		number: 'N. art.',
		text: 'Descrizione',
		quantity: 'Qtà',
		unit: 'Unità',
		price: 'Prezzo',
		amount: 'Importo',
		subtotal: 'Subtotale',
		discount: 'Sconto',
		vat: 'IVA',
		total: 'Totale',
		carry: 'Riporto',
		page: 'Pagina',
		terms: 'Pagabile entro 30 giorni.',
		sample: 'ESEMPIO: inventato, non pagare'
	}
};
