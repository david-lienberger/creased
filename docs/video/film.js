/** The film as a function of time: `draw(t)` paints the picture at second t. 120 beats a minute. */
// pictures are H high, the caption stands below them, and nothing is written on a picture
const [W, H, FULL] = [1920, 950, 1080];
const [INK, PAPER, RED, BLUE] = ['#1a1a18', '#f6f4ee', '#d9412a', '#3f78ee'];
const canvas = document.querySelector('canvas');
const c = canvas.getContext('2d');

const clamp = (v) => Math.max(0, Math.min(1, v));
/** 0 to 1 between two times, fast at first. */
const ease = (t, from, to) => 1 - (1 - clamp((t - from) / (to - from))) ** 3;
const smooth = (t, from, to) => {
	const k = clamp((t - from) / (to - from));
	return k * k * (3 - 2 * k);
};
const mix = (a, b, k) => a + (b - a) * k;
const three = (n) => String(n).padStart(3, '0');

const images = new Map();
async function image(name) {
	if (!images.has(name)) {
		if (images.size > 125) images.delete(images.keys().next().value);
		const i = new Image();
		i.src = name;
		await i.decode();
		images.set(name, i);
	}
	return images.get(name);
}
const data = {};
const json = async (name) => (data[name] ??= await (await fetch(name)).json());

/** Part of a picture around a centre, `width` picture pixels wide, into a frame on the screen. */
function part(img, cx, cy, width, x = 0, y = 0, w = W, h = H) {
	const high = (width * h) / w;
	c.save();
	c.beginPath();
	c.rect(x, y, w, h);
	c.clip();
	c.imageSmoothingQuality = 'high';
	const k = w / width;
	c.drawImage(
		img,
		x - (cx - width / 2) * k,
		y - (cy - high / 2) * k,
		img.width * k,
		img.height * k
	);
	c.restore();
}
const fill = (color, x = 0, y = 0, w = W, h = H) => {
	c.fillStyle = color;
	c.fillRect(x, y, w, h);
};
const font = (size, name = 'Mono') => (c.font = `${size}px ${name}`);

/** What there is to see, in one sentence, and on the right the setting that did it. */
function caption(text, setting = '') {
	fill(PAPER, 0, H, W, FULL - H);
	c.fillStyle = INK;
	font(46, 'Caption');
	c.fillText(text, 60, H + 80);
	mono(setting, W - 60, H + 78, 26, '#77756d', 'right');
}
function mono(text, x, y, size = 26, color = PAPER, align = 'left') {
	font(size);
	c.textAlign = align;
	c.fillStyle = color;
	c.fillText(text, x, y);
	c.textAlign = 'left';
}
const middle = (corners) => [0, 1].map((i) => corners.reduce((s, p) => s + p[i], 0) / 4);

// ---------------------------------------------------------------- the scenes

/** A note by hand, written from left to right. */
function note(t, at, text, x, y, size = 84, color = RED, tilt = -4, time = 0.45) {
	if (t < at) return;
	c.save();
	c.translate(x, y);
	c.rotate((tilt * Math.PI) / 180);
	font(size, 'Hand');
	const w = c.measureText(text).width + 30;
	c.beginPath();
	c.rect(-10, -size * 1.2, w * clamp((t - at) / time), size * 2);
	c.clip();
	c.fillStyle = color;
	c.strokeStyle = color;
	c.lineWidth = size / 45;
	c.fillText(text, 0, 0);
	c.strokeText(text, 0, 0);
	c.restore();
}

/** 0 to 3: four photos, four beats, and time to read the question. */
async function question(t) {
	const shots = [
		['a/hook/49.jpg', 1040, 1010, 1500],
		['a/hook/108.jpg', 900, 1050, 1560],
		['a/hook/91.jpg', 980, 760, 1360],
		['m/1-6.jpg', 1000, 1180, 1500]
	];
	const n = Math.min(3, Math.floor(t * 2));
	const [name, x, y, w] = shots[n];
	part(await image(name), x, y, w * (1 - 0.05 * (t - n / 2)));
	caption('Invoices arrive like this. Can your software read them?');
}

/** 3 to 6: it can, wrongly. */
async function wrong(t) {
	const { list } = await json('m/1-6.json');
	const word = list.find((w) => w.field === 'lines.8.amount');
	const [x, y] = middle(word.corners);
	const k = ease(t, 3, 3.4);
	const wide = mix(1395, 250, k) * (1 - 0.02 * (t - 3));
	const [cx, cy] = [mix(1000, x - 58, k), mix(1180, y + 2, k)];
	part(await image('m/1-6.jpg'), cx, cy, wide);
	const at = ([px, py]) => [(px - cx) * (W / wide) + W / 2, (py - cy) * (W / wide) + H / 2];
	c.strokeStyle = RED;
	c.lineWidth = 6;
	c.beginPath();
	word.corners.map(at).forEach((p) => c.lineTo(...p));
	c.closePath();
	c.stroke();
	caption(
		t < 4 ? `This says ${word.text}.` : `This says ${word.text}. Tesseract read ${word.got}.`
	);
}

/** 4 to 8: the name, printed on a sheet that does what the name says. */
async function name(t) {
	part(
		await image(`a/title/${three(Math.min(119, Math.floor((t - 4) * 30)))}.jpg`),
		960,
		540,
		1920,
		0,
		0,
		W,
		FULL
	);
}

const LEFT = 810;
const stages = [
	{ at: 10, file: 'page', say: 'An invented invoice.', code: 'seed: "film"' },
	{
		at: 11,
		file: 'print',
		say: 'Printed: a laser printer has no grey, only dots.',
		code: 'printer.dotPitch: 0.68 mm'
	},
	{ at: 15, file: 'paper', say: 'Photographed, not quite from above.', code: 'camera.pitch: 6°' },
	{ at: 16, file: 'shadow', say: 'An arm is in the light.', code: 'light.shadows[0].dark: 0.45' },
	{ at: 17, file: 'shake', say: 'And the hand is not steady.', code: 'camera.shake: 4 px at 35°' }
];

/** 10 to 18: what happens inside. */
async function inside(t) {
	if (t >= 12 && t < 15) return folding(t);
	const n = stages.findLastIndex((s) => t >= s.at);
	const truth = (await json('a/steps/truth.json')).pages[0];
	const side = async (stage, from) => {
		const img = await image(`a/steps/${stage.file}.jpg`);
		const flat = stage.at < 12;
		const k = flat ? img.width / truth.scene.paper.width : 1;
		const find = (field) =>
			flat
				? ((w) => [(w.x + w.width / 2) * k, (w.y + w.height / 2) * k])(
						truth.words.find((w) => w.field === field)
					)
				: middle(truth.photo.words.find((w) => w.field === field).corners);
		c.save();
		c.beginPath();
		c.rect(from, 0, W - from, H);
		c.clip();
		fill(INK);
		if (flat) part(img, img.width / 2, img.height / 2, img.width * 1.04, 0, 0, LEFT, H);
		else part(img, img.width / 2, img.height / 2, img.width, 0, 0, LEFT, H);
		const [x, y] = find('lines.3.price');
		// closer in the printing step, to see the dots
		const width = stage.file === 'print' ? mix(700, 330, smooth(t, 11.05, 11.5)) : flat ? 700 : 500;
		part(
			img,
			x + width * 0.08,
			y,
			width * (1 - 0.03 * (t - stage.at)),
			LEFT + 6,
			0,
			W - LEFT - 6,
			H
		);
		c.restore();
	};
	const stage = stages[n];
	await side(stage, 0);
	fill(INK, LEFT, 0, 6, H);
	caption(stage.say, stage.code);
}

/** 12 to 15: the sheet as the program sees it, a surface in space. */
async function folding(t) {
	const f = three(Math.min(215, Math.floor((t - 12) * 72 + 1e-6)));
	// the pictures are 1080 high: all of the sheet is to be seen
	const [k, shift] = [H / FULL, (W - (W * H) / FULL) / 2 + 60];
	fill('#1b1a18');
	c.drawImage(await image(`a/fold/${f}.jpg`), shift, 0, W * k, H);
	const grid = await json(`a/fold/${f}.json`);
	const [nx, ny] = [39, 55];
	c.strokeStyle = BLUE;
	c.lineWidth = 1.6;
	c.globalAlpha = 0.85 * ease(t, 12.1, 12.4);
	c.beginPath();
	for (let j = 0; j < ny; j += 2)
		for (let i = 0; i < nx; i++)
			c[i ? 'lineTo' : 'moveTo'](grid[j * nx + i][0] * k + shift, grid[j * nx + i][1] * k);
	for (let i = 0; i < nx; i += 2)
		for (let j = 0; j < ny; j++)
			c[j ? 'lineTo' : 'moveTo'](grid[j * nx + i][0] * k + shift, grid[j * nx + i][1] * k);
	c.stroke();
	c.globalAlpha = 1;
	const jump = (at, v) => v * ease(t, at, at + 0.16);
	const angle = jump(12.5, 34);
	const depth = jump(13.5, 8) + jump(13.75, 9);
	if (t < 13.5) caption('Folded.', `crease.angle: ${angle.toFixed(1)}°`);
	else
		caption(
			'Crumpled. Paper bends, but it does not stretch.',
			`crumple.depth: ${depth.toFixed(1)} mm`
		);
}

/** 16 to 20: and all the while it knows where every word went. */
async function truth(t) {
	const { words } = (await json('a/steps/truth.json')).pages[0].photo;
	const img = await image('a/steps/phone.jpg');
	const k = ease(t, 18, 18.35);
	const [cx, cy] = [mix(966, 1300, k), mix(1050, 1170, k)];
	const [w, wide] = [mix(1000, W, k), mix(1932, 1250, k) * (1 - 0.012 * (t - 16))];
	fill(INK);
	part(img, cx, cy, wide, 0, 0, w, H);
	const z = w / wide;
	const at = ([x, y]) => [(x - cx) * z + w / 2, (y - cy) * z + H / 2];
	const shown = Math.round(words.length * clamp((t - 16) / 1.9));
	c.save();
	c.beginPath();
	c.rect(0, 0, w, H);
	c.clip();
	words.slice(0, shown).forEach((word, i) => {
		const fresh = i > shown - 6 && shown < words.length;
		const amount = /amount$|^total$|^vat$|^subtotal$/.test(word.field ?? '');
		c.strokeStyle = fresh ? PAPER : amount ? RED : BLUE;
		c.lineWidth = fresh ? 5 : mix(2.5, 4, k);
		c.beginPath();
		word.corners.map(at).forEach((p) => c.lineTo(...p));
		c.closePath();
		c.stroke();
	});
	c.restore();
	if (k < 1) {
		c.globalAlpha = 1 - k;
		const rows = words.slice(Math.max(0, shown - 9), shown);
		rows.forEach((word, i) => {
			const y = H - 150 - (rows.length - 1 - i) * 84;
			const x = 1050 + k * 900;
			const amount = /amount$/.test(word.field ?? '');
			mono(JSON.stringify(word.text), x, y, 27, amount ? '#ff7a62' : PAPER);
			mono(word.field ?? 'no field', x + 330, y, 27, word.field ? '#8fb1ff' : '#77756d');
			mono(
				word.corners.map((p) => p.map((v) => v.toFixed(1)).join(',')).join('  '),
				x,
				y + 32,
				16,
				'#85827a'
			);
		});
		mono(`${three(shown)} / ${words.length} words`, 1050, H - 40, 27, PAPER);
		c.globalAlpha = 1;
		fill(INK, 1000 + k * 920, 0, W, 118);
		mono('film-1.json', 1050 + k * 900, 76, 30, '#a9a69c');
	}
	caption('creased knows every word, what it means and where it is.', 'film-1.json');
}

/** One value after the other, and not a crease moves. */
async function one(t) {
	const n = Math.min(3, Math.floor(t));
	fill(INK);
	part(await image(`a/one/${n}.jpg`), 966, 1040, 1900);
	caption(
		[
			'One thing can change on its own.',
			'Now in French.',
			'In another font.',
			'With a shadow. The creases stay.'
		][n],
		['language: "en"', 'language: "fr"', 'look.font: "mono"', 'light.shadows[0].dark: 0.5'][n]
	);
}

/** One thing changed, four times. The numbers are measured, see measure.ts. */
async function shaken(t) {
	const measured = await json('m/measured.json');
	fill(PAPER);
	for (const [i, shake] of [0, 4, 8, 12].entries()) {
		if (t < i / 2) continue;
		const { right, of } = measured.find((m) => m.shake === shake);
		const { list } = await json(`m/3-${shake}.json`);
		const [x, y] = middle(list.find((w) => w.field === 'lines.2.text').corners);
		const left = 60 + i * 455;
		part(await image(`m/3-${shake}.jpg`), x + 40, y + 60, 330, left, 60, 435, 640);
		font(110, 'Caption');
		c.fillStyle = INK;
		c.fillText(`${Math.round((right / of) * 100)} %`, left - 5, 830);
		mono(`camera.shake: ${shake} px`, left, 885, 26, '#77756d');
	}
	fill('#d8d5cb', 60, H, W - 120, 2);
	caption('More camera shake, and how many words Tesseract still reads.', '6 invoices, 645 words');
}

/** A thousand different sheets, from ten to all of them, and every word on them known. */
async function wall(t) {
	const { words } = await json('a/wall/count.json');
	const [cols, rows, cw, ch] = [50, 20, 480, 594];
	// how many rows are to be seen, and the middle of them
	const steps = [
		[0, 2, 22.5],
		[1, 4, 25],
		[1.5, 8, 25],
		[2, 20, 25]
	];
	let [high, col] = [2, 22.5];
	for (const [at, r, m] of steps) {
		const k = ease(t, at, at + 0.35);
		[high, col] = [high * (r / high) ** k, mix(col, m, k)];
	}
	const z = H / (high * ch);
	const [left, top] = [W / 2 - col * cw * z, H / 2 - (rows / 2) * ch * z];
	fill(INK);
	c.imageSmoothingQuality = 'high';
	if (z * ch > 150)
		for (let n = 0; n < cols * rows; n++) {
			const [x, y] = [left + (n % cols) * cw * z, top + Math.floor(n / cols) * ch * z];
			if (x >= W || y >= H || x + cw * z <= 0 || y + ch * z <= 0) continue;
			const img = await image(`a/wall/${three(n)}.jpg`);
			c.drawImage(img, 0, 23, cw, ch, x, y, cw * z - 2, ch * z - 2);
		}
	else {
		c.drawImage(await image('a/wall/plain.jpg'), left, top, cols * cw * z, rows * ch * z);
		const k = clamp((t - 2.5) / 0.5);
		if (k > 0) {
			c.save();
			c.beginPath();
			c.rect(0, 0, W * k, H);
			c.clip();
			c.drawImage(await image('a/wall/marked.jpg'), left, top, cols * cw * z, rows * ch * z);
			c.restore();
			if (k < 1) fill(PAPER, W * k - 6, 0, 6, H);
		}
	}
	const count = t < 1 ? 10 : t < 1.5 ? 40 : t < 2 ? 160 : 1000;
	const known = `${count} invoices, ${words.toLocaleString('en')} words, and it knows them all.`;
	caption(t < 2.5 ? `${count} invoices.` : t < 4.25 ? known : 'All made on one computer, offline.');
}

/** 28 to 32: and back to a flat sheet. */
async function end(t) {
	part(
		await image(`a/end/${three(Math.min(74, Math.floor((t - 28) * 30)))}.jpg`),
		960,
		540,
		1920,
		0,
		0,
		W,
		FULL
	);
	note(t, 30.75, 'go on, break something.', 1130, 985, 84, RED, -4, 0.5);
}

/** Start in the film, the scene, and how much later it comes than its own clock says. */
const scenes = [
	[0, question, 0],
	[3, wrong, 0],
	[6, name, 2],
	[10, inside, 0],
	[18, truth, 2],
	[22, one, 22],
	[26, shaken, 26],
	[30, wall, 30],
	[36, end, 8]
];

window.draw = async (t) => {
	const [, scene, late] = scenes.findLast(([at]) => t >= at);
	c.setTransform(1, 0, 0, 1, 0, 0);
	c.globalAlpha = 1;
	c.textBaseline = 'alphabetic';
	fill(INK, 0, 0, W, FULL);
	await scene(t - late);
};
window.ready = Promise.all(
	[
		['Black', 'martian-mono-latin-800-normal.woff2'],
		['Mono', 'martian-mono-latin-400-normal.woff2'],
		['Caption', 'archivo-latin-500-normal.woff2'],
		['Hand', 'reenie-beanie-latin-400-normal.woff2']
	].map(async ([name, file]) =>
		document.fonts.add(await new FontFace(name, `url(f/${file})`).load())
	)
);
