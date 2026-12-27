/**
 * Anywhere in a recipe a value can be left open: `{ "oneOf": [1, 2] }` or `{ "from": 7, "to": 9 }`.
 * `choose` settles every open value and leaves all others alone. Each has random
 * numbers of its own, so that fixing one value does not change any other: vary one thing at a time.
 */
import { seeded } from './random.ts';

export type Open<T> =
	| T
	| { oneOf: Open<T>[] }
	| (T extends number ? { from: number; to: number; step?: number } : never)
	| (T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: Open<T[K]> } : never);

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

/** Only these keys and no others: a shadow also has a `from` and a `to`, but more besides. */
const isList = (v: Record<string, unknown>): v is { oneOf: unknown[] } =>
	Array.isArray(v.oneOf) && Object.keys(v).length === 1;
const isRange = (v: Record<string, unknown>): v is { from: number; to: number; step?: number } =>
	typeof v.from === 'number' &&
	typeof v.to === 'number' &&
	Object.keys(v).every((k) => k === 'from' || k === 'to' || k === 'step');

export function choose<T>(open: Open<T>, seed: string): T {
	const value: unknown = open;
	if (Array.isArray(value)) return value.map((v, i) => choose(v, `${seed}.${i}`)) as T;
	if (!isObject(value)) return value as T;
	const r = seeded(seed);
	if (isList(value)) return choose(r.pick(value.oneOf), `${seed}.oneOf`) as T;
	if (isRange(value)) {
		const { from, to, step } = value;
		if (step === undefined) return r.between(from, to) as T;
		const steps = Math.floor((to - from) / step + 1e-9);
		return Number((from + step * Math.floor(r() * (steps + 1))).toFixed(6)) as T;
	}
	return Object.fromEntries(
		Object.entries(value).map(([k, v]) => [k, choose(v, `${seed}.${k}`)])
	) as T;
}

/** `over` on top of `base`, key by key. An unknown key is a typing mistake, so it is an error. */
export function merge<T>(base: T, over: unknown, path = ''): T {
	if (over === undefined) return base;
	if (!isObject(base) || !isObject(over)) return over as T;
	if ([base, over].some((v) => isList(v) || isRange(v))) return over as T;
	const out: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(over)) {
		if (!(key in base))
			throw new Error(
				`unknown setting "${path}${key}"; possible here: ${Object.keys(base).join(', ')}`
			);
		out[key] = merge(base[key as keyof T], value, `${path}${key}.`);
	}
	return out as T;
}
