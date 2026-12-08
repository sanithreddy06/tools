import { type Pcm, peak, toChannels } from "./core";

const map = (p: Pcm, f: (c: Float32Array, i: number) => Float32Array): Pcm => ({ ...p, channels: p.channels.map(f) });

export function trim(p: Pcm, start: number, end: number): Pcm {
  const a = Math.max(0, Math.floor(start * p.sampleRate)), b = Math.min(p.channels[0].length, Math.floor(end * p.sampleRate));
  if (b <= a) throw new Error("The end must be after the start.");
  return map(p, (c) => c.slice(a, b));
}
/** Removes the selection and joins the rest. */
export function cut(p: Pcm, start: number, end: number): Pcm {
  const a = Math.floor(start * p.sampleRate), b = Math.floor(end * p.sampleRate);
  return map(p, (c) => { const o = new Float32Array(c.length - (b - a)); o.set(c.subarray(0, a)); o.set(c.subarray(b), a); return o; });
}
export function gain(p: Pcm, dB: number, limit = true): { pcm: Pcm; clipped: number } {
  const g = 10 ** (dB / 20);
  let clipped = 0;
  const pcm = map(p, (c) => { const o = new Float32Array(c.length); for (let i = 0; i < c.length; i++) { let v = c[i] * g; if (v > 1 || v < -1) { clipped++; if (limit) v = Math.tanh(v); } o[i] = v; } return o; });
  return { pcm, clipped };
}
export function normalize(p: Pcm, targetDb = -1): { pcm: Pcm; gainDb: number } {
  const pk = peak(p);
  if (pk === 0) return { pcm: p, gainDb: 0 };
  const g = 10 ** (targetDb / 20) / pk;
  return { pcm: map(p, (c) => c.map((v) => v * g)), gainDb: 20 * Math.log10(g) };
}
export function fade(p: Pcm, inSec: number, outSec: number, curve: "linear" | "exp"): Pcm {
  const fi = Math.floor(inSec * p.sampleRate), fo = Math.floor(outSec * p.sampleRate);
  const shape = (t: number) => (curve === "exp" ? t * t : t);
  return map(p, (c) => { const o = c.slice(), n = o.length; for (let i = 0; i < Math.min(fi, n); i++) o[i] *= shape(i / fi); for (let i = 0; i < Math.min(fo, n); i++) o[n - 1 - i] *= shape(i / fo); return o; });
}
export const reverse = (p: Pcm): Pcm => map(p, (c) => c.slice().reverse());

/** Tape-style speed change (pitch follows). */
export function speed(p: Pcm, factor: number): Pcm {
  const n = Math.floor(p.channels[0].length / factor);
  return map(p, (c) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * factor, i0 = Math.floor(x), t = x - i0; o[i] = c[i0] * (1 - t) + (c[i0 + 1] ?? c[i0] ?? 0) * t; } return o; });
}

/** Overlap-add time stretch (duration × factor, pitch unchanged). */
export function timeStretch(p: Pcm, factor: number, win = 2048): Pcm {
  const hs = win / 4, ha = hs / factor;
  const w = new Float32Array(win); for (let i = 0; i < win; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);
  return map(p, (c) => {
    const outLen = Math.ceil(c.length * factor) + win;
    const o = new Float32Array(outLen), norm = new Float32Array(outLen);
    for (let k = 0; ; k++) {
      const ai = Math.round(k * ha), si = k * hs;
      if (ai + win > c.length || si + win > outLen) break;
      for (let i = 0; i < win; i++) { o[si + i] += c[ai + i] * w[i]; norm[si + i] += w[i]; }
    }
    for (let i = 0; i < outLen; i++) if (norm[i] > 1e-3) o[i] /= norm[i];
    return o.subarray(0, Math.ceil(c.length * factor));
  });
}
export function pitchShift(p: Pcm, semitones: number): Pcm {
  const r = 2 ** (semitones / 12);
  return speed(timeStretch(p, r), r);
}

export type ChannelOp = "mono" | "stereo" | "swap" | "left" | "right";
export function channels(p: Pcm, op: ChannelOp): Pcm {
  if (op === "mono") return toChannels(p, 1);
  if (op === "stereo") return toChannels(p, 2);
  const L = p.channels[0], R = p.channels[1] ?? L;
  if (op === "swap") return { ...p, channels: [R, L] };
  return { ...p, channels: [op === "left" ? L : R] };
}

export interface Silence { start: number; end: number }
export function findSilence(p: Pcm, thresholdDb: number, minSec: number): Silence[] {
  const frame = Math.max(1, Math.floor(p.sampleRate * 0.01)), n = p.channels[0].length, thr = 10 ** (thresholdDb / 20);
  const out: Silence[] = [];
  let runStart = -1;
  for (let f = 0; f * frame < n; f++) {
    let s = 0, cnt = 0;
    for (const c of p.channels) for (let i = f * frame; i < Math.min(n, (f + 1) * frame); i++) { s += c[i] * c[i]; cnt++; }
    const quiet = Math.sqrt(s / Math.max(1, cnt)) < thr;
    if (quiet && runStart < 0) runStart = f;
    if ((!quiet || (f + 1) * frame >= n) && runStart >= 0) {
      const end = quiet ? f + 1 : f;
      if (((end - runStart) * frame) / p.sampleRate >= minSec) out.push({ start: (runStart * frame) / p.sampleRate, end: Math.min(n, end * frame) / p.sampleRate });
      runStart = -1;
    }
  }
  return out;
}
export function removeSegments(p: Pcm, segs: Silence[], keepSec = 0.1): Pcm {
  const keep: [number, number][] = [];
  let pos = 0;
  for (const s of segs) {
    const a = Math.floor((s.start + keepSec / 2) * p.sampleRate), b = Math.floor((s.end - keepSec / 2) * p.sampleRate);
    if (b > a) { keep.push([pos, a]); pos = b; }
  }
  keep.push([pos, p.channels[0].length]);
  const len = keep.reduce((s, [a, b]) => s + Math.max(0, b - a), 0);
  return map(p, (c) => { const o = new Float32Array(len); let w = 0; for (const [a, b] of keep) { if (b > a) { o.set(c.subarray(a, b), w); w += b - a; } } return o; });
}

/** Concatenates with an optional gap (s) or crossfade (s). */
export function concat(parts: Pcm[], gapSec: number, crossfadeSec: number): Pcm {
  const rate = parts[0].sampleRate;
  const ch = Math.max(...parts.map((x) => x.channels.length)) as 1 | 2;
  const ps = parts.map((x) => toChannels(x, ch));
  const gap = Math.floor(gapSec * rate), xf = Math.floor(crossfadeSec * rate);
  const total = ps.reduce((s, x) => s + x.channels[0].length, 0) + (ps.length - 1) * (xf ? -xf : gap);
  const out = Array.from({ length: ch }, () => new Float32Array(Math.max(1, total)));
  let pos = 0;
  ps.forEach((x, k) => {
    const n = x.channels[0].length;
    const fadeIn = k > 0 ? Math.min(xf, n) : 0;
    for (let c = 0; c < ch; c++) for (let i = 0; i < n; i++) {
      const g = i < fadeIn ? i / fadeIn : 1;
      const j = pos + i; if (j >= 0 && j < total) out[c][j] = (i < fadeIn ? out[c][j] * (1 - g) : out[c][j]) + x.channels[c][i] * g;
    }
    pos += n + (xf ? -xf : gap);
  });
  return { sampleRate: rate, channels: out };
}
