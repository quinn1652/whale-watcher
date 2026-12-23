/**
 * Sound: an original, light chiptune calypso ("Kelp Forest Calypso": a plucky, steel-pan-like
 * pulse melody that rolls its long notes, an island bass and off-beat chord blips) and retro sound effects (`sfx`): coin blips for points, a power-up run for big
 * scores, a sparkle for sass stars, the shutter, a whale's blow, puking... All synthesized live
 * with Web Audio like an old console's sound chip. No audio files.
 *
 * Browsers only allow sound after the player touches or presses something, so the music starts
 * on the first input anywhere (`initMusic`). It pauses while the tab is hidden. On/off is saved.
 */

const LOOKAHEAD = 0.25; // schedule this far ahead (s)
const VOLUME = 0.22; // everything (the on/off switch)
const MUSIC_LEVEL = 0.4; // the music sits well under the effects
const STORE_KEY = 'ww-music';

// ---------- the song ----------

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n: string) => {
  const m = /^([A-G]#?)(\d)$/.exec(n)!;
  return NOTE[m[1]] + 12 * (Number(m[2]) + 1);
};
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

type Note = { step: number; len: number; midi: number };

/** 'A4:2 D5:2 -:4 …' → notes at 16th-step offsets (one bar = 16 steps). */
function melody(bars: string[]): Note[] {
  const out: Note[] = [];
  bars.forEach((bar, b) => {
    let s = b * 16;
    for (const tok of bar.trim().split(/\s+/)) {
      const [n, l] = tok.split(':');
      const len = Number(l);
      if (n !== '-') out.push({ step: s, len, midi: midi(n) });
      s += len;
    }
    if (s !== (b + 1) * 16) throw new Error(`music: bar ${b + 1} has ${s - b * 16} steps`);
  });
  return out;
}

/** Chord roots and triads (pitch classes), one per half bar. */
const CHORDS: Record<string, number[]> = {
  D: [2, 6, 9], Bm: [11, 2, 6], G: [7, 11, 2], A: [9, 1, 4], 'F#m': [6, 9, 1], E: [4, 8, 11],
  Em: [4, 7, 11], C: [0, 4, 7], Am: [9, 0, 4], B: [11, 3, 6],
};

// "Kelp Forest Calypso", the main song: an original island tune in G. Calypso melodies push
// against the beat, so most bars ride a 3+3+2 rhythm; long notes are rolled like a steel pan.
// Section A: sunny and bouncy. Section B: drifts into E minor and climbs higher.
const LEAD_A = melody([
  'D5:3 G5:3 B5:2 A5:3 G5:3 E5:2',
  'E5:3 G5:3 C6:2 B5:4 G5:4',
  'F#5:3 A5:3 D6:2 C6:2 B5:2 A5:4',
  'G5:6 B5:2 D5:8',
  'D5:3 G5:3 B5:2 D6:3 B5:3 G5:2',
  'E6:3 C6:3 G5:2 A5:2 B5:2 C6:4',
  'C6:3 B5:3 A5:2 F#5:3 E5:3 D5:2',
  'G5:3 B5:3 D6:2 G6:6 -:2',
]);
const LEAD_B = melody([
  'B5:2 -:1 B5:1 G5:2 E5:2 B5:3 A5:3 G5:2',
  'C6:2 -:1 C6:1 G5:2 E5:2 C6:3 B5:3 A5:2',
  'B5:3 D6:3 G6:2 F#6:2 E6:2 D6:4',
  'A5:6 F#5:2 D5:4 -:4',
  'E6:3 D6:3 B5:2 G5:3 B5:3 E6:2',
  'G6:3 E6:3 C6:2 E6:4 G6:4',
  'A6:3 G6:3 E6:2 F#6:3 D6:3 A5:2',
  'G6:8 D6:2 B5:2 G5:4',
]);
const CHORDS_A = ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G', 'G', 'G', 'C', 'C', 'Am', 'D', 'G', 'G'];
const CHORDS_B = ['Em', 'Em', 'C', 'C', 'G', 'G', 'D', 'D', 'Em', 'Em', 'C', 'C', 'Am', 'D', 'G', 'G'];

// The mini-game song ("Blanket Rush"): a fast island race, soca-style, in E minor. A different
// tune from the main song: hurried pan figures, a tresillo bass (3-3-2), a shaker and off-beat strums.
const LEAD_X = melody([
  'E5:2 G5:1 B5:3 G5:2 E6:3 D6:3 B5:2',
  'C6:3 B5:3 G5:2 E5:2 G5:2 C6:4',
  'D5:2 F#5:1 A5:3 F#5:2 D6:3 C6:3 A5:2',
  'B5:3 A5:3 F#5:2 D#5:4 B4:4',
  'E5:2 G5:1 B5:3 G5:2 E6:3 D6:3 B5:2',
  'E6:3 D6:3 C6:2 G5:3 E5:3 C6:2',
  'A5:3 C6:3 E6:2 D6:2 C6:2 A5:4',
  'B5:2 -:1 B5:1 D#6:2 F#6:2 B5:8',
]);
const LEAD_Y = melody([
  'G6:1 -:1 G6:1 -:1 E6:2 B5:2 G6:3 F#6:3 E6:2',
  'E6:1 -:1 E6:1 -:1 C6:2 G5:2 E6:3 D6:3 C6:2',
  'F#6:3 A6:3 F#6:2 D6:3 A5:3 D6:2',
  'D#6:3 F#6:3 B6:2 A6:2 F#6:2 D#6:4',
  'E6:3 B5:3 G5:2 B5:3 E6:3 G6:2',
  'G6:3 E6:3 C6:2 E6:3 G6:3 C7:2',
  'A6:3 E6:3 C6:2 B5:3 D#6:3 F#6:2',
  'E6:8 B5:2 G5:2 E5:4',
]);
const CHORDS_X = ['Em', 'Em', 'C', 'C', 'D', 'D', 'B', 'B', 'Em', 'Em', 'C', 'C', 'Am', 'Am', 'B', 'B'];
const CHORDS_Y = ['Em', 'Em', 'C', 'C', 'D', 'D', 'B', 'B', 'Em', 'Em', 'C', 'C', 'Am', 'B', 'Em', 'Em'];

type Section = { lead: Note[]; chords: string[] };
type Song = {
  step: number;
  sections: Section[];
  /** 'calypso': root on 1 and 3, the fifth on the "and" of 2 and on 4. 'syncopated': 3-3-2 hits. */
  bass: 'calypso' | 'syncopated';
  /** Quiet off-beat chord blips (the strum of an island band). */
  comp?: boolean;
  /** Lead volume. */
  leadVol: number;
  hats: boolean;
};
const sixteenth = (bpm: number) => 60 / bpm / 4;
export type SongName = 'trip' | 'minigame';
const SONGS: Record<SongName, Song> = {
  /** "Kelp Forest Calypso": A, A, B, A (about 58 s at 132 bpm). */
  trip: {
    step: sixteenth(132),
    sections: [{ lead: LEAD_A, chords: CHORDS_A }, { lead: LEAD_A, chords: CHORDS_A }, { lead: LEAD_B, chords: CHORDS_B }, { lead: LEAD_A, chords: CHORDS_A }],
    bass: 'calypso',
    comp: true,
    hats: false,
    leadVol: 0.32,
  },
  /** "Blanket Rush": X, Y (about 23 s at 168 bpm), for the 30 s mini-games. Same island band, in a hurry. */
  minigame: {
    step: sixteenth(168),
    sections: [{ lead: LEAD_X, chords: CHORDS_X }, { lead: LEAD_Y, chords: CHORDS_Y }],
    bass: 'syncopated',
    comp: true,
    hats: true,
    leadVol: 0.34,
  },
};
const SECTION_STEPS = 8 * 16;
let songName: SongName = 'trip';
let song = SONGS.trip;

// ---------- the sound chip ----------

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let pulse25: PeriodicWave;
let pulse50: PeriodicWave;
let pulse12: PeriodicWave;
let noise: AudioBuffer;
let timer: number | undefined;
let nextTime = 0;
let stepIndex = 0;
let pausedUntil = 0;
let notesScheduled = 0;
let enabled = readEnabled();

function readEnabled() {
  try {
    return localStorage.getItem(STORE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function pulseWave(c: AudioContext, duty: number) {
  const N = 48;
  const real = new Float32Array(N), imag = new Float32Array(N);
  for (let n = 1; n < N; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
  return c.createPeriodicWave(real, imag);
}

function tone(wave: PeriodicWave | OscillatorType, freq: number, t: number, dur: number, vol: number, vibrato = false, out: AudioNode = musicBus) {
  const c = ctx!;
  const osc = c.createOscillator();
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave);
  else osc.type = wave;
  osc.frequency.setValueAtTime(freq, t);
  const g = c.createGain();
  const end = t + dur;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.linearRampToValueAtTime(vol * 0.7, t + Math.min(0.08, dur * 0.5));
  g.gain.setValueAtTime(vol * 0.7, Math.max(t + 0.01, end - 0.03));
  g.gain.linearRampToValueAtTime(0, end);
  if (vibrato && dur > 0.3) {
    // a little delayed vibrato on long lead notes, like the old games did
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 6;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(freq * 0.012, t + 0.25);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(end);
  }
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(end + 0.01);
  if (out === musicBus) notesScheduled++;
}

/** Schedules everything that starts on one 16th step. */
function playStep(i: number, t: number) {
  const STEP = song.step;
  const songStep = i % (song.sections.length * SECTION_STEPS);
  const sec = song.sections[Math.floor(songStep / SECTION_STEPS)];
  const s = songStep % SECTION_STEPS; // step within the section
  const inBar = s % 16;

  for (const n of sec.lead) {
    if (n.step !== s) continue;
    // one ringing pluck, or for long notes a roll of 16ths that swells back after the first hit
    if (n.len < 4) pan(hz(n.midi), t, n.len * STEP, song.leadVol);
    else for (let r = 0; r < n.len; r++) pan(hz(n.midi), t + r * STEP, STEP, song.leadVol * (r === 0 ? 1 : 0.55 + 0.1 * (r % 2)));
  }

  const chord = CHORDS[sec.chords[Math.floor(s / 8)]];
  const root = 36 + chord[0]; // C2..B2
  const low = root < 40 ? root + 12 : root; // keep it E2..D#3 so small speakers can play it
  if (song.bass === 'calypso') {
    // "boom ... ba-boom": root on 1 and 3, the fifth on the "and" of 2 and on 4
    const k = inBar % 8;
    if (k === 0) tone('triangle', hz(low), t, STEP * 3, 0.55);
    else if (k === 6) tone('triangle', hz(low + 7), t, STEP * 1.8, 0.45);
    else if (k === 4 && inBar === 12) tone('triangle', hz(low + 7), t, STEP * 1.8, 0.4);
  } else {
    // a 3-3-2 groove in each half bar, the last hit up an octave
    const k = inBar % 8;
    if (k === 0 || k === 3) tone('triangle', hz(low), t, STEP * 1.6, 0.55);
    else if (k === 6) tone('triangle', hz(low + 12), t, STEP * 1.4, 0.5);
  }
  if (song.comp && inBar % 4 === 2) {
    // a short off-beat chord blip, up in the middle register
    for (const pc of chord) tone(pulse12, hz(60 + pc), t, STEP * 0.6, 0.06);
  }
  if (song.hats) tick16(t, inBar % 4 === 2 ? 0.14 : inBar % 2 ? 0.06 : 0.04); // a shaker on every 16th, leaning on the off-beats
}

/** A steel-pan-ish pluck: a bright ping that drops a hair in pitch and rings away, with a soft octave on top. */
function pan(freq: number, t: number, dur: number, vol: number) {
  const c = ctx!;
  const ring = Math.max(0.12, Math.min(dur, 0.45));
  for (const [wave, mul, v] of [[pulse25, 1, 1], ['sine', 2, 0.35]] as const) {
    const osc = c.createOscillator();
    if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave);
    else osc.type = wave;
    osc.frequency.setValueAtTime(freq * mul * 1.012, t);
    osc.frequency.exponentialRampToValueAtTime(freq * mul, t + 0.03);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vol * v * 0.35, t + ring * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0005, t + ring);
    osc.connect(g).connect(musicBus);
    osc.start(t);
    osc.stop(t + ring + 0.02);
  }
  notesScheduled++;
}

/** One shake of a shaker: a soft swish of high noise. */
function tick16(t: number, vol: number) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 7000;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  src.connect(f).connect(g).connect(musicBus);
  src.start(t, Math.random() * 0.9);
  src.stop(t + 0.07);
}

function tick() {
  if (!ctx || ctx.state !== 'running') return;
  if (ctx.currentTime < pausedUntil) {
    nextTime = pausedUntil;
    return;
  }
  // fell behind (the tab was asleep)? skip ahead instead of playing a burst of notes
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    playStep(stepIndex++, nextTime);
    nextTime += song.step;
  }
}

function start() {
  if (ctx) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? VOLUME : 0;
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = MUSIC_LEVEL;
  musicBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.connect(master);
  pulse25 = pulseWave(ctx, 0.25);
  pulse50 = pulseWave(ctx, 0.5);
  pulse12 = pulseWave(ctx, 0.125);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  nextTime = ctx.currentTime + 0.1;
  timer = window.setInterval(tick, 50);
  tick();
}

// ---------- sound effects ----------

export type Sfx = 'coin' | 'powerup' | 'star' | 'shutter' | 'yay' | 'scrub' | 'mop' | 'grab' | 'give' | 'splash' | 'wrong' | 'blip' | 'rush' | 'rushEnd' | 'patter' | 'uhoh' | 'page' | 'pageBack';
/** Set by 'give', 'yay' and 'rush': their own sound replaces the coin/power-up for those points. */
let skipCoin = false;
let sfxPlayed = 0;
const sfxLog: Sfx[] = []; // the last few, for the verify checks

/** A pitch slide (for blips, wobbles and the puke). */
function slide(wave: PeriodicWave | OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number, wobble = 0) {
  const c = ctx!;
  const osc = c.createOscillator();
  if (wave instanceof PeriodicWave) osc.setPeriodicWave(wave);
  else osc.type = wave;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  if (wobble) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = wobble;
    depth.gain.value = f0 * 0.15;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  osc.connect(g).connect(sfxBus);
  osc.start(t);
  osc.stop(t + dur + 0.01);
}

/** A burst of filtered noise (shutter clicks, the whale's "pfff"). */
function hiss(t: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1 = f0) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t);
  src.stop(t + dur + 0.01);
}

let scrubs = 0;
let lastPageChime = -1;

/** A burst of noise through a filter, with its own attack and decay (looped buffer, random start). */
function wash(t: number, attack: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, q = 0.7) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t, Math.random() * 0.9);
  src.stop(t + dur + 0.02);
}

/**
 * A whale landing in the sea. Real splashes are all noise, no tones: a deep belly-flop
 * "whump", a roaring crash, then the water raining back down as hundreds of tiny droplet
 * splats (short noise grains, thinning out), and a couple of quiet gulps as it closes over.
 */
function waterSplash(t: number) {
  const c = ctx!;
  // The body hitting the water: a low thud you feel more than hear.
  const thud = c.createOscillator();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(95, t);
  thud.frequency.exponentialRampToValueAtTime(38, t + 0.3);
  const tg = c.createGain();
  tg.gain.setValueAtTime(0.0001, t);
  tg.gain.exponentialRampToValueAtTime(0.9, t + 0.01);
  tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  thud.connect(tg).connect(sfxBus);
  thud.start(t);
  thud.stop(t + 0.4);
  wash(t, 0.008, 0.45, 1.6, 'lowpass', 700, 120); // "whump"
  // The crash: a wall of water thrown up, roaring and darkening as it settles.
  wash(t + 0.01, 0.03, 1.4, 1.0, 'lowpass', 7000, 600);
  wash(t + 0.02, 0.05, 0.9, 0.35, 'bandpass', 2500, 900, 0.8);
  // The rain of droplets falling back: dense at first, then a scattered patter.
  for (let i = 0; i < 260; i++) {
    const r = Math.random();
    const at = t + 0.08 + 1.9 * r * r; // bunched toward the start
    const len = 0.006 + Math.random() * 0.025;
    const fade = 1 - (at - t) / 2.1;
    wash(at, 0.002, len, (0.15 + Math.random() * 0.35) * fade, 'bandpass', 900 + Math.random() * 5000, 700 + Math.random() * 3000, 1.5 + Math.random() * 3);
  }
  // A couple of low gulps as the hole in the water closes.
  for (let i = 0; i < 3; i++) {
    const bt = t + 0.35 + Math.random() * 0.6;
    const f0 = 180 + Math.random() * 220;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, bt);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.5, bt + 0.05);
    const g = c.createGain();
    g.gain.setValueAtTime(0.07, bt);
    g.gain.exponentialRampToValueAtTime(0.001, bt + 0.07);
    osc.connect(g).connect(sfxBus);
    osc.start(bt);
    osc.stop(bt + 0.08);
  }
}

/** One sung syllable: a few buzzy voices through two vowel formants (F1, F2 in Hz). */
function syllable(t: number, dur: number, pitches: number[], f1: number, f2: number, glide: number, vol: number) {
  const c = ctx!;
  const out = c.createGain();
  out.gain.value = vol;
  out.connect(sfxBus);
  for (const p of pitches) {
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(p, t);
    osc.frequency.linearRampToValueAtTime(p * glide, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.04);
    g.gain.setValueAtTime(0.5, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g);
    for (const [f, q, v] of [[f1, 5, 1], [f2, 8, 0.5]]) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const vg = c.createGain();
      vg.gain.value = v;
      g.connect(bp).connect(vg).connect(out);
    }
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

/** "Uh-oh!": a short "uh" up high, then a longer "oh" falling lower. */
function uhOh(t: number) {
  syllable(t, 0.22, [210, 260, 320], 650, 1100, 1.02, 0.5);
  syllable(t + 0.3, 0.55, [160, 200, 245], 470, 820, 0.85, 0.5);
  // and a sad little "wah-wah" under it
  tone(pulse25, hz(midi('D#4')), t + 0.95, 0.25, 0.25, false, sfxBus);
  slide(pulse25, hz(midi('D4')), hz(midi('C#4')), t + 1.25, 0.6, 0.25, 5);
}

/** "Brrrm": noise chopped ~28 times a second (the bristles) through a low filter. */
function brrm(t: number, pitch: number) {
  const c = ctx!;
  const dur = 0.2;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.5;
  f.frequency.setValueAtTime(420 * pitch, t);
  f.frequency.linearRampToValueAtTime(650 * pitch, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1.6, t + 0.02);
  g.gain.setValueAtTime(1.6, t + dur - 0.04);
  g.gain.linearRampToValueAtTime(0, t + dur);
  // the buzz: a square wave opens and closes the sound
  const chop = c.createOscillator();
  chop.type = 'square';
  chop.frequency.value = 28;
  const depth = c.createGain();
  depth.gain.value = 0.5;
  const am = c.createGain();
  am.gain.value = 0.5;
  chop.connect(depth).connect(am.gain);
  // a low hum under it, like the brush knocking the bowl
  const hum = c.createOscillator();
  hum.type = 'triangle';
  hum.frequency.value = 95 * pitch;
  const hg = c.createGain();
  hg.gain.value = 0.35;
  hum.connect(hg).connect(am);
  src.connect(f).connect(am).connect(g).connect(sfxBus);
  for (const n of [src, chop, hum]) {
    n.start(t);
    n.stop(t + dur + 0.01);
  }
}

/**
 * A crowd of guests going "yaaay!": a few voices (sawtooth buzz through vowel formant filters,
 * "y" gliding to "aa" and back to "ay"), each at its own pitch and a moment apart.
 */
function crowdYay(t0: number) {
  const c = ctx!;
  const out = c.createGain();
  out.gain.value = 0.35; // low, in the background
  out.connect(sfxBus);
  const voices = [150, 190, 230, 260, 300, 340];
  voices.forEach((f) => {
    const t = t0 + Math.random() * 0.15;
    const dur = 0.85 + Math.random() * 0.35;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    const p = f * (0.95 + Math.random() * 0.1);
    osc.frequency.setValueAtTime(p * 0.9, t);
    osc.frequency.linearRampToValueAtTime(p * 1.18, t + dur * 0.3);
    osc.frequency.linearRampToValueAtTime(p * 0.92, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.08);
    g.gain.setValueAtTime(0.5, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g);
    // vowel formants: "y" (300/2200 Hz) → "aa" (750/1200) → "ay" (500/1900)
    for (const [a, b, c2, q, v] of [[300, 750, 500, 5, 1], [2200, 1200, 1900, 8, 0.6]] as const) {
      const bp = ctx!.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = q;
      bp.frequency.setValueAtTime(a, t);
      bp.frequency.linearRampToValueAtTime(b, t + 0.15);
      bp.frequency.setValueAtTime(b, t + dur * 0.6);
      bp.frequency.linearRampToValueAtTime(c2, t + dur);
      const vg = ctx!.createGain();
      vg.gain.value = v;
      g.connect(bp).connect(vg).connect(out);
    }
    osc.start(t);
    osc.stop(t + dur + 0.02);
  });
  hiss(t0, 0.9, 0.15, 'bandpass', 1500, 1100); // breath of the crowd
}

/** Plays a retro sound effect (silently does nothing before the first tap/key, or when off). */
export function sfx(name: Sfx) {
  if (!ctx || ctx.state !== 'running') return;
  sfxPlayed++;
  sfxLog.push(name);
  if (sfxLog.length > 10) sfxLog.shift();
  const t = ctx.currentTime + 0.01;
  const notes = (ms: string[], step: number, len: number, vol: number, wave: PeriodicWave = pulse50) =>
    ms.forEach((n, i) => tone(wave, hz(midi(n)), t + i * step, len, vol, false, sfxBus));
  switch (name) {
    case 'coin': // two quick rising notes
      notes(['G5', 'D6'], 0.06, 0.06, 0.35);
      tone(pulse50, hz(midi('G6')), t + 0.12, 0.22, 0.3, false, sfxBus);
      break;
    case 'powerup': // a fast climb for big scores (a whale ID, the eagle)
      notes(['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], 0.05, 0.05, 0.3, pulse25);
      tone(pulse25, hz(midi('C7')), t + 0.3, 0.35, 0.3, true, sfxBus);
      break;
    case 'star': // sparkle: high triangle twinkles
      ['E7', 'B6', 'G#7', 'E7', 'B7'].forEach((n, i) => tone('triangle', hz(midi(n)), t + i * 0.045, 0.12, 0.35, false, sfxBus));
      break;
    case 'shutter': // a DSLR: the shutter opens with a sharp click, the mirror slaps back down
      hiss(t, 0.012, 3, 'highpass', 5000);
      hiss(t, 0.035, 2.2, 'bandpass', 2600, 1800);
      slide('sine', 180, 70, t, 0.04, 0.9);
      hiss(t + 0.075, 0.015, 2.6, 'highpass', 4200);
      hiss(t + 0.075, 0.06, 2, 'bandpass', 1700, 900);
      slide('sine', 140, 55, t + 0.075, 0.05, 0.8);
      break;
    case 'yay': // the guests cheer a whale, quietly, somewhere behind Sam
      skipCoin = true;
      crowdYay(t);
      break;
    case 'scrub': // a toilet brush going "brrrm": a low, buzzing rumble of bristles
      scrubs++;
      brrm(t, scrubs % 2 ? 1 : 0.85);
      break;
    case 'mop': // a wet mop swishing on the deck
      scrubs++;
      hiss(t, 0.2, 1, 'lowpass', scrubs % 2 ? 1400 : 900, scrubs % 2 ? 600 : 1500);
      break;
    case 'grab': // a short blip up
      slide(pulse50, 520, 1040, t, 0.07, 0.25);
      break;
    case 'give': // handing one over: the same blip, then a happy second note
      skipCoin = true;
      slide(pulse50, 780, 1560, t, 0.06, 0.25);
      tone(pulse50, 2093, t + 0.07, 0.1, 0.22, false, sfxBus);
      break;
    case 'splash': // a whale crashing back in: the whump, the crash, the droplets raining down
      waterSplash(t);
      break;
    case 'page': // a page opens: a soft chime going up
    case 'pageBack': {
      // (a page closing straight into another opening: just one chime)
      if (t - lastPageChime < 0.35) break;
      lastPageChime = t;
      const up = name === 'page';
      const [a, b] = up ? ['E5', 'B5'] : ['B5', 'E5'];
      tone('triangle', hz(midi(a)), t, 0.09, 0.4, false, sfxBus);
      tone('triangle', hz(midi(b)), t + 0.08, 0.18, 0.4, false, sfxBus);
      break;
    }
    case 'uhoh': // "uh-oh": the mini-game didn't go great
      uhOh(t);
      break;
    case 'wrong': // a low buzz, two notes down
      tone(pulse50, hz(midi('A#2')), t, 0.14, 0.35, false, sfxBus);
      tone(pulse50, hz(midi('F#2')), t + 0.15, 0.25, 0.35, false, sfxBus);
      break;
    case 'rush': // sugar rush! a quick zip up and a sparkly run
      skipCoin = true;
      slide(pulse25, 220, 1760, t, 0.25, 0.3);
      notes(['C6', 'E6', 'G6', 'C7'], 0.045, 0.06, 0.22, pulse12);
      break;
    case 'rushEnd': // the sugar wears off: a slow slide down
      slide(pulse25, 900, 180, t, 0.45, 0.22);
      break;
    case 'patter': // Sam's quick little footsteps while on a sugar rush
      scrubs++;
      tone('triangle', scrubs % 2 ? 1320 : 990, t, 0.03, 0.35, false, sfxBus);
      break;
    case 'blip': // a dialog pops up
      tone('triangle', 1175, t, 0.04, 0.3, false, sfxBus);
      break;
  }
}

/** Coin blips when points go up, the sparkle for a new sass star, a power-up for big scores. */
let lastScore = 0, lastStars = 0;
export function watchScore(score: number, stars: number) {
  const dScore = score - lastScore, dStars = stars - lastStars;
  lastScore = score;
  lastStars = stars;
  if (skipCoin && dScore > 0 && dStars <= 0) {
    skipCoin = false;
    return;
  }
  skipCoin = false;
  if (dStars > 0) sfx('star');
  else if (dScore >= 50) sfx('powerup');
  else if (dScore > 0) sfx('coin');
}

// ---------- public ----------

/** A beat of silence (ms) for a sound effect to land, e.g. the mini-game results. The song then starts from the top. */
export function pauseMusic(ms: number) {
  quiet(0.15, ms / 1000);
}

/**
 * Fades the music out over `fade` s, keeps quiet until `until` s from now, then fades the song
 * back in from the top. Used between songs and for the verdict pauses.
 */
function quiet(fade: number, until: number, fromTop = true) {
  if (!ctx) return;
  const now = ctx.currentTime;
  pausedUntil = Math.max(pausedUntil, now + until);
  if (fromTop) stepIndex = 0;
  const g = musicBus.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(0, now + fade);
  g.setValueAtTime(0, pausedUntil);
  g.linearRampToValueAtTime(MUSIC_LEVEL, pausedUntil + 0.35);
}

/** Switches the soundtrack (the mini-games have their own faster song). Starts it from the top. */
export function setSong(name: SongName) {
  if (name === songName) return;
  songName = name;
  song = SONGS[name];
  // A gentle change: the old song fades out, a short breath of quiet, then the new one fades in.
  quiet(0.6, 1.0);
}

export function currentSong() {
  return songName;
}

/**
 * Page changes (chart, pause menu, manual): the same song dips for a moment under a chime, then
 * picks up where it left off. A chime up on open; with `close`, a chime down when the page closes.
 */
export function pageMusic(scene: { events: { once(e: string, f: () => void): unknown } }, close = true) {
  quiet(0.12, 0.45, false);
  sfx('page');
  if (close) {
    scene.events.once('shutdown', () => {
      quiet(0.12, 0.45, false);
      sfx('pageBack');
    });
  }
}

/** How long the cheer and the "uh-oh" last (s): the music comes back right as they end. */
export const YAY_S = 1.2;
export const UHOH_S = 1.9;

/** The trip starts: a beat of quiet while the guests cheer "yaaay", then the song. */
export function tripStartSound() {
  quiet(0.2, YAY_S);
  sfx('yay');
}

/** Back in port: the music fades for the verdict (a cheer or an "uh-oh"), then comes back. */
export function tripEndSound(good: boolean) {
  quiet(0.3, good ? YAY_S : UHOH_S);
  sfx(good ? 'yay' : 'uhoh');
}

/** Call once at startup: the music begins on the first tap, click or key press. */
export function initMusic() {
  const unlock = () => {
    start();
    if (ctx && ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  // [N] turns the music on or off anywhere in the game.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyN' && !e.repeat) toggleMusic();
  });
}

export function musicOn() {
  return enabled;
}

/** Turns the music on or off (saved), and returns the new state. */
export function toggleMusic() {
  enabled = !enabled;
  try {
    localStorage.setItem(STORE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* private mode: just don't remember it */
  }
  if (ctx) master.gain.setTargetAtTime(enabled ? VOLUME : 0, ctx.currentTime, 0.05);
  listeners.forEach((f) => f(enabled));
  return enabled;
}

const listeners = new Set<(on: boolean) => void>();
/** Get told when the music is turned on or off (returns an unsubscribe function). */
export function onMusicToggle(f: (on: boolean) => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** For the verify checks. */
export function musicDebug() {
  return { started: !!ctx, state: ctx?.state ?? 'none', enabled, notesScheduled, sfxPlayed, paused: !!ctx && ctx.currentTime < pausedUntil, sfxLog: [...sfxLog], song: songName, step: stepIndex, timer: timer !== undefined };
}
