/**
 * The soundtrack, calculated like everything else: 120 beats a minute, 40 seconds, no
 * samples. Drums, a low bass and paper; no melody.
 *
 *   node docs/video/sound.ts sound.wav
 */
import { writeFileSync } from 'node:fs';
import { seeded } from '../../src/random.ts';

const SR = 48000;
const N = SR * 40;
const r = seeded('sound');
const noise = () => r() * 2 - 1;
type Bus = [Float32Array, Float32Array];
const bus = (): Bus => [new Float32Array(N), new Float32Array(N)];
/** `drums` stay in front, `music` makes room for every kick, `room` gets echo. */
const [drums, music, room] = [bus(), bus(), bus()];

let later = 0;
/** Adds a sound: `f(t)` is its value t seconds after `at`. */
function play(
	to: Bus,
	at: number,
	length: number,
	gain: number,
	f: (t: number) => number,
	pan = 0
) {
	const from = Math.round((at + later) * SR);
	for (let i = 0; i < length * SR && from + i < N; i++) {
		if (from + i < 0) continue;
		const v = f(i / SR) * gain;
		to[0][from + i] += v * Math.min(1, 1 - pan);
		to[1][from + i] += v * Math.min(1, 1 + pan);
	}
}
/** A filter that lets a band (or everything below) pass; `freq` may change. */
function filter(kind: 'low' | 'band' | 'high', q = 0.8) {
	let [low, band] = [0, 0];
	return (x: number, freq: number) => {
		const f = 2 * Math.sin((Math.PI * Math.min(freq, SR / 7)) / SR);
		low += f * band;
		const high = x - low - q * band;
		band += f * high;
		return { low, band, high }[kind];
	};
}
const note = (n: number) => 440 * 2 ** ((n - 69) / 12);

const kicks: number[] = [];
function kick(at: number, gain = 0.95) {
	kicks.push(at + later);
	let phase = 0;
	play(drums, at, 0.34, gain, (t) => {
		phase += (46 + 150 * Math.exp(-t * 38)) / SR;
		return (
			Math.tanh(1.8 * Math.sin(2 * Math.PI * phase)) * Math.exp(-t * 9) +
			(t < 0.003 ? noise() * 0.4 : 0)
		);
	});
}
function clap(at: number, gain = 0.5) {
	const f = filter('band', 0.7);
	play(drums, at, 0.22, gain, (t) => {
		const burst = t < 0.03 ? Math.exp(-(t % 0.01) * 260) : Math.exp(-(t - 0.03) * 24);
		return f(noise(), 1700) * burst;
	});
	const g = filter('band', 0.7);
	play(room, at, 0.12, gain * 0.35, (t) => g(noise(), 2100) * Math.exp(-t * 30));
}
function hat(at: number, gain = 0.16, long = false) {
	const f = filter('high', 1.2);
	play(
		drums,
		at,
		long ? 0.16 : 0.05,
		gain,
		(t) => f(noise(), 6500) * Math.exp(-t * (long ? 22 : 80)),
		0.25
	);
}
/** Paper: many tiny snaps, dense at first. */
function crunch(at: number, gain = 0.8, length = 0.34, grains = 90) {
	for (let k = 0; k < grains; k++) {
		const when = length * r() ** 1.9;
		const f = filter('band', r.between(0.12, 0.5));
		const freq = r.between(900, 5200);
		const decay = r.between(260, 1100);
		const loud = gain * r() ** 2 * (1 - (0.6 * when) / length);
		play(
			drums,
			at + when,
			0.02,
			loud,
			(t) => f(noise(), freq) * Math.exp(-t * decay),
			r.around(0, 0.7)
		);
	}
	const body = filter('low', 0.9);
	play(drums, at, length, gain * 0.35, (t) => body(noise(), 420) * Math.exp(-t * 16));
}
function shutter(at: number, gain = 0.6) {
	for (const [d, freq] of [
		[0, 2600],
		[0.055, 1700]
	]) {
		const f = filter('band', 0.25);
		play(drums, at + d, 0.05, gain, (t) => f(noise(), freq) * Math.exp(-t * 130));
	}
}
/** A pen on paper. */
function scribble(at: number, length: number, gain = 0.16) {
	const f = filter('band', 0.6);
	play(
		drums,
		at,
		length,
		gain,
		(t) => f(noise(), 3000 + 900 * Math.sin(t * 61)) * Math.abs(Math.sin(t * 34)) ** 1.5,
		0.2
	);
}
/** Felt more than heard: a sine with a little of its octave, so that small speakers have it too. */
function bass(at: number, n: number, length = 0.2, gain = 0.42) {
	const hz = note(n);
	play(music, at, length, gain, (t) => {
		const v = Math.sin(2 * Math.PI * hz * t) + 0.22 * Math.sin(4 * Math.PI * hz * t);
		return Math.tanh(1.3 * v) * Math.min(1, t * 200) * Math.min(1, (length - t) * 60);
	});
}
/** A soft, dark chord that fades in and out. */
function chord(at: number, length: number, notes: number[], gain = 0.05) {
	for (const [i, n] of notes.entries()) {
		const hz = note(n);
		const wave = (t: number) =>
			(Math.sin(2 * Math.PI * hz * 1.002 * t) +
				Math.sin(2 * Math.PI * hz * 0.998 * t) +
				0.2 * Math.sin(4 * Math.PI * hz * t)) *
			Math.min(1, t * 12) *
			Math.min(1, (length - t) * 4);
		play(music, at, length, gain, wave, (i - 1) * 0.4);
	}
}
/** The dry click of a stick, for the off-beats. */
function rim(at: number, gain = 0.16, pan = 0.3) {
	const tone = (t: number) =>
		(Math.sin(2 * Math.PI * 1650 * t) + 0.6 * Math.sin(2 * Math.PI * 820 * t)) * Math.exp(-t * 170);
	play(drums, at, 0.04, gain, tone, pan);
	play(room, at, 0.04, gain * 0.4, tone, -pan);
}

const [AM, F, C, G] = [
	[57, 60, 64],
	[53, 57, 60],
	[55, 60, 64],
	[55, 59, 62]
];
/** One bar (2 s) of the beat. */
function bar(at: number, root: number, notes: number[] | null, busy = false) {
	for (let b = 0; b < 4; b++) {
		kick(at + b / 2);
		if (b % 2) clap(at + b / 2, 0.42);
		hat(at + b / 2 + 0.25, 0.16, true);
		if (busy) for (const s of [1, 3]) hat(at + b / 2 + s / 8, 0.08);
	}
	for (const s of [3, 11]) rim(at + s / 8);
	for (const [s, length] of [
		[2, 0.22],
		[6, 0.34],
		[11, 0.12],
		[14, 0.22]
	])
		bass(at + s / 8, root, length);
	if (notes) chord(at, 2, notes);
}

// 0 to 6: a question, and the wrong answer
for (const at of [0, 0.5, 1, 1.5]) {
	shutter(at, 0.8);
	kick(at, 0.75);
}
for (let s = 4; s < 11; s++) hat(s / 4 + 0.125, 0.06);
bass(1.5, 33, 0.9, 0.35);
clap(2.5, 0.3);
kick(3, 1);
bass(3, 32, 0.45);
for (const at of [3.5, 4]) {
	kick(at, 0.9);
	shutter(at, 0.4);
}
bass(4, 32, 0.5);
for (const at of [5, 5.5, 5.75]) clap(at, 0.2 + 0.2 * (at - 5));

// 6 to 10: the name
kick(6, 1);
bass(6, 33, 0.45);
chord(6, 2, AM);
for (const [at, g] of [
	[6.5, 0.8],
	[7, 1.05],
	[7.5, 1.35]
]) {
	crunch(at, g, 0.36, 110);
	kick(at);
	bass(at, 33, 0.3);
}
crunch(8, 0.6, 0.5);
bar(8, 33, AM);

// 10 to 18: one step every two beats
bar(10, 33, AM);
bar(12, 29, F);
crunch(12.5, 0.7, 0.12, 60);
bar(14, 36, C);
crunch(13.5, 1.2);
crunch(13.75, 1.3);
bar(16, 31, G, true);
for (const at of [10, 11, 12, 15, 16, 17]) shutter(at, 0.5);
for (let q = 0; q < 4; q++) clap(17.5 + q / 8, 0.12 + q * 0.05);

// 18 to 22: every word; the drums step back, and return
later = -2;
kick(20, 1);
chord(20, 2, [45, 52, 57, 60], 0.06);
for (let s = 0; s < 16; s++) hat(20 + s / 8, 0.05 + (s % 4 === 2 ? 0.05 : 0));
for (const s of [3, 6, 11, 14]) rim(20 + s / 8, 0.13, s % 2 ? 0.4 : -0.4);
bar(22, 29, F);

// 22 to 26: a click for every value that changes
later = 22;
bar(0, 33, AM);
bar(2, 36, C);
for (const at of [0, 1, 2, 3]) shutter(at, 0.8);
clap(1.25, 0.25);

// 26 to 30: more shake on every beat, until the reader gives up
later = 26;
bar(0, 29, F);
bar(2, 31, G);
for (const i of [0, 1, 2, 3]) {
	shutter(i / 2, 0.5);
	crunch(i / 2, 0.2 + i * 0.25, 0.2, 50);
}

// 30 to 36: a thousand sheets, a step back on every kick; then a pen runs over all of them
later = 30;
bar(0, 33, AM, true);
bar(2, 29, F, true);
bar(4, 31, G, true);
for (const [at, gain] of [
	[0, 0.5],
	[1, 0.65],
	[1.5, 0.75],
	[2, 0.9]
])
	shutter(at, gain);
crunch(2, 0.9, 0.4, 110);
scribble(2.5, 0.5, 0.28);
for (let q = 0; q < 4; q++) clap(5.5 + q / 8, 0.12 + q * 0.05);

// 36 to 40: smoothed out
later = 6;
for (const [at, g] of [
	[30, 1.4],
	[30.5, 1.2],
	[31, 0.9],
	[31.5, 0.55]
]) {
	kick(at, 0.95);
	crunch(at, g, 0.4, 110);
	bass(at, at < 31 ? 29 : 31, 0.3);
}
chord(30, 2, F);
kick(32, 1);
bass(32, 33, 1.2, 0.4);
chord(32, 2, [45, 57, 60, 64], 0.05);
scribble(32.5, 0.75, 0.16);

later = 0;

// the room: an echo that crosses from side to side, dotted eighths
const D = Math.round(0.375 * SR);
for (let i = D; i < N; i++) {
	room[0][i] += room[1][i - D] * 0.42;
	room[1][i] += room[0][i - D] * 0.42;
}
const duck = new Float32Array(N).fill(1);
for (const at of kicks)
	for (let i = 0; i < 0.26 * SR; i++) {
		const k = Math.round(at * SR) + i;
		if (k < N) duck[k] = Math.min(duck[k], 0.25 + 0.75 * Math.min(1, i / (0.24 * SR)) ** 1.5);
	}
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + N * 4, 4);
wav.write('WAVEfmt ', 8);
[
	[16, 4],
	[1, 2],
	[2, 2],
	[SR, 4],
	[SR * 4, 4],
	[4, 2],
	[16, 2]
].reduce((at, [v, size]) => wav.writeUIntLE(v, at, size), 16);
wav.write('data', 36);
wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
	const fade = Math.min(1, (N - i) / (0.7 * SR));
	for (const s of [0, 1]) {
		const v = drums[s][i] * 0.8 + (music[s][i] + room[s][i]) * duck[i];
		wav.writeInt16LE(Math.round(Math.tanh(v * 1.15) * 0.93 * fade * 32767), 44 + i * 4 + s * 2);
	}
}
writeFileSync(process.argv[2] ?? 'sound.wav', wav);
