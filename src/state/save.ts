// What's saved on this device between visits (localStorage): how many trips are done, and
// whether the gift was unlocked. Nothing secret. Storage can be unavailable (private browsing,
// blocked cookies), so every access is guarded and falls back to "nothing saved".

const TRIPS = 'ww-trips-done';
const GIFT = 'ww-gift-unlocked';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // not saved; the game still plays
  }
}

/** Trips finished on this device. */
export function tripsDone(): number {
  const n = Number(read(TRIPS));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function setTripsDone(n: number) {
  write(TRIPS, String(Math.max(0, Math.floor(n))));
}

/** Count a finished trip; returns the new total (so 5 = this was the 5th trip). */
export function finishTrip(): number {
  const n = tripsDone() + 1;
  setTripsDone(n);
  return n;
}

export function giftUnlocked(): boolean {
  return read(GIFT) === '1';
}

export function setGiftUnlocked(on = true) {
  write(GIFT, on ? '1' : null);
}

export function resetSave() {
  write(TRIPS, null);
  write(GIFT, null);
}
