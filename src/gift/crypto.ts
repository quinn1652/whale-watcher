// Sealing and opening the gift. The repo and the site are public, so the gift link is only ever
// committed encrypted. The key comes from the answer to a question (PBKDF2 → AES-GCM), so
// nothing in the code can open it without the answer.
//
// Shared by the game and `npm run gift:seal` (Node runs this file directly), so keep it to
// plain, type-strippable TypeScript and WebCrypto only.

export interface SealedEntry {
  salt: string;
  iv: string;
  data: string;
}

export interface SealedGift {
  question: string;
  iterations: number;
  entries: SealedEntry[];
}

/** PBKDF2 rounds: about a second on a phone, and it makes offline guessing slow. */
export const ITERATIONS = 600_000;

/** "  Mr. Pickles!" → "mr pickles": case, accents, punctuation and spacing don't matter. */
export function normalizeAnswer(answer: string): string {
  return answer
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFor(answer: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeAnswer(answer)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Encrypt `secret` once per accepted answer. */
export async function sealGift(question: string, answers: string[], secret: string, iterations = ITERATIONS): Promise<SealedGift> {
  const entries: SealedEntry[] = [];
  for (const answer of answers) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFor(answer, salt, iterations);
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, new TextEncoder().encode(secret)));
    entries.push({ salt: toB64(salt), iv: toB64(iv), data: toB64(data) });
  }
  return { question, iterations, entries };
}

/** The secret, or null if the answer doesn't open any entry. */
export async function openGift(gift: SealedGift, answer: string): Promise<string | null> {
  for (const e of gift.entries) {
    try {
      const key = await keyFor(answer, fromB64(e.salt), gift.iterations);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(e.iv) as BufferSource }, key, fromB64(e.data) as BufferSource);
      return new TextDecoder().decode(plain);
    } catch {
      // wrong answer for this entry (AES-GCM fails its integrity check); try the next
    }
  }
  return null;
}
