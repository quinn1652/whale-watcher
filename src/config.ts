import { touch } from './ui/touch';
// Global constants shared across scenes.

/**
 * Design size: HUD, menus and overlays are laid out on this box, which is
 * zoomed to fit the window (see ui/fit.ts). The canvas itself matches the window.
 */
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

/** Pixel density of the world art. At 2, tiles are 32px and characters 32x48. */
export const ART_SCALE = 2;
export const TILE = 16 * ART_SCALE;
/**
 * Roughly how many world pixels tall the boat view should be. The actual camera
 * zoom is the nearest WHOLE number for the window size — fractional zoom makes
 * pixel art shimmer while scrolling.
 */
export const WORLD_VIEW_HEIGHT = 300;
/** Character sprite frame size. */
export const CHAR_W = 16 * ART_SCALE;
export const CHAR_H = 24 * ART_SCALE;

/** Salish Sea palette (SNES-ish: saturated but soft). */
export const PALETTE = {
  skyTop: 0xbfd9e6,
  skyBottom: 0xe8f1f2,
  sea: 0x2f6f8f,
  seaDark: 0x1d4f6a,
  seaLight: 0x5a9bb8,
  foam: 0xf4f8f8,
  island: 0x3f6b4a,
  islandDark: 0x2c4d36,
  orcaBlack: 0x14161a,
  saddleGray: 0xb9c0c4,
  humpbackGray: 0x3a4148,
  samHair: 0xd2552b,
  samSkin: 0xf6d2b8,
  freckle: 0xc0703f,
  jacket: 0x2a6db0,
  uiPanel: 0x0b2233,
  uiAccent: 0xf2b134,
  puke: 0x9bbf4a,
  grime: 0x7a6a52,
  white: 0xffffff,
} as const;

export const FONT = {
  // Bundled locally via @fontsource (OFL license) — no network needed.
  pixel: '"Press Start 2P", monospace',
};

/**
 * Font size for screen text (menus, HUD, dialog). The 960×540 design box shrinks to fit a phone
 * (to about 0.7x), so on touch devices text is drawn 30% bigger, and never under 12 px, to stay
 * readable. Desktop sizes are unchanged. Layouts that can wrap must stack by measured height.
 */
export function textPx(size: number) {
  return `${touch.enabled ? Math.max(12, Math.round(size * 1.3)) : size}px`;
}

export const TEXT = {
  title: { fontFamily: FONT.pixel, fontSize: textPx(36), color: '#ffffff', stroke: '#0b2233', strokeThickness: 8 },
  h2: { fontFamily: FONT.pixel, fontSize: textPx(18), color: '#ffffff', stroke: '#0b2233', strokeThickness: 4 },
  body: { fontFamily: FONT.pixel, fontSize: textPx(13), color: '#ffffff', lineSpacing: 8 },
  dark: { fontFamily: FONT.pixel, fontSize: textPx(13), color: '#0b2233', lineSpacing: 6 },
  small: { fontFamily: FONT.pixel, fontSize: textPx(10), color: '#ffffff' },
};

export const SCENES = {
  Boot: 'Boot',
  Title: 'Title',
  Boat: 'Boat',
  UI: 'UI',
  Chart: 'Chart',
  Photo: 'Photo',
  Identify: 'Identify',
  Summary: 'Summary',
  Gift: 'Gift',
  Menu: 'Menu',
  Help: 'Help',
  Touch: 'Touch',
} as const;
