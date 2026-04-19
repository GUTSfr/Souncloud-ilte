'use strict';

function mulberry32(seed) {
  let s = (seed >>> 0) || 1;
  return function () {
    s += 0x6D2B79F5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// ─── Music Theory ──────────────────────────────────────────────────────────
const SCALES = {
  major:      [0, 2, 4, 5, 7, 9, 11],
  minor:      [0, 2, 3, 5, 7, 8, 10],
  dorian:     [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian:   [0, 1, 3, 5, 7, 8, 10],
};
const SCALE_KEYS = ['major', 'minor', 'minor', 'dorian', 'mixolydian', 'minor', 'major'];

const PROGRESSIONS = [
  [0, 5, 3, 4],  // I-VI-IV-V  pop
  [0, 3, 4, 3],  // I-IV-V-IV
  [5, 3, 0, 4],  // VI-IV-I-V  emotional
  [0, 4, 5, 3],  // I-V-VI-IV  very common
  [0, 3, 0, 4],  // I-IV-I-V
  [5, 4, 3, 4],  // VI-V-IV-V  melancholic
  [0, 0, 3, 4],  // I-I-IV-V
  [3, 4, 5, 4],  // IV-V-VI-V
];

const ROOTS = [60, 62, 64, 65, 67, 69, 70, 71]; // C D E F G A Bb B

function noteFreq(semitone) {
  return 440 * Math.pow(2, (semitone - 69) / 12);
}

// LCG noise (fast, for drums)
let _ns = 0x1234ABCD;
function noise() {
  _ns = (_ns * 1664525 + 1013904223) & 0xFFFFFFFF;
  return (_ns / 0x80000000) - 1;
}

// ─── Synthesizers ──────────────────────────────────────────────────────────
function synthPiano(freq, dur, sr) {
  const n = Math.floor(dur * sr);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let env;
    if (t < 0.008) env = t / 0.008;
    else if (t < 0.08) env = 1 - ((t - 0.008) / 0.072) * 0.35;
    else if (t < dur - 0.12) env = 0.65;
    else env = 0.65 * (1 - (t - (dur - 0.12)) / 0.12);
    s[i] = (
      Math.sin(2 * Math.PI * freq * t) * 0.55 +
      Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 4) * 0.25 +
      Math.sin(2 * Math.PI * freq * 3 * t) * Math.exp(-t * 7) * 0.12 +
      Math.sin(2 * Math.PI * freq * 4 * t) * Math.exp(-t * 12) * 0.06
    ) * env;
  }
  return s;
}

function synthBass(freq, dur, sr) {
  const n = Math.floor(dur * sr);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env = t < 0.01 ? t / 0.01 : Math.exp(-t * 3);
    s[i] = (
      Math.sin(2 * Math.PI * freq * t) * 0.65 +
      Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.25 +
      Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t * 5) * 0.1
    ) * env * 0.9;
  }
  return s;
}

function synthPad(freq, dur, sr) {
  const n = Math.floor(dur * sr);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const att = Math.min(1, t / 0.15);
    const rel = t > dur - 0.2 ? 1 - (t - (dur - 0.2)) / 0.2 : 1;
    const env = att * rel * 0.5;
    s[i] = (
      Math.sin(2 * Math.PI * freq * t) * 0.4 +
      Math.sin(2 * Math.PI * freq * 1.004 * t) * 0.3 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.15 +
      Math.sin(2 * Math.PI * freq * 3 * t) * 0.07
    ) * env;
  }
  return s;
}

// ─── Drums ─────────────────────────────────────────────────────────────────
function drums(rng, total, sr, bpm) {
  const buf = new Float32Array(total);
  const beat = Math.floor(60 / bpm * sr);
  const totalBeats = Math.floor(total / beat);

  for (let b = 0; b < totalBeats; b++) {
    const bp = b * beat;
    const sub = b % 4;

    // Kick
    if (sub === 0 || sub === 2) {
      const dur = Math.floor(0.18 * sr);
      for (let i = 0; i < dur && bp + i < total; i++) {
        const t = i / sr;
        buf[bp + i] += Math.sin(2 * Math.PI * (140 * Math.exp(-t * 22) + 50) * t) * Math.exp(-t * 14) * 0.9;
      }
    }

    // Snare
    if (sub === 1 || sub === 3) {
      const dur = Math.floor(0.14 * sr);
      for (let i = 0; i < dur && bp + i < total; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 18);
        buf[bp + i] += (Math.sin(2 * Math.PI * 185 * t) * 0.28 + noise() * 0.72) * env * 0.55;
      }
    }

    // Hi-hat 8th notes
    for (let h = 0; h < 2; h++) {
      const hp = bp + Math.floor(h * beat / 2);
      const dur = Math.floor(0.045 * sr);
      for (let i = 0; i < dur && hp + i < total; i++) {
        const t = i / sr;
        buf[hp + i] += noise() * Math.exp(-t * 55) * (h === 0 ? 0.45 : 0.28);
      }
    }

    // Extra 16th hi-hat occasionally
    if (rng() < 0.4) {
      const xp = bp + Math.floor(beat * 0.75);
      const dur = Math.floor(0.03 * sr);
      for (let i = 0; i < dur && xp + i < total; i++) {
        buf[xp + i] += noise() * Math.exp(-i / sr * 65) * 0.2;
      }
    }
  }
  return buf;
}

// ─── Mix helpers ──────────────────────────────────────────────────────────
function mix(a, b, va = 1, vb = 1) {
  const len = Math.max(a.length, b.length);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = (i < a.length ? a[i] * va : 0) + (i < b.length ? b[i] * vb : 0);
  }
  return out;
}

function reverb(s, sr, room = 0.22) {
  const d = Math.floor(0.075 * sr);
  const out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = s[i] + (i >= d ? out[i - d] * room : 0);
  }
  return out;
}

function normalize(s, peak = 0.85) {
  let mx = 0;
  for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > mx) mx = Math.abs(s[i]);
  if (!mx) return s;
  const g = peak / mx;
  const out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s[i] * g;
  return out;
}

function toWav(samples, sr = 22050) {
  const data = samples.length * 2;
  const buf = Buffer.alloc(44 + data);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + data, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(data, 40);
  for (let i = 0; i < samples.length; i++) {
    buf.writeInt16LE(Math.floor(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  return buf;
}

// ─── Melody Generator ──────────────────────────────────────────────────────
function makeMelody(rng, notes, bars, npb = 8) {
  const mel = [];
  let idx = Math.floor(notes.length / 2);
  for (let b = 0; b < bars; b++) {
    for (let n = 0; n < npb; n++) {
      if (rng() < 0.08) { mel.push(null); continue; }
      const step = rng() < 0.65 ? (rng() < 0.5 ? 1 : -1) : (Math.floor(rng() * 6) - 3);
      idx = Math.max(0, Math.min(notes.length - 1, idx + step));
      mel.push(notes[idx]);
    }
  }
  return mel;
}

// ─── Main Export ──────────────────────────────────────────────────────────
function generateSong(seed, durationSec = 25) {
  const sr = 22050;
  const rng = mulberry32(seed);
  _ns = (seed ^ 0xDEADBEEF) >>> 0;

  const bpm = 85 + Math.floor(rng() * 75);
  const root = ROOTS[Math.floor(rng() * ROOTS.length)];
  const scaleType = SCALE_KEYS[Math.floor(rng() * SCALE_KEYS.length)];
  const scale = SCALES[scaleType];
  const vProg = PROGRESSIONS[Math.floor(rng() * PROGRESSIONS.length)];
  const cProg = PROGRESSIONS[Math.floor(rng() * PROGRESSIONS.length)];

  const notes = [];
  for (let o = -1; o <= 1; o++) for (const iv of scale) notes.push(root + iv + o * 12);

  const beatDur = 60 / bpm;
  const barDur = beatDur * 4;
  const total = Math.floor(durationSec * sr);
  const barSamples = Math.floor(barDur * sr);
  const totalBars = Math.floor(total / barSamples);

  const mel = makeMelody(rng, notes, 8, 8);
  const choMel = makeMelody(rng, notes, 8, 8);

  const mBuf = new Float32Array(total);
  const bBuf = new Float32Array(total);
  const pBuf = new Float32Array(total);

  // Structure: intro(2) verse(4) chorus(4) verse(4) chorus(4) outro(rest)
  const sections = [];
  let b = 0;
  const add = (n, t) => { for (let i = 0; i < n && b < totalBars; i++) sections.push({ b: b++, t }); };
  add(2, 'intro'); add(4, 'verse'); add(4, 'chorus'); add(4, 'verse'); add(4, 'chorus'); add(totalBars - b, 'outro');

  for (const { b: bar, t: sec } of sections) {
    const bs = bar * barSamples;
    const cho = sec === 'chorus';
    const intro = sec === 'intro' || sec === 'outro';
    const prog = cho ? cProg : vProg;
    const melody = cho ? choMel : mel;
    const vm = cho ? 0.82 : intro ? 0.42 : 0.62;
    const vb = intro ? 0.48 : 0.85;
    const vp = cho ? 0.36 : intro ? 0.18 : 0.22;

    // Melody 8th notes
    const nd = beatDur / 2;
    for (let n = 0; n < 8; n++) {
      const ns = bs + Math.floor(n * nd * sr);
      if (ns >= total) break;
      const semi = melody[(bar * 8 + n) % melody.length];
      if (semi === null) continue;
      const s = synthPiano(noteFreq(semi), nd * 0.8, sr);
      for (let i = 0; i < s.length && ns + i < total; i++) mBuf[ns + i] += s[i] * vm;
    }

    // Bass per beat
    const bassRoots = prog.map(d => notes[d % scale.length] - 12);
    for (let beat = 0; beat < 4; beat++) {
      const bstart = bs + Math.floor(beat * beatDur * sr);
      if (bstart >= total) break;
      const semi = bassRoots[(bar * 4 + beat) % bassRoots.length];
      const s = synthBass(noteFreq(semi), beatDur * 0.7, sr);
      for (let i = 0; i < s.length && bstart + i < total; i++) bBuf[bstart + i] += s[i] * vb;
    }

    // Pad chord every 2 beats
    for (let i = 0; i < 2; i++) {
      const ps = bs + Math.floor(i * beatDur * 2 * sr);
      if (ps >= total) break;
      const deg = prog[(bar * 2 + i) % prog.length];
      const chordSemis = [notes[deg % scale.length], notes[(deg + 2) % scale.length], notes[(deg + 4) % scale.length]];
      for (const semi of chordSemis) {
        const s = synthPad(noteFreq(semi), beatDur * 1.9, sr);
        for (let j = 0; j < s.length && ps + j < total; j++) pBuf[ps + j] += s[j] * vp;
      }
    }
  }

  const dBuf = drums(rng, total, sr, bpm);
  let out = mix(mBuf, bBuf, 0.7, 0.85);
  out = mix(out, pBuf, 1, 0.55);
  out = mix(out, dBuf, 1, 0.48);
  out = reverb(out, sr, 0.2);
  out = normalize(out, 0.85);
  return toWav(out, sr);
}

module.exports = { generateSong, mulberry32, hashStr };
