/**
 * Sound: an original, light chiptune loop ("Salish Sea Sprint": just a 25% pulse melody over a
 * triangle bass) and retro sound effects (`sfx`): coin blips for points, a power-up run for big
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
  Fmaj7: [5, 9, 0, 4], Em7: [4, 7, 11, 2], Dm7: [2, 5, 9, 0], Cmaj7: [0, 4, 7, 11], Am7: [9, 0, 4, 7], G6: [7, 11, 2, 4],
};

// Section A: bright and bouncy. Section B: climbs higher, the "epic" part.
const LEAD_A = melody([
  'A4:2 D5:2 F#5:2 A5:4 F#5:2 A5:2 B5:2',
  'A5:6 F#5:2 D5:4 B4:4',
  'B4:2 D5:2 G5:2 B5:4 A5:2 G5:2 F#5:2',
  'E5:6 C#5:2 A4:4 -:4',
  'A4:2 D5:2 F#5:2 A5:4 F#5:2 A5:2 D6:2',
  'C#6:4 B5:4 A5:2 F#5:2 D5:4',
  'G5:4 B5:4 A5:4 C#6:4',
  'D6:8 -:2 A5:2 D6:4',
]);
const LEAD_B = melody([
  'B5:4 A5:2 G5:2 D5:4 G5:4',
  'C#6:4 B5:2 A5:2 E5:4 A5:4',
  'A5:2 C#6:2 F#6:4 E6:2 C#6:2 A5:4',
  'B5:6 A5:2 F#5:4 D5:4',
  'G5:2 B5:2 D6:4 B5:2 D6:2 G6:4',
  'F#6:2 E6:2 C#6:4 A5:2 C#6:2 E6:4',
  'F#6:4 E6:4 D6:4 A5:4',
  'E6:6 C#6:2 A5:4 -:4',
]);
const CHORDS_A = ['D', 'D', 'Bm', 'Bm', 'G', 'G', 'A', 'A', 'D', 'D', 'Bm', 'Bm', 'G', 'A', 'D', 'D'];
const CHORDS_B = ['G', 'G', 'A', 'A', 'F#m', 'F#m', 'Bm', 'Bm', 'G', 'G', 'A', 'A', 'D', 'D', 'A', 'A'];

// The mini-game song ("Blanket Rush"): a different tune for a race against the clock. E minor,
// short staccato notes on a thin 12.5% pulse, a syncopated bass and a ticking hi-hat.
const LEAD_X = melody([
  'E5:1 -:1 E5:1 -:1 G5:2 E5:2 B5:2 A5:2 G5:2 F#5:2',
  'E5:1 -:1 E5:1 -:1 G5:2 E5:2 C6:4 B5:4',
  'D5:1 -:1 D5:1 -:1 F#5:2 D5:2 A5:2 G5:2 F#5:2 E5:2',
  'D#5:2 F#5:2 B5:4 A5:2 G5:2 F#5:4',
  'E5:1 -:1 E5:1 -:1 G5:2 E5:2 B5:2 A5:2 G5:2 F#5:2',
  'E5:1 -:1 E5:1 -:1 G5:2 C6:2 E6:4 D6:2 C6:2',
  'C6:2 B5:2 A5:2 E5:2 A5:2 B5:2 C6:4',
  'B5:2 A5:2 G5:2 F#5:2 D#5:4 B4:4',
]);
const LEAD_Y = melody([
  'B5:1 -:1 B5:1 -:1 B5:2 E6:2 D6:2 B5:2 G5:4',
  'C6:1 -:1 C6:1 -:1 C6:2 E6:2 G6:4 E6:4',
  'D6:1 -:1 D6:1 -:1 D6:2 F#6:2 A6:4 F#6:4',
  'F#6:2 D#6:2 B5:2 D#6:2 F#6:4 -:4',
  'E6:2 G6:2 B6:2 G6:2 E6:2 B5:2 G5:2 B5:2',
  'C6:2 E6:2 G6:2 E6:2 C6:2 G5:2 E5:2 G5:2',
  'A5:2 C6:2 E6:2 A6:2 B6:2 A6:2 G6:2 F#6:2',
  'E6:4 B5:2 G5:2 E5:4 -:4',
]);
const CHORDS_X = ['Em', 'Em', 'C', 'C', 'D', 'D', 'B', 'B', 'Em', 'Em', 'C', 'C', 'Am', 'Am', 'B', 'B'];
const CHORDS_Y = ['Em', 'Em', 'C', 'C', 'D', 'D', 'B', 'B', 'Em', 'Em', 'C', 'C', 'Am', 'B', 'Em', 'Em'];

// The menu song ("Low Tide"): slow and dreamy for the title, the manual, the chart, the pause
// menu and the trip report. A soft triangle melody with room to breathe, a quiet rippling
// arpeggio, and a long held bass, over 7th chords that drift down (Fmaj7, Em7, Dm7, Cmaj7).
const LEAD_P = melody([
  'A5:6 G5:2 E5:8',
  '-:4 G5:2 B5:2 D6:8',
  'C6:6 A5:2 F5:8',
  'E5:4 G5:4 B5:8',
  'A5:6 C6:2 E6:8',
  'D6:4 B5:4 G5:8',
  'F5:4 A5:4 C6:4 D6:4',
  'B5:12 -:4',
]);
const LEAD_Q = melody([
  'C6:8 B5:4 A5:4',
  'G5:12 -:4',
  'A5:4 C6:4 E6:4 C6:4',
  'G5:12 -:4',
  'E6:6 D6:2 C6:8',
  'B5:6 A5:2 G5:8',
  'A5:4 F5:4 D5:4 F5:4',
  'E5:4 G5:4 D5:8',
]);
const bars = (...c: string[]) => c.flatMap((x) => [x, x]);
const CHORDS_P = bars('Fmaj7', 'Em7', 'Dm7', 'Cmaj7', 'Fmaj7', 'Em7', 'Dm7', 'G6');
const CHORDS_Q = bars('Am7', 'Em7', 'Fmaj7', 'Cmaj7', 'Am7', 'Em7', 'Dm7', 'G6');

type Section = { lead: Note[]; chords: string[] };
type Song = {
  step: number;
  sections: Section[];
  /** 'smooth': held 25% pulse notes with vibrato. 'staccato': short 12.5% pulse notes. 'soft': a mellow triangle. */
  lead: 'smooth' | 'staccato' | 'soft';
  /** 'octaves': bouncing 8ths. 'syncopated': hits on 1, the "and" of 1, and 2… (3-3-2). */
  bass: 'octaves' | 'syncopated' | 'pad';
  /** A quiet 8th-note arpeggio through the chord. */
  arp?: boolean;
  /** Lead volume. */
  leadVol: number;
  hats: boolean;
};
const sixteenth = (bpm: number) => 60 / bpm / 4;
export type SongName = 'trip' | 'minigame' | 'chill';
const SONGS: Record<SongName, Song> = {
  /** "Salish Sea Sprint": A, A, B, B (about 53 s). */
  trip: {
    step: sixteenth(144),
    sections: [{ lead: LEAD_A, chords: CHORDS_A }, { lead: LEAD_A, chords: CHORDS_A }, { lead: LEAD_B, chords: CHORDS_B }, { lead: LEAD_B, chords: CHORDS_B }],
    lead: 'smooth',
    bass: 'octaves',
    hats: false,
    leadVol: 0.3,
  },
  /** "Low Tide": P, Q (48 s at 80 bpm). */
  chill: {
    step: sixteenth(80),
    sections: [{ lead: LEAD_P, chords: CHORDS_P }, { lead: LEAD_Q, chords: CHORDS_Q }],
    lead: 'soft',
    bass: 'pad',
    arp: true,
    hats: false,
    leadVol: 0.45,
  },
  /** "Blanket Rush": X, Y (about 23 s at 168 bpm), for the 30 s mini-games. */
  minigame: {
    step: sixteenth(168),
    sections: [{ lead: LEAD_X, chords: CHORDS_X }, { lead: LEAD_Y, chords: CHORDS_Y }],
    lead: 'staccato',
    bass: 'syncopated',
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
    if (song.lead === 'smooth') tone(pulse25, hz(n.midi), t, n.len * STEP * 0.95, song.leadVol, true);
    else if (song.lead === 'soft') tone('triangle', hz(n.midi), t, n.len * STEP, song.leadVol, true);
    else tone(pulse12, hz(n.midi), t, Math.min(n.len, 2) * STEP * 0.5, song.leadVol);
  }

  const chord = CHORDS[sec.chords[Math.floor(s / 8)]];
  const root = 36 + chord[0]; // C2..B2
  const low = root < 40 ? root + 12 : root; // keep it E2..D#3 so small speakers can play it
  if (song.bass === 'octaves') {
    // root, bouncing octaves in 8ths
    if (inBar % 2 === 0) tone('triangle', hz(inBar % 4 === 0 ? low : low + 12), t, STEP * 1.8, 0.5);
  } else if (song.bass === 'pad') {
    // one long, soft root note per bar
    if (inBar === 0) tone('triangle', hz(low), t, STEP * 15.5, 0.38);
  } else {
    // a 3-3-2 groove in each half bar, the last hit up an octave
    const k = inBar % 8;
    if (k === 0 || k === 3) tone('triangle', hz(low), t, STEP * 1.6, 0.55);
    else if (k === 6) tone('triangle', hz(low + 12), t, STEP * 1.4, 0.5);
  }
  if (song.arp && inBar % 2 === 0) {
    // up and back down the chord in 8ths, an octave above middle C, very quiet
    const order = [0, 1, 2, 3, 2, 1, 2, 3];
    const pc = chord[order[(inBar / 2) % 8] % chord.length];
    tone(pulse12, hz(60 + pc), t, STEP * 1.7, 0.07);
  }
  if (song.hats && inBar % 2 === 1) tick16(t, inBar % 4 === 3 ? 0.16 : 0.08);
}

/** A tiny closed hi-hat. */
function tick16(t: number, vol: number) {
  const c = ctx!;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 8000;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  src.connect(f).connect(g).connect(musicBus);
  src.start(t);
  src.stop(t + 0.04);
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

export type Sfx = 'coin' | 'powerup' | 'star' | 'shutter' | 'yay' | 'scrub' | 'mop' | 'grab' | 'give' | 'splash' | 'wrong' | 'blip' | 'rush' | 'rushEnd' | 'patter' | 'uhoh';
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

/** Water: a slap on the surface, the wash falling back, and bubbly "bloops" and drips after it. */
function waterSplash(t: number) {
  hiss(t, 0.12, 2.2, 'bandpass', 1100, 700); // the slap
  hiss(t + 0.02, 1.1, 1.3, 'lowpass', 4000, 500); // the wash
  hiss(t + 0.1, 0.8, 0.5, 'highpass', 5000, 2500); // spray hissing down
  const c = ctx!;
  for (let i = 0; i < 16; i++) {
    // a bubble or a drip: a tiny sine that slides up fast
    const bt = t + 0.08 + Math.random() * 0.9;
    const f0 = 500 + Math.random() * 1100;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, bt);
    osc.frequency.exponentialRampToValueAtTime(f0 * (1.6 + Math.random() * 0.6), bt + 0.035);
    const g = c.createGain();
    const v = 0.15 + Math.random() * 0.25;
    g.gain.setValueAtTime(v, bt);
    g.gain.exponentialRampToValueAtTime(0.001, bt + 0.05);
    osc.connect(g).connect(sfxBus);
    osc.start(bt);
    osc.stop(bt + 0.06);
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
    case 'splash': // a whale crashing back in: the slap, the wash of water, then bubbles and drips
      waterSplash(t);
      break;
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
function quiet(fade: number, until: number) {
  if (!ctx) return;
  const now = ctx.currentTime;
  pausedUntil = Math.max(pausedUntil, now + until);
  stepIndex = 0;
  const g = musicBus.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(0, now + fade);
  g.setValueAtTime(0, pausedUntil);
  g.linearRampToValueAtTime(MUSIC_LEVEL, pausedUntil + 0.5);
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
 * Menus (title, manual, chart, pause menu, trip report) play the chill song while open, then
 * hand back whatever was playing before (so closing the chart brings the trip song back).
 */
export function menuMusic(scene: { events: { once(e: string, f: () => void): unknown } }) {
  const before = songName;
  setSong('chill');
  scene.events.once('shutdown', () => setSong(before));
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
