/** Seeded random numbers: the same seed gives the same photo. */
export interface Random {
	(): number;
	between(low: number, high: number): number;
	/** Roughly normal. */
	around(middle: number, spread: number): number;
	chance(share: number): boolean;
	pick<T>(list: readonly T[]): T;
}

export function seeded(seed: string): Random {
	let h = 2166136261;
	for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	const next = () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return Object.assign(next, {
		between: (low: number, high: number) => low + (high - low) * next(),
		around: (middle: number, spread: number) =>
			middle + spread * (next() + next() + next() + next() - 2) * 1.73,
		chance: (share: number) => next() < share,
		pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]
	});
}
