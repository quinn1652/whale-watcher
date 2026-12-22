/**
 * Touchscreen controls, shared between TouchScene (which draws the joystick and the action
 * button and writes this state) and the scenes that read it (BoatScene, PhotoScene).
 *
 * Desktop never sees any of this: the controls only appear on phones and tablets, or after the
 * first real touch on a touchscreen laptop.
 */

/** What the action button does right now. Set every frame by the scene in charge. */
export type TouchMode = 'none' | 'walk' | 'binoculars' | 'photo';

export const touch = {
  /** Show the touch controls (and touch wording in hints). */
  enabled: detectTouchDevice(),
  /** Joystick direction, each axis -1..1 (0,0 when released). */
  x: 0,
  y: 0,
  /** The action button is down. */
  held: false,
  /** The action button was tapped (the reader clears it, like a key press). */
  pressed: false,
  mode: 'none' as TouchMode,
  /** Text on the action button in `walk` mode (the current interaction), or null for none. */
  label: null as string | null,
};

function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const noHover = window.matchMedia?.('(hover: none)').matches;
  return !!coarse || (navigator.maxTouchPoints > 0 && !!noHover);
}

// A touchscreen laptop reports a fine pointer: turn the controls on at its first touch.
if (typeof window !== 'undefined' && !touch.enabled) {
  window.addEventListener('touchstart', () => (touch.enabled = true), { once: true, passive: true });
}

/** Pick the keyboard wording or the touch wording for an on-screen hint. */
export function hint(desktop: string, mobile: string) {
  return touch.enabled ? mobile : desktop;
}

/** iPhone notch / home-bar insets in CSS px (from the page's `env(safe-area-inset-*)`). */
export function safeInsets() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const px = (v: string) => parseFloat(v) || 0;
  const out = { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
  probe.remove();
  return out;
}

// ---------------------------------------------------------------------------
// Fullscreen (Android and other browsers with the Fullscreen API; an iPhone has none, so there
// the game goes fullscreen from "Add to Home Screen" instead).
// ---------------------------------------------------------------------------

/** The browser can put the page fullscreen (and it isn't already). */
export function canGoFullscreen() {
  return !!document.documentElement.requestFullscreen && document.fullscreenEnabled && !document.fullscreenElement;
}

/**
 * An iPhone browser: there is no Fullscreen API, so the only way to play fullscreen is to add the
 * game to the Home Screen (which opens it fullscreen, see index.html). False once it's running
 * from the Home Screen, or wherever the fullscreen button works.
 */
export function needsHomeScreen() {
  const homeScreen =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  return touch.enabled && !homeScreen && !document.documentElement.requestFullscreen;
}

/**
 * Fullscreen, locked to landscape. Browsers only allow this from a tap (a user gesture), so call
 * it from a touch or pointer-up handler. Quietly does nothing where it isn't supported.
 */
export function goFullscreen() {
  if (!canGoFullscreen()) return;
  document.documentElement
    .requestFullscreen({ navigationUI: 'hide' })
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
    .catch(() => {});
}

// On a phone, the first tap anywhere (usually "TAP TO BOARD") goes fullscreen.
if (typeof window !== 'undefined') {
  const first = () => {
    if (!touch.enabled) return;
    window.removeEventListener('touchend', first);
    goFullscreen();
  };
  window.addEventListener('touchend', first);
}
