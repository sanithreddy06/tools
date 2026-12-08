"use client";
import * as React from "react";
import type { Pcm } from "@/lib/processors/audio/core";

/** Min/max waveform with click/drag selection and a playhead. */
export function Waveform({ pcm, selection, onSelect, playhead, height = 140, marks, className }: {
  pcm: Pcm; selection?: [number, number] | null; onSelect?: (s: [number, number]) => void; playhead?: number | null; height?: number;
  marks?: { start: number; end: number }[]; className?: string;
}) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const wrap = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(800);
  const dur = pcm.channels[0].length / pcm.sampleRate;
  const drag = React.useRef<number | null>(null);
  React.useEffect(() => {
    const ro = new ResizeObserver((e) => setWidth(Math.max(200, Math.floor(e[0].contentRect.width))));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);
  const peaks = React.useMemo(() => {
    const n = pcm.channels[0].length, step = Math.max(1, Math.floor(n / width));
    const mins = new Float32Array(width), maxs = new Float32Array(width);
    for (let x = 0; x < width; x++) {
      let lo = 1, hi = -1;
      const a = x * step, b = Math.min(n, a + step);
      for (const c of pcm.channels) for (let i = a; i < b; i += Math.max(1, Math.floor(step / 256))) { const v = c[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      mins[x] = lo > hi ? 0 : lo; maxs[x] = lo > hi ? 0 : hi;
    }
    return { mins, maxs };
  }, [pcm, width]);
  React.useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = width * dpr; c.height = height * dpr;
    const x = c.getContext("2d")!; x.scale(dpr, dpr);
    const css = getComputedStyle(c);
    const accent = css.getPropertyValue("--accent").trim() || "#1f7a5c";
    const muted = css.getPropertyValue("--fg-subtle").trim() || "#999";
    x.clearRect(0, 0, width, height);
    marks?.forEach((m) => { x.fillStyle = "rgba(220,80,60,0.15)"; x.fillRect((m.start / dur) * width, 0, ((m.end - m.start) / dur) * width, height); });
    if (selection) { x.fillStyle = "rgba(31,122,92,0.14)"; x.fillRect((selection[0] / dur) * width, 0, ((selection[1] - selection[0]) / dur) * width, height); }
    const mid = height / 2;
    for (let i = 0; i < width; i++) {
      const t = (i / width) * dur;
      x.fillStyle = selection && (t < selection[0] || t > selection[1]) ? muted : accent;
      const y1 = mid - peaks.maxs[i] * mid * 0.95, y2 = mid - peaks.mins[i] * mid * 0.95;
      x.fillRect(i, y1, 1, Math.max(1, y2 - y1));
    }
    if (playhead != null) { x.fillStyle = "#e4572e"; x.fillRect((playhead / dur) * width, 0, 2, height); }
  }, [peaks, width, height, selection, playhead, dur, marks]);
  const at = (e: React.PointerEvent) => { const r = wrap.current!.getBoundingClientRect(); return Math.min(dur, Math.max(0, ((e.clientX - r.left) / r.width) * dur)); };
  return (
    <div ref={wrap} className={className}>
      <canvas ref={ref} style={{ width: "100%", height }} className="block cursor-text touch-none rounded-md border border-border bg-surface-2"
        onPointerDown={(e) => { if (!onSelect) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = at(e); onSelect([drag.current, drag.current]); }}
        onPointerMove={(e) => { if (drag.current == null || !onSelect) return; const t = at(e); onSelect([Math.min(drag.current, t), Math.max(drag.current, t)]); }}
        onPointerUp={() => (drag.current = null)} role="img" aria-label="Audio waveform" />
    </div>
  );
}

/** Plays a PCM buffer (optionally a range) through Web Audio, with a playhead. */
export function usePcmPlayer(pcm: Pcm | null) {
  const ctxRef = React.useRef<AudioContext | null>(null);
  const src = React.useRef<AudioBufferSourceNode | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const [pos, setPos] = React.useState<number | null>(null);
  const startInfo = React.useRef({ at: 0, offset: 0 });
  const stop = React.useCallback(() => { try { src.current?.stop(); } catch { /* already stopped */ } src.current = null; setPlaying(false); }, []);
  React.useEffect(() => () => { stop(); void ctxRef.current?.close(); }, [stop]);
  React.useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => { const c = ctxRef.current!; setPos(startInfo.current.offset + (c.currentTime - startInfo.current.at)); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  const play = React.useCallback(async (from = 0, to?: number) => {
    if (!pcm) return;
    stop();
    const ctx = (ctxRef.current ??= new AudioContext());
    await ctx.resume();
    const b = ctx.createBuffer(pcm.channels.length, pcm.channels[0].length, pcm.sampleRate);
    pcm.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination);
    s.onended = () => { if (src.current === s) { setPlaying(false); setPos(null); } };
    s.start(0, from, to != null ? Math.max(0.01, to - from) : undefined);
    src.current = s; startInfo.current = { at: ctx.currentTime, offset: from }; setPlaying(true);
  }, [pcm, stop]);
  return { play, stop, playing, pos };
}
