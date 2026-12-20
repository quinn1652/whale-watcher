// Real left-side eye patches of the Southern Residents, one entry per whale.
//
// Transcribed by eye, as numbers only, from the Orca Conservancy "SRKW Eye Patch Guide"
// (2026, left-side photos): the guide's photos and drawings are copyrighted and never copied
// into this repo. The game draws its own pixel art from these numbers. Like the catalog, every
// entry is unverified until someone checks it against a current guide. J65 and L130 aren't in
// the guide yet, so theirs are generated.
//
// Each value is 0..1:
//   size   overall size (J49's is tiny, J63's huge)
//   len    long and slim (1) vs short and tall (0)
//   tilt   0.5 = level; above 0.5 the back end sits higher (real patches stay within ~±10°)
//   taper  how pointed the back end is
//   dome   domed top over a flatter bottom ("loaf" shape)
// Extras: front = pointed front end, notch = a dip in the top edge (where, front..back),
// frontNotch = a step cut out of the lower front end, spots = dark spots inside the patch.

import type { EyePatch } from './whales';

const e = (size: number, len: number, tilt = 0.5, taper = 0.3, dome = 0.3, extra: Partial<EyePatch> = {}): EyePatch => ({
  size, len, tilt, taper, dome, front: 0.1, notch: 0, frontNotch: false, spots: 0, ...extra,
});

export const EYE_PATCHES: Record<string, EyePatch> = {
  // J pod
  J16: e(0.6, 0.5, 0.5, 0.3, 0.3),
  J19: e(0.6, 0.7, 0.5, 0.5, 0.2, { front: 0.3 }),
  J22: e(0.7, 0.3, 0.5, 0.2, 0.5, { spots: 3 }),
  J26: e(0.55, 0.55, 0.45, 0.25, 0.3),
  J27: e(0.7, 0.4, 0.55, 0.4, 0.5),
  J31: e(0.9, 0.45, 0.5, 0.3, 0.8),
  J35: e(0.55, 0.65, 0.45, 0.6, 0.3),
  J36: e(0.2, 0.35, 0.5, 0.3),
  J37: e(0.75, 0.75, 0.5, 0.5, 0.5, { front: 0.3 }),
  J38: e(0.25, 0.45),
  J39: e(0.35, 0.15, 0.5, 0.1, 0.3),
  J40: e(0.85, 0.7, 0.5, 0.35, 0.6),
  J41: e(0.5, 0.7, 0.5, 0.6, 0.3, { front: 0.6 }),
  J42: e(0.35, 0.5, 0.5, 0.3),
  J44: e(0.55, 0.8, 0.5, 0.2, 0.1),
  J45: e(0.5, 0.75, 0.55, 0.3),
  J46: e(0.55, 0.6, 0.5, 0.55, 0.4),
  J47: e(0.6, 0.4, 0.45, 0.2, 0.4),
  J49: e(0.1, 0.35),
  J51: e(0.5, 0.6, 0.5, 0.5),
  J53: e(0.55, 0.5, 0.5, 0.3, 0.5),
  J56: e(0.7, 0.5, 0.5, 0.3, 0.7),
  J57: e(0.6, 0.6, 0.55, 0.35, 0.4),
  J58: e(0.3, 0.45, 0.5, 0.3),
  J59: e(0.25, 0.45),
  J62: e(0.45, 0.45, 0.55),
  J63: e(1.0, 0.6),
  // K pod
  K12: e(0.6, 0.75, 0.5, 0.5, 0.4, { frontNotch: true }),
  K14: e(0.3, 0.4),
  K16: e(0.6, 0.75, 0.55, 0.6, 0.3, { front: 0.5 }),
  K20: e(0.45, 0.5, 0.45),
  K22: e(0.6, 0.65, 0.55, 0.5, 0.3),
  K27: e(0.35, 0.4, 0.5, 0.3),
  K33: e(0.55, 0.7, 0.5, 0.5, 0.2),
  K35: e(0.55, 0.75, 0.5, 0.7, 0.4, { front: 0.4 }),
  K36: e(0.5, 0.6, 0.5, 0.5),
  K37: e(0.65, 0.7, 0.55, 0.6, 0.2, { front: 0.4 }),
  K38: e(0.3, 0.45),
  K42: e(0.6, 0.55, 0.45, 0.3, 0.6),
  K43: e(0.7, 0.75, 0.5, 0.5, 0.3, { frontNotch: true }),
  K45: e(0.45, 0.5, 0.45, 0.3),
  K47: e(0.5, 0.5, 0.5, 0.3, 0.3, { frontNotch: true }),
  // L pod
  L22: e(0.45, 0.8, 0.5, 0.3, 0.2),
  L25: e(0.55, 0.5, 0.5, 0.3),
  L54: e(0.5, 0.7, 0.5, 0.2, 0.5),
  L55: e(0.6, 0.55, 0.5, 0.3, 0.5),
  L72: e(0.45, 0.6, 0.55, 0.3, 0.3, { front: 0.4 }),
  L77: e(0.5, 0.4, 0.5, 0.3, 0.3, { notch: 0.5 }),
  L82: e(0.5, 0.55, 0.5, 0.3, 0.3, { notch: 0.4 }),
  L83: e(0.9, 0.65, 0.5, 0.3, 0.4),
  L86: e(0.8, 0.65, 0.45, 0.5),
  L87: e(0.7, 0.85, 0.5, 0.8, 0.3, { frontNotch: true }),
  L88: e(0.4, 0.55),
  L90: e(0.55, 0.5, 0.4, 0.3, 0.4),
  L91: e(0.65, 0.65, 0.5, 0.35),
  L94: e(0.65, 0.65, 0.55, 0.4),
  L103: e(0.5, 0.55),
  L105: e(0.5, 0.6, 0.55),
  L106: e(0.55, 0.6, 0.5, 0.5),
  L108: e(0.6, 0.75, 0.5, 0.7, 0.3, { frontNotch: true }),
  L109: e(0.5, 0.55, 0.5, 0.3, 0.3),
  L110: e(0.55, 0.55, 0.5, 0.1, 0.3, { frontNotch: true }),
  L113: e(0.35, 0.55, 0.4),
  L115: e(0.5, 0.55, 0.5, 0.4),
  L116: e(0.75, 0.65, 0.5, 0.5, 0.5),
  L117: e(0.6, 0.9, 0.5, 0.3, 0.1),
  L118: e(0.35, 0.5),
  L119: e(0.5, 0.8, 0.5, 0.2, 0.1),
  L121: e(0.55, 0.7, 0.5, 0.6, 0.3, { frontNotch: true }),
  L122: e(0.6, 0.8, 0.5, 0.3, 0.3, { frontNotch: true }),
  L123: e(0.6, 0.8, 0.5, 0.7),
  L124: e(0.65, 0.5, 0.5, 0.3, 0.5),
  L125: e(0.85, 0.55),
  L126: e(0.4, 0.5),
  L127: e(0.4, 0.45),
};
