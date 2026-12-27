/**
 * Draws the frames of the film.
 *
 *   node docs/video/frames.ts assets/ measured/ fonts/ frames/ [part of parts | --at 1.5,9.2]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

// not a dependency of creased: any installed Playwright will do, a global one too
const { chromium } = createRequire(import.meta.url)('playwright');

interface Route {
	request(): { url(): string };
	fulfill(answer: { contentType: string; body: string | Buffer }): Promise<void>;
}

const [assets, measured, fonts, out, part = '0', parts = '1'] = process.argv.slice(2);
const FPS = 60;
const SECONDS = 40;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e: Error) => console.error(e));
const where: Record<string, string> = { a: assets, m: measured, f: fonts };
const types: Record<string, string> = {
	'.jpg': 'image/jpeg',
	'.json': 'application/json',
	'.woff2': 'font/woff2'
};
await page.route('http://film/**', (route: Route) => {
	const [, dir, ...rest] = new URL(route.request().url()).pathname.split('/');
	if (!rest.length)
		return route.fulfill({
			contentType: 'text/html',
			body: `<meta charset="utf-8"><canvas width="1920" height="1080"></canvas><script type="module">${readFileSync(join(import.meta.dirname, 'film.js'), 'utf8')}</script>`
		});
	const file = join(where[dir], ...rest);
	return route.fulfill({ contentType: types[extname(file)], body: readFileSync(file) });
});
await page.goto('http://film/');
await page.waitForFunction('window.ready');
await page.evaluate('window.ready');

const shoot = async (t: number, file: string) => {
	const url = await page.evaluate(async (t: number) => {
		await (window as unknown as { draw(t: number): Promise<void> }).draw(t);
		return document.querySelector('canvas')!.toDataURL('image/jpeg', 0.95);
	}, t);
	writeFileSync(join(out, file), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
};
if (part === '--at') {
	for (const t of parts.split(',')) await shoot(Number(t), `${t}.jpg`);
} else {
	const all = FPS * SECONDS;
	const [from, to] = [0, 1].map((k) => Math.round((all * (Number(part) + k)) / Number(parts)));
	for (let f = from; f < to; f++) await shoot(f / FPS, `${String(f).padStart(5, '0')}.jpg`);
}
await browser.close();
