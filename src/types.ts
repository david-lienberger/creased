import type { Crumple } from './crumple.ts';

/** Grey picture, one byte per pixel. */
export interface Gray {
	data: Uint8Array;
	width: number;
	height: number;
}

export type Point = [x: number, y: number];

/** Everything about one photo. All lengths on the paper are millimetres, angles are degrees. */
export interface Scene {
	photo: { width: number; height: number; quality: number };
	paper: {
		width: number;
		height: number;
		/** Creases across the sheet: distance from the top and the angle the paper keeps there. */
		creases: { at: number; angle: number; slant: number }[];
		/** Height in the middle of the sheet left by rolling or holding it. */
		curl: number;
		/** Squeezed in a pocket or a fist; see crumple.ts. */
		crumple: Crumple;
		/** Reflectance, 0 to 1. */
		white: number;
		/** Print of the back that shines through, 0 to 1. */
		showThrough: number;
		/** Another sheet lies below, moved by this much. */
		below: Point | null;
	};
	printer: {
		/** Distance of the dots that stand for grey; 0 prints true grey (inkjet, colour laser). */
		dotPitch: number;
		/** Radius of the smallest dot. */
		dotMin: number;
		/** How unevenly the toner covers, 0 to 1. */
		wear: number;
	};
	camera: {
		distance: number;
		/** Leaning forwards/backwards, sideways, and rotation in the picture. */
		pitch: number;
		yaw: number;
		roll: number;
		/** Share of the photo's width or height the sheet takes up. */
		fill: number;
		shift: Point;
		/** Radius in photo pixels at the top and at the bottom of the photo. */
		defocus: Point;
		/** A moving hand (or train): length in photo pixels and direction. */
		shake: { length: number; angle: number };
		noise: number;
		/** Smoothing and sharpening done by the phone, 0 to 1. */
		smoothing: number;
		sharpening: number;
	};
	light: {
		/** Direction the light comes from, and how much of it is direct. */
		angle: number;
		direct: number;
		/** Brightness of the paper in the photo, 0 to 255. */
		exposure: number;
		/** Shadows of hand, phone or person: a band across the photo with soft edges. */
		shadows: { from: number; to: number; angle: number; soft: number; dark: number }[];
	};
	table: { brightness: number; texture: number; borders: number; dark: number };
}

/** A word on the page in millimetres from the top left, as printed. */
export interface Word {
	text: string;
	/** What it means, where that is known, e.g. "lines.2.amount". */
	field?: string;
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface PlacedWord {
	text: string;
	field?: string;
	/** Corners in photo pixels, clockwise from the top left. */
	corners: [Point, Point, Point, Point];
}
