import type { IdView, WhaleClass } from './whales';

/** The camera's frame (design px): what a photo shows. */
export const PHOTO_W = 220;
export const PHOTO_H = 160;
/** How wide the Identify scene shows a photo (design px); photos are saved at that sharpness. */
export const BIG_PHOTO_W = 400;

/** A whale in a photo: how good an ID shot it is, and where it is in the frame (0..1). */
export interface PhotoWhale {
  id: string;
  q: number;
  view: IdView;
  cls: WhaleClass;
  x: number;
  y: number;
}

/** One photo as taken: the frame itself (a texture key) and what was in it. */
export interface TakenPhoto {
  key: string;
  whales: PhotoWhale[];
  /** Worth a spot in the trip report: what's in it, and how good a keepsake it is. */
  highlight?: { caption: string; score: number };
}

/**
 * What the group was seen doing, for the ecotype call: a Bigg's hunt (the prey's name),
 * Residents chasing salmon, or nothing in particular.
 */
export type HuntClue = { kind: 'mammal'; prey: string } | { kind: 'salmon' } | null;
