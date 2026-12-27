/** What a black-and-white printer makes of a page: solid black, and dots for every shade of grey. */
import type { Random } from './random.ts';
import type { Gray, Scene } from './types.ts';

/** Is the page one even shade around this pixel? Grey at the edge of a letter is not a shade. */
function even(g: Gray, x: number, y: number, r: number): boolean {
	const { data, width: w, height: h } = g;
	const v = data[y * w + x];
	for (const [dx, dy] of [
		[-r, 0],
		[r, 0],
		[0, -r],
		[0, r]
	]) {
		const [u, t] = [x + dx, y + dy];
		if (u < 0 || t < 0 || u >= w || t >= h) continue;
		if (Math.abs(data[t * w + u] - v) > 10) return false;
	}
	return true;
}

export function print(page: Gray, printer: Scene['printer'], mm: number, r: Random): Gray {
	const { width: w, height: h, data } = page;
	const out = new Uint8Array(data.length);
	const pitch = printer.dotPitch * mm;
	// slow waves in how well the toner covers, plus grain
	const [a, b, c] = [r.between(20, 60) * mm, r.between(20, 60) * mm, r() * 6];
	const grain = Float32Array.from({ length: 4096 }, () => r());
	let shade = 255;
	for (let y = 0, i = 0; y < h; y++)
		for (let x = 0; x < w; x++, i++) {
			let v = data[i];
			if (pitch > 0) {
				if (v >= 250 || v <= 8) {
					if (v >= 250) shade = 255;
				} else {
					const flat = even(page, x, y, 2);
					if (flat) shade = v;
					// a thin line or the edge of a letter is printed solid, not as dots
					if (!flat && v < 135) v = 0;
					else if (flat || shade < 250) {
						// nearest dot of a lattice turned by 45 degrees
						const p = (x + y) / pitch;
						const q = (x - y) / pitch;
						const [dp, dq] = [p - Math.round(p), q - Math.round(q)];
						const distance = Math.hypot(dp, dq) * pitch * Math.SQRT1_2;
						const radius = Math.max(
							printer.dotMin * mm,
							pitch * Math.sqrt((1 - shade / 255) / (2 * Math.PI))
						);
						v = 255 * Math.max(0, Math.min(1, distance - radius + 0.5));
					}
				}
			}
			if (v < 250 && printer.wear > 0) {
				const cover = 0.5 + 0.5 * Math.sin(x / a + c) * Math.cos(y / b - c);
				const speck = grain[(x * 31 + y * 1787) & 4095];
				v += (255 - v) * printer.wear * (0.45 * cover + 0.55 * speck);
			}
			out[i] = v;
		}
	return { data: out, width: w, height: h };
}
