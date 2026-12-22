// Trip-wide state shared between scenes. A plain module singleton keeps things
// simple; add localStorage persistence later for saves / a career mode.

import type { WhaleProfile } from '../data/whales';
import { DEFAULT_ROUTE } from '../data/geo';

export interface Photo {
  whale: WhaleProfile;
  /** 0..1 — how well the identifying features were captured */
  quality: number;
  identifiedAs?: string;
  correct?: boolean;
  /** Orcas: whether the family (matriline) was matched first. */
  familyCorrect?: boolean;
  /** Orcas: how many guesses the family took (at most 2). */
  familyTries?: number;
}

class GameStateImpl {
  locationKey = 'anacortes';
  route = [...DEFAULT_ROUTE];
  /** In-game minutes elapsed. */
  minutes = 0;
  tripLengthMinutes = 240;
  photos: Photo[] = [];
  /** 0..100 */
  passengerHappiness = 70;
  /** 0..100 */
  captainMorale = 70;
  score = 0;
  /** Sass stars: one per sassy answer to a guest, and for punning back at the captain. */
  stars = 0;
  /** Trip minute of the last pun-back star (punning back only earns one every so often). */
  punStarAt = -Infinity;
  log: string[] = [];

  reset() {
    this.locationKey = 'anacortes';
    this.route = [...DEFAULT_ROUTE];
    this.minutes = 0;
    this.photos = [];
    this.passengerHappiness = 70;
    this.captainMorale = 70;
    this.score = 0;
    this.stars = 0;
    this.punStarAt = -Infinity;
    this.log = [];
  }

  addHappiness(n: number) {
    this.passengerHappiness = clamp(this.passengerHappiness + n, 0, 100);
  }

  addMorale(n: number) {
    this.captainMorale = clamp(this.captainMorale + n, 0, 100);
  }

  get timeLeft() {
    return Math.max(0, this.tripLengthMinutes - this.minutes);
  }

  get tripFraction() {
    return Math.min(1, this.minutes / this.tripLengthMinutes);
  }
}

export function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export const GameState = new GameStateImpl();
