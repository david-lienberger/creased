/**
 * All the sheets of the overview in one picture, plain and with every word marked.
 *
 *   node docs/video/overview.ts assets/
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const dir = join(process.argv[2], 'wall');
const [COLS, ROWS, W, H] = [50, 20, 130, 161];
const [plain, marked] = [0, 1].map(() => createCanvas(COLS * W, ROWS * H));
let words = 0;
for (let n = 0; n < COLS * ROWS; n++) {
	const name = join(dir, String(n).padStart(3, '0'));
	const img = await loadImage(`${name}.jpg`);
	const boxes: [amount: number, ...corners: number[]][] = JSON.parse(
		readFileSync(`${name}.json`, 'utf8')
	);
	words += boxes.length;
	for (const canvas of [plain, marked]) {
		const c = canvas.getContext('2d');
		c.save();
		c.translate((n % COLS) * W, Math.floor(n / COLS) * H);
		c.beginPath();
		c.rect(0, 0, W - 1, H - 1);
		c.clip();
		c.scale(W / img.width, W / img.width);
		c.translate(0, -(img.height - (H * img.width) / W) / 2);
		c.imageSmoothingQuality = 'high';
		c.drawImage(img, 0, 0);
		if (canvas === marked)
			for (const [amount, ...p] of boxes) {
				// a little larger than the word, or nothing would be left of it at this size
				c.fillStyle = c.strokeStyle = amount ? '#ff3517' : '#2467ff';
				c.lineWidth = 3;
				c.beginPath();
				for (let i = 0; i < 8; i += 2) c.lineTo(p[i], p[i + 1]);
				c.closePath();
				c.fill();
				c.stroke();
			}
		c.restore();
	}
}
writeFileSync(join(dir, 'plain.jpg'), plain.toBuffer('image/jpeg', 90));
writeFileSync(join(dir, 'marked.jpg'), marked.toBuffer('image/jpeg', 90));
writeFileSync(join(dir, 'count.json'), JSON.stringify({ sheets: COLS * ROWS, words }));
console.log(words, 'words');
