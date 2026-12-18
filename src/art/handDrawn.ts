// Hand-drawn sprite overrides.
//
// Any character listed here is loaded from a PNG in /public instead of being
// generated in code. Characters NOT listed keep their procedural placeholder.
//
// Sheet format (one row, 6 frames, transparent background):
//   frame size: 32x48 (CHAR_W x CHAR_H in config.ts)
//   order:      down0  down1  up0  up1  side0  side1   → 192x48 total
//   side frames face RIGHT (the game mirrors them for walking left)
//   feet sit ~4px above the bottom edge (leave room for the shadow)
//
// Tip: run the dev server with  ?export=sam  to download the current
// procedural sheet as a template to draw over in Aseprite.
//
// Example once the file exists:
//   export const HAND_DRAWN: Record<string, string> = { sam: 'assets/sprites/sam.png' };

export const HAND_DRAWN: Record<string, string> = {};
