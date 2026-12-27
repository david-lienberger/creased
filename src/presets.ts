/** Scenes drawn at random around typical situations. */
import { seeded, type Random } from './random.ts';
import type { Scene } from './types.ts';

const base = (r: Random): Scene => ({
	photo: { width: 1932, height: 2576, quality: 88 },
	paper: {
		width: 210,
		height: 297,
		creases: [],
		curl: r.around(0, 1.5),
		crumple: { depth: 0, facet: 30, pattern: 1 },
		white: 0.9,
		showThrough: 0,
		below: null
	},
	printer: { dotPitch: 0, dotMin: 0.09, wear: r.between(0, 0.12) },
	camera: {
		distance: r.between(330, 480),
		pitch: r.around(0, 2),
		yaw: r.around(0, 2),
		roll: r.around(0, 1.2),
		fill: r.between(0.88, 0.97),
		shift: [r.around(0, 0.01), r.around(0, 0.01)],
		defocus: [0.5, 0.5],
		shake: { length: 0, angle: 0 },
		noise: 1,
		smoothing: 0.3,
		sharpening: 0.4
	},
	light: { angle: r.between(0, 360), direct: 0.3, exposure: r.between(190, 235), shadows: [] },
	table: {
		brightness: r.between(70, 150),
		texture: r.between(1, 6),
		borders: r.between(0, 1.4),
		dark: r.between(20, 60)
	}
});

/** A letter was folded for its envelope: once in the middle or twice in thirds. */
function folded(s: Scene, r: Random, angle: [number, number]) {
	const one = () => ({
		angle: r.between(...angle),
		slant: r.around(0, 0.4)
	});
	s.paper.creases = r.chance(0.7)
		? [{ at: r.around(148.5, 3), ...one() }]
		: [
				{ at: r.around(99, 2), ...one() },
				{ at: r.around(198, 2), ...one(), angle: -r.between(...angle) }
			];
}

function train(r: Random): Scene {
	const s = base(r);
	folded(s, r, [10, 22]);
	s.paper.showThrough = r.chance(0.6) ? r.between(0.02, 0.07) : 0;
	s.paper.below = r.chance(0.4) ? [r.between(1, 4), r.between(-3, 2)] : null;
	s.printer = {
		dotPitch: r.between(0.64, 0.72),
		dotMin: r.between(0.08, 0.1),
		wear: r.between(0.02, 0.14)
	};
	s.camera.roll = r.around(0, 3);
	s.camera.pitch = r.around(0, 5);
	s.camera.yaw = r.around(0, 4);
	s.camera.defocus = [r.between(0.5, 1.1), r.between(0.5, 1.1)];
	s.camera.shake = { length: r.between(0, 3.2), angle: r.between(0, 180) };
	s.camera.noise = r.between(1, 3);
	s.camera.smoothing = r.between(0.4, 0.8);
	s.camera.sharpening = r.between(0.4, 0.9);
	s.light.exposure = r.between(180, 220);
	s.light.shadows = [shadow(r, [0.3, 0.5])];
	s.table.borders = r.between(0.6, 2.4);
	return s;
}

export const PRESETS = {
	/** Good light, flat paper, steady hand. */
	desk: base,
	/** Read at the kitchen table: folded, a shadow. */
	kitchen(r: Random): Scene {
		const s = base(r);
		folded(s, r, [4, 12]);
		s.printer.dotPitch = r.chance(0.6) ? r.between(0.6, 0.75) : 0;
		s.camera.defocus = [r.between(0.4, 0.9), r.between(0.4, 1)];
		s.light.shadows = [shadow(r, [0.15, 0.4])];
		return s;
	},
	/** On a tray in a moving train: everything at once. */
	train,
	/** The worst of a journey: deeper creases, longer shadows, less light, more movement. */
	storm(r: Random): Scene {
		const s = train(r);
		folded(s, r, [18, 32]);
		s.paper.curl = r.around(0, 6);
		s.printer.dotPitch = r.between(0.66, 0.76);
		s.printer.dotMin = r.between(0.1, 0.12);
		s.camera.defocus = [r.between(0.8, 1.5), r.between(0.8, 1.5)];
		s.camera.shake.length = r.between(1, 4);
		s.camera.fill = r.between(0.82, 0.93);
		s.light.exposure = r.between(140, 180);
		s.light.shadows = [shadow(r, [0.3, 0.5], [0.05, 0.4], [0.5, 0.8])];
		return s;
	},
	/** Squeezed into a pocket, then smoothed out on the kitchen table under a lamp. */
	pocket(r: Random): Scene {
		const s = base(r);
		folded(s, r, [2, 8]);
		s.paper.crumple = {
			depth: r.between(4, 14),
			facet: r.between(22, 40),
			pattern: Math.floor(r.between(1, 1e6))
		};
		s.printer.dotPitch = r.chance(0.6) ? r.between(0.6, 0.75) : 0;
		s.camera.roll = r.around(0, 3);
		s.camera.pitch = r.around(0, 4);
		s.camera.yaw = r.around(0, 3);
		s.camera.defocus = [r.between(0.4, 0.9), r.between(0.4, 0.9)];
		s.camera.noise = r.between(1, 2);
		s.light.direct = r.between(0.4, 0.75);
		s.light.exposure = r.between(150, 215);
		return s;
	}
} satisfies Record<string, (r: Random) => Scene>;

export type Preset = keyof typeof PRESETS;

/** A band across the photo; every second one runs out of the picture. */
function shadow(
	r: Random,
	dark: [number, number],
	start: [number, number] = [0.2, 0.7],
	length: [number, number] = [0.2, 0.4]
) {
	const from = r.between(...start);
	return {
		from,
		to: r.chance(0.5) ? 2 : from + r.between(...length),
		angle: r.around(0, 12),
		soft: r.between(0.008, 0.04),
		dark: r.between(...dark)
	};
}

export const scene = (preset: Preset, seed: string): Scene => PRESETS[preset](seeded(seed));
