"use client";
import * as React from "react";
import { Pause, Play, ImageDown } from "lucide-react";
import { decodeAudio, duration, fmtTime, type Pcm } from "@/lib/processors/audio/core";
import { FileDrop } from "@/components/upload/file-drop";
import { Waveform, usePcmPlayer } from "@/components/audio/waveform";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { ColourInput } from "@/components/tools/colour-input";
import { canvasToBlob } from "@/lib/processors/image/canvas";
import { downloadBlob } from "@/lib/files/download";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function AudioWaveformEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [pcm, setPcm] = React.useState<Pcm | null>(null);
  const [err, setErr] = React.useState(""); const [busy, setBusy] = React.useState(false);
  const [zoom, setZoom] = React.useState(1);
  const [colour, setColour] = React.useState("#1f7a5c"); const [bg, setBg] = React.useState("#ffffff");
  const [style, setStyle] = React.useState<"wave" | "bars">("wave");
  const player = usePcmPlayer(pcm);
  React.useEffect(() => { setPcm(null); setErr(""); if (!files[0]) return; setBusy(true); decodeAudio(files[0]).then(setPcm).catch((e) => setErr(e.message)).finally(() => setBusy(false)); }, [files]);
  const exportPng = async () => {
    if (!pcm) return;
    const W = 2400, H = 400, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d")!; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = colour;
    const n = pcm.channels[0].length, step = n / W, mid = H / 2;
    if (style === "wave") for (let i = 0; i < W; i++) { let lo = 0, hi = 0; for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j += Math.max(1, Math.floor(step / 200))) for (const ch of pcm.channels) { lo = Math.min(lo, ch[j]); hi = Math.max(hi, ch[j]); } x.fillRect(i, mid - hi * mid, 1, Math.max(1, (hi - lo) * mid)); }
    else { const bars = 160, bw = W / bars; for (let b = 0; b < bars; b++) { let s = 0, k = 0; for (let j = Math.floor((b * n) / bars); j < Math.floor(((b + 1) * n) / bars); j += 64) { for (const ch of pcm.channels) { s += ch[j] * ch[j]; k++; } } const h = Math.min(1, Math.sqrt(s / Math.max(1, k)) * 3) * H * 0.9; x.beginPath(); x.roundRect(b * bw + bw * 0.15, mid - h / 2, bw * 0.7, Math.max(4, h), bw * 0.35); x.fill(); } }
    downloadBlob(await canvasToBlob(c, "image/png"), `${baseName(files[0].name)}-waveform.png`);
  };
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["audio"]} accept="audio/*" label="an audio file" />
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Decoding…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {pcm && (
        <>
          <div className="overflow-x-auto rounded-lg border border-border bg-surface p-3">
            <div style={{ width: `${zoom * 100}%` }}><Waveform pcm={pcm} playhead={player.pos} height={180} /></div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <Button variant="outline" onClick={() => (player.playing ? player.stop() : player.play(0))}>{player.playing ? <Pause /> : <Play />} {player.playing ? "Stop" : "Play"}</Button>
            <span className="text-sm text-fg-muted">{fmtTime(duration(pcm))}</span>
            <Slider className="w-48" label="Zoom" value={zoom} min={1} max={20} onChange={setZoom} format={(v) => `${v}×`} />
          </div>
          <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface p-4">
            <Segmented label="Image style" value={style} onChange={setStyle} options={[{ value: "wave", label: "Waveform" }, { value: "bars", label: "Bars" }]} />
            <ColourInput label="Colour" value={colour} onChange={setColour} className="w-44" />
            <ColourInput label="Background" value={bg} onChange={setBg} className="w-44" />
            <Button variant="primary" onClick={exportPng}><ImageDown /> Export PNG (2400×400)</Button>
          </div>
        </>
      )}
    </div>
  );
}
