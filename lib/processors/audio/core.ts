/** Web Audio helpers: decode, encode (WAV/MP3/OGG), and PCM utilities. */

export interface Pcm { channels: Float32Array[]; sampleRate: number }

export function pcmFromBuffer(b: AudioBuffer): Pcm {
  return { channels: Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i).slice()), sampleRate: b.sampleRate };
}
export const duration = (p: Pcm) => (p.channels[0]?.length ?? 0) / p.sampleRate;

export async function decodeAudio(file: Blob): Promise<Pcm> {
  const buf = await file.arrayBuffer();
  const Ctx = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  // Decoding at the file's own rate: an AudioContext keeps the native rate when decoding.
  const ctx = new Ctx(1, 1, 44100);
  try {
    const audio = await ctx.decodeAudioData(buf);
    return pcmFromBuffer(audio);
  } catch {
    throw new Error("Your browser couldn't decode this audio. MP3, WAV and AAC/M4A work in every modern browser; OGG, Opus and FLAC need a recent browser.");
  }
}

export function toAudioBuffer(p: Pcm): AudioBuffer {
  const b = new AudioBuffer({ length: Math.max(1, p.channels[0].length), numberOfChannels: p.channels.length, sampleRate: p.sampleRate });
  p.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  return b;
}

/** 16-bit PCM WAV (or 24-bit / 32-bit float). */
export function encodeWav(p: Pcm, bits: 16 | 24 | 32 = 16): Blob {
  const n = p.channels[0].length, ch = p.channels.length, bps = bits / 8;
  const dataLen = n * ch * bps;
  if (dataLen > 4_000_000_000) throw new Error("The WAV would exceed the 4 GB format limit.");
  const buf = new ArrayBuffer(44 + dataLen);
  const v = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + dataLen, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, bits === 32 ? 3 : 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, p.sampleRate, true); v.setUint32(28, p.sampleRate * ch * bps, true); v.setUint16(32, ch * bps, true); v.setUint16(34, bits, true);
  w(36, "data"); v.setUint32(40, dataLen, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, p.channels[c][i]));
      if (bits === 16) { v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
      else if (bits === 24) { const x = Math.round(s < 0 ? s * 0x800000 : s * 0x7fffff); v.setUint8(o, x & 255); v.setUint8(o + 1, (x >> 8) & 255); v.setUint8(o + 2, (x >> 16) & 255); o += 3; }
      else { v.setFloat32(o, s, true); o += 4; }
    }
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Linear-interpolation resampler with a simple low-pass when downsampling. */
export function resample(p: Pcm, rate: number): Pcm {
  if (rate === p.sampleRate) return p;
  const ratio = p.sampleRate / rate;
  const n = Math.floor(p.channels[0].length / ratio);
  return {
    sampleRate: rate,
    channels: p.channels.map((src) => {
      let s = src;
      if (ratio > 1) {
        // Box filter of width ~ratio to reduce aliasing.
        const k = Math.max(1, Math.round(ratio)); const f = new Float32Array(src.length); let acc = 0;
        for (let i = 0; i < src.length; i++) { acc += src[i]; if (i >= k) acc -= src[i - k]; f[i] = acc / Math.min(i + 1, k); }
        s = f;
      }
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = i * ratio, i0 = Math.floor(x), t = x - i0; out[i] = s[i0] * (1 - t) + (s[i0 + 1] ?? s[i0]) * t; }
      return out;
    }),
  };
}

export function toChannels(p: Pcm, n: 1 | 2): Pcm {
  if (p.channels.length === n) return p;
  if (n === 1) { const L = p.channels[0], R = p.channels[1] ?? L; const m = new Float32Array(L.length); for (let i = 0; i < L.length; i++) m[i] = (L[i] + R[i]) / 2; return { ...p, channels: [m] }; }
  return { ...p, channels: [p.channels[0], p.channels[0].slice()] };
}

async function wasm(name: string): Promise<Uint8Array> {
  const r = await fetch(`/vendor/encoders/${name}.wasm`);
  if (!r.ok) throw new Error("The audio encoder couldn't be loaded. Check your connection and reload the page.");
  return new Uint8Array(await r.arrayBuffer());
}

export const MP3_RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];

/** Encodes PCM to MP3 (LAME) or Ogg Vorbis in chunks, reporting progress. */
export async function encodeCompressed(p: Pcm, format: "mp3" | "ogg", o: { bitrate?: number; quality?: number }, onProgress?: (f: number) => void, signal?: AbortSignal): Promise<Blob> {
  const { createEncoder } = await import("wasm-media-encoders");
  let src = p.channels.length > 2 ? toChannels(p, 2) : p;
  if (format === "mp3" && !MP3_RATES.includes(src.sampleRate)) src = resample(src, 44100);
  const mime = format === "mp3" ? "audio/mpeg" : "audio/ogg";
  const enc = await createEncoder(mime, await wasm(format));
  const channels = src.channels.length as 1 | 2;
  if (format === "mp3") (enc as Awaited<ReturnType<typeof createEncoder<"audio/mpeg">>>).configure({ channels, sampleRate: src.sampleRate, bitrate: (o.bitrate ?? 192) as 192 });
  else (enc as Awaited<ReturnType<typeof createEncoder<"audio/ogg">>>).configure({ channels, sampleRate: src.sampleRate, vbrQuality: o.quality ?? 5 });
  const parts: Uint8Array[] = [];
  const CH = 1152 * 64, n = src.channels[0].length;
  for (let i = 0; i < n; i += CH) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const out = enc.encode(src.channels.map((c) => c.subarray(i, Math.min(n, i + CH))));
    if (out.length) parts.push(out.slice());
    onProgress?.(i / n);
    if ((i / CH) % 8 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  parts.push(enc.finalize().slice());
  return new Blob(parts as BlobPart[], { type: mime });
}

export async function encode(p: Pcm, format: "wav" | "mp3" | "ogg", o: { bitrate?: number; quality?: number; bits?: 16 | 24 | 32 } = {}, onProgress?: (f: number) => void, signal?: AbortSignal): Promise<Blob> {
  if (format === "wav") return encodeWav(p, o.bits ?? 16);
  return encodeCompressed(p, format, o, onProgress, signal);
}

export function peak(p: Pcm): number { let m = 0; for (const c of p.channels) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > m) m = a; } return m; }
export function rms(p: Pcm): number { let s = 0, n = 0; for (const c of p.channels) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } return Math.sqrt(s / Math.max(1, n)); }
export const db = (x: number) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
export const fmtDb = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} dBFS` : "−∞ dBFS");
export function fmtTime(s: number, ms = true) { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r.toFixed(ms ? 2 : 0).padStart(ms ? 5 : 2, "0")}`; }
