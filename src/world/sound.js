// Sample-based Clay World audio + joyful warm wooden-marimba preschool melody (Web Audio API).
// 100% kid-friendly (ages 0-4): crisp short clay SFX + sunny C-major marimba/kalimba lullaby.
// Safe on SSR; unlocks audio context on first user pointer/key gesture.

const CUES = {
  squish: { files: ["squish-1", "squish-2"], rate: 1.05, gain: 0.58, jitter: 0.05 },
  splat: { files: ["splat-1"], rate: 1.0, gain: 0.48, jitter: 0.05 },
  boing: { files: ["boing-1", "boing-2"], rate: 1.02, gain: 0.44, jitter: 0.05 },
  pop: { files: ["pop-1", "pop-2", "pop-3", "pop-4"], rate: 1.04, gain: 0.46, jitter: 0.05 },
  stretch: { files: ["stretch-2"], rate: 1.0, gain: 0.44, jitter: 0.05 },
  plink: { files: ["plink-1"], rate: 1.08, gain: 0.46, jitter: 0.06 },
  whoosh: { files: ["whoosh-1"], rate: 1.08, gain: 0.34, jitter: 0.04 },
  flute: { files: ["plink-1"], rate: 1.25, gain: 0.34, jitter: 0.04 },
  thump: { files: ["thump-1"], rate: 1.0, gain: 0.48, jitter: 0.05 },
};

const MAX_VOICES = 4;
const STEAL_FADE = 0.02;
const START_LEAD = 0.005;
const MASTER_GAIN = 0.85;
const MUSIC_GAIN = 0.24;
const MUTE_KEY = "squish.muted";
const MUSIC_KEY = "squish.music";

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let loading = false;
let muted = readBool(MUTE_KEY, false);
let musicEnabled = readBool(MUSIC_KEY, true);

const buffers = new Map();
const bytes = new Map();
let prefetched = false;

const state = {};
for (const name of Object.keys(CUES)) state[name] = { last: -1, voices: [] };

// ---- Joyful Sunny C-Major Wooden Marimba & Toy Kalimba Playroom Loop (108 BPM) ----
// Pure major pentatonic melody + gentle C-F-G-C accompaniment (zero minor/detuned/creepy tones!)
const NOTE_HZ = {
  C3: 130.81, F3: 174.61, G3: 196.0, A3: 220.0,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5,
};

// 32 eighth-note steps (4 sunny bars at 108 BPM = ~8.89s loop)
const MELODY_STEPS = [
  "C5", null, "E5", "G5", "A5", null, "G5", null,
  "E5", "G5", "C6", null, "A5", "G5", "E5", null,
  "F4", "A4", "C5", null, "A4", "C5", "D5", null,
  "G4", "C5", "E5", "G5", "E5", "D5", "C5", null,
];
const BASS_STEPS = [
  "C4", null, null, null, "G3", null, null, null,
  "C4", null, null, null, "E4", null, null, null,
  "F3", null, null, null, "C4", null, null, null,
  "G3", null, null, null, "C4", null, null, null,
];
const CHORD_STEPS = [
  ["E4", "G4"], null, null, null, ["E4", "G4"], null, null, null,
  ["E4", "G4"], null, null, null, ["G4", "C5"], null, null, null,
  ["A4", "C5"], null, null, null, ["A4", "C5"], null, null, null,
  ["D4", "G4"], null, null, null, ["E4", "G4"], null, null, null,
];

const STEP_SEC = 60 / 108 / 2; // eighth-note duration (~0.278s)
let musicTimer = null;
let musicStep = 0;
let nextNoteTime = 0;

function triggerMarimba(freq, when, vol = 0.22, dur = 0.42, bright = 1.0) {
  if (!ctx || !musicBus) return;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1600 * bright, when);
  lp.frequency.exponentialRampToValueAtTime(520, when + dur);

  // Fundamental warm wooden bar (sine) + gentle 4th-harmonic marimba knock (soft triangle)
  const o1 = ctx.createOscillator();
  o1.type = "sine";
  o1.frequency.setValueAtTime(freq, when);

  const o2 = ctx.createOscillator();
  o2.type = "triangle";
  o2.frequency.setValueAtTime(freq * 2, when);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.18, when);
  g2.gain.exponentialRampToValueAtTime(0.001, when + dur * 0.35);

  o1.connect(lp);
  o2.connect(g2);
  g2.connect(lp);
  lp.connect(g);
  g.connect(musicBus);

  o1.start(when);
  o2.start(when);
  o1.stop(when + dur + 0.03);
  o2.stop(when + dur + 0.03);
}

function scheduleMusicSteps() {
  if (!ctx || ctx.state !== "running" || !musicEnabled || muted) return;
  const lookAhead = 0.25;
  while (nextNoteTime < ctx.currentTime + lookAhead) {
    const idx = musicStep % MELODY_STEPS.length;
    const mel = MELODY_STEPS[idx];
    const bass = BASS_STEPS[idx];
    const chord = CHORD_STEPS[idx];

    if (mel && NOTE_HZ[mel]) {
      triggerMarimba(NOTE_HZ[mel], nextNoteTime, 0.26, 0.44, 1.15);
    }
    if (bass && NOTE_HZ[bass]) {
      triggerMarimba(NOTE_HZ[bass], nextNoteTime, 0.16, 0.55, 0.72);
    }
    if (chord) {
      for (const n of chord) {
        if (NOTE_HZ[n]) triggerMarimba(NOTE_HZ[n], nextNoteTime + 0.015, 0.08, 0.38, 0.85);
      }
    }
    nextNoteTime += STEP_SEC;
    musicStep = (musicStep + 1) % MELODY_STEPS.length;
  }
}

function startMusicLoop() {
  if (!ctx || !musicBus || !musicEnabled || musicTimer) return;
  nextNoteTime = ctx.currentTime + 0.08;
  musicTimer = window.setInterval(scheduleMusicSteps, 90);
  scheduleMusicSteps();
}

function stopMusicLoop() {
  if (musicTimer) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

function readBool(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const v = window.localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

function writeBool(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // optional storage
  }
}

export function prefetchAudio() {
  if (prefetched || typeof window === "undefined") return;
  prefetched = true;
  const names = new Set();
  for (const cue of Object.values(CUES)) {
    for (const f of cue.files) names.add(f);
  }
  for (const name of names) {
    const p = fetch(`/sfx/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null));
    p.catch(() => null);
    bytes.set(name, p);
  }
}

function decodeAll() {
  if (loading || !ctx) return;
  loading = true;
  prefetchAudio();
  for (const [name, req] of bytes) {
    req
      .then((ab) => (ab ? ctx.decodeAudioData(ab.slice(0)) : null))
      .then((buf) => {
        if (buf) buffers.set(name, buf);
      })
      .catch(() => {});
  }
}

export function unlockAudio() {
  if (typeof window === "undefined") return;
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : MASTER_GAIN;
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 1.0;
      musicBus = ctx.createGain();
      musicBus.gain.value = musicEnabled ? MUSIC_GAIN : 0;
      const comp = ctx.createDynamicsCompressor();
      sfxBus.connect(master);
      musicBus.connect(master);
      master.connect(comp);
      comp.connect(ctx.destination);
      decodeAll();
    }
    if (ctx.state === "suspended") {
      ctx.resume().then(() => {
        if (musicEnabled && !muted) startMusicLoop();
      }).catch(() => {});
    } else if (musicEnabled && !muted) {
      startMusicLoop();
    }
  } catch {
    // audio is optional
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(val) {
  muted = !!val;
  writeBool(MUTE_KEY, muted);
  if (!ctx || !master) return;
  try {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(muted ? 0 : MASTER_GAIN, now + 0.15);
    if (muted) stopMusicLoop();
    else if (musicEnabled) startMusicLoop();
  } catch {
    // ignore
  }
}

export function isMusicEnabled() {
  return musicEnabled;
}

export function setMusicEnabled(val) {
  musicEnabled = !!val;
  writeBool(MUSIC_KEY, musicEnabled);
  if (!ctx || !musicBus) return;
  try {
    const now = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(musicBus.gain.value, now);
    musicBus.gain.linearRampToValueAtTime(musicEnabled ? MUSIC_GAIN : 0, now + 0.2);
    if (musicEnabled && !muted) startMusicLoop();
    else stopMusicLoop();
  } catch {
    // ignore
  }
}

// Bright sunny C-major marimba sparkle chord (for opening Clay World!)
export function playHappyChime() {
  if (!ctx || ctx.state !== "running" || muted) return;
  const now = ctx.currentTime + 0.01;
  ["C5", "E5", "G5", "C6"].forEach((n, i) => {
    triggerMarimba(NOTE_HZ[n], now + i * 0.065, 0.34, 0.55, 1.35);
  });
}

function steal(voice, now) {
  const g = voice.gain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(0, now + STEAL_FADE);
  voice.source.stop(now + STEAL_FADE + 0.005);
}

function playCue(name, pitch = 1, delay = 0, gainScale = 1) {
  if (!ctx || ctx.state !== "running" || muted) return;
  try {
    const cue = CUES[name];
    if (!cue) return;
    const st = state[name];
    const count = cue.files.length;
    let idx = Math.floor(Math.random() * count);
    if (count > 1 && idx === st.last) idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    const buffer = buffers.get(cue.files[idx]);
    if (!buffer) return;
    st.last = idx;

    const now = ctx.currentTime;
    const voices = st.voices;
    while (voices.length >= MAX_VOICES) steal(voices.shift(), now);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = cue.rate * pitch * (1 + (Math.random() * 2 - 1) * cue.jitter);
    const gain = ctx.createGain();
    gain.gain.value = cue.gain * gainScale;
    source.connect(gain);
    gain.connect(sfxBus);

    const voice = { source, gain };
    voices.push(voice);
    source.onended = () => {
      const i = voices.indexOf(voice);
      if (i >= 0) voices.splice(i, 1);
      gain.disconnect();
    };
    source.start(now + START_LEAD + delay);
  } catch {
    // ignore
  }
}

export const playSquish = ({ pitch = 1 } = {}) => playCue("squish", pitch);
export const playSplat = ({ pitch = 1 } = {}) => playCue("splat", pitch);
export const playBoing = ({ pitch = 1 } = {}) => playCue("boing", pitch);
export const playPop = ({ pitch = 1, delay = 0 } = {}) => playCue("pop", pitch, delay);
export const playStretch = ({ pitch = 1 } = {}) => playCue("stretch", pitch);
export const playPlink = ({ pitch = 1 } = {}) => playCue("plink", pitch);
export const playWhoosh = ({ pitch = 1 } = {}) => playCue("whoosh", pitch);
export const playFlute = ({ pitch = 1 } = {}) => playCue("flute", pitch);
export const playThump = ({ pitch = 1 } = {}) => playCue("thump", pitch);
