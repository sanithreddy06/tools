"use client";
import * as React from "react";
import { Pause, Play, Wand2 } from "lucide-react";
import { decodeAudio, duration, encode, fmtTime, peak, db, fmtDb, type Pcm } from "@/lib/processors/audio/core";
import { channels, cut, fade, gain, normalize, pitchShift, reverse, speed, trim, type ChannelOp } from "@/lib/processors/audio/edit";
import { FileDrop } from "@/components/upload/file-drop";
import { Waveform, usePcmPlayer } from "@/components/audio/waveform";
import { useDecodedAudio } from "@/components/audio/use-decoded";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented, Slider } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { NumField, num } from "@/components/tools/calc-bits";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { baseName } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

export default function AudioEditEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "trim");
  const [files, setFiles] = React.useState<File[]>([]);
  const dec = useDecodedAudio(files[0]);
  const pcm = dec.pcm, loading = dec.busy;
  const [actionErr, setErr] = React.useState("");
  const err = dec.err || actionErr;
  // The selection belongs to the decoded audio it was made on; new audio starts with a default range.
  const [selState, setSelState] = React.useState<{ pcm: Pcm | null; v: [number, number] | null }>({ pcm: null, v: null });
  const sel: [number, number] | null = pcm ? (selState.pcm === pcm ? selState.v : (() => { const d = duration(pcm); return [Math.min(d * 0.1, 5), Math.max(Math.min(d * 0.9, d - 1), d * 0.5)] as [number, number]; })()) : null;
  const setSel = (v: [number, number] | null) => setSelState({ pcm, v });
  const [cutMode, setCutMode] = React.useState<"keep" | "remove">("keep");
  const [dB, setDB] = React.useState(6);
  const [limit, setLimit] = React.useState(true);
  const [factor, setFactor] = React.useState(1.25);
  const [semi, setSemi] = React.useState(2);
  const [chOp, setChOp] = React.useState<ChannelOp>("mono");
  const [target, setTarget] = React.useState(-1);
  const [fi, setFi] = React.useState("2"); const [fo, setFo] = React.useState("3");
  const [curve, setCurve] = React.useState<"linear" | "exp">("linear");
  const [fmt, setFmt] = React.useState<"mp3" | "wav" | "ogg">("mp3");
  const [resultState, setResultState] = React.useState<{ key: string; src: Pcm | null; pcm: Pcm } | null>(null);
  const job = useJob<Blob>();
    // A preview is only valid for the exact options it was made with.
  const optsKey = JSON.stringify([sel, cutMode, dB, limit, factor, semi, chOp, target, fi, fo, curve, mode]);
  const result = resultState?.key === optsKey && resultState.src === pcm ? resultState.pcm : null;
  const setResult = (r: Pcm) => setResultState({ key: optsKey, src: pcm, pcm: r });
  const src = usePcmPlayer(pcm), out = usePcmPlayer(result);
  const dur = pcm ? duration(pcm) : 0;
  const apply = (): Pcm => {
    const p = pcm!;
    switch (mode) {
      case "trim": if (!sel || sel[1] - sel[0] < 0.01) throw new Error("Select a region on the waveform first."); return cutMode === "keep" ? trim(p, sel[0], sel[1]) : cut(p, sel[0], sel[1]);
      case "volume": return gain(p, dB, limit).pcm;
      case "speed": return speed(p, factor);
      case "pitch": return pitchShift(p, semi);
      case "channels": if (p.channels.length < 2 && (chOp === "swap" || chOp === "right" || chOp === "mono")) throw new Error("This file is already mono."); return channels(p, chOp);
      case "normalize": return normalize(p, target).pcm;
      case "fade": return fade(p, num(fi) || 0, num(fo) || 0, curve);
      case "reverse": return reverse(p);
    }
    return p;
  };
  const preview = () => { try { setErr(""); const r = apply(); setResult(r); void out.play(0); } catch (e) { setErr(errorMessage(e)); } };
  const exportIt = () => job.run(async ({ progress, signal }) => {
    const r = result ?? apply(); setResult(r);
    return encode(r, fmt, { bitrate: 192, quality: 6 }, (x) => progress(x, "Encoding"), signal);
  });
  const pk = pcm ? peak(pcm) : 0;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["audio"]} accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus,.webm" label="an audio file" />
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Decoding audio…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {pcm && (
        <>
          <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
            <Waveform pcm={pcm} selection={mode === "trim" ? sel : null} onSelect={mode === "trim" ? setSel : undefined} playhead={src.pos} />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Button size="sm" variant="outline" onClick={() => (src.playing ? src.stop() : src.play(mode === "trim" && sel ? sel[0] : 0, mode === "trim" && sel ? sel[1] : undefined))}>{src.playing ? <Pause /> : <Play />} {mode === "trim" ? "Play selection" : "Play original"}</Button>
              <span className="text-fg-muted">{fmtTime(dur)} · {pcm.channels.length === 1 ? "mono" : "stereo"} · peak {fmtDb(db(pk))}</span>
            </div>
          </div>
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
            {mode === "trim" && sel && (<>
              <NumField label="Start (seconds)" value={sel[0].toFixed(2)} onChange={(v) => setSel([Math.max(0, Math.min(num(v) || 0, sel[1])), sel[1]])} hint={fmtTime(sel[0])} />
              <NumField label="End (seconds)" value={sel[1].toFixed(2)} onChange={(v) => setSel([sel[0], Math.min(dur, Math.max(num(v) || 0, sel[0]))])} hint={`${fmtTime(sel[1])} · length ${fmtTime(sel[1] - sel[0])}`} />
              <Segmented label="Action" value={cutMode} onChange={setCutMode} options={[{ value: "keep", label: "Keep selection" }, { value: "remove", label: "Remove selection" }]} className="self-end" />
              <p className="text-xs text-fg-muted sm:col-span-full">Drag across the waveform to select.</p>
            </>)}
            {mode === "volume" && (<><Slider label="Gain" value={dB} min={-30} max={30} step={0.5} onChange={setDB} format={(v) => `${v > 0 ? "+" : ""}${v} dB`} /><Checkbox label="Soft-limit to prevent clipping" checked={limit} onChange={setLimit} />{db(pk) + dB > 0 && <p className="text-xs text-warning sm:col-span-full">This gain pushes peaks above 0 dBFS by {(db(pk) + dB).toFixed(1)} dB{limit ? "; the limiter will round them off" : " and will clip"}.</p>}</>)}
            {mode === "speed" && <><Slider label="Speed" value={factor} min={0.25} max={4} step={0.05} onChange={setFactor} format={(v) => `${v.toFixed(2)}×`} /><p className="text-xs text-fg-muted">New length {fmtTime(dur / factor)}. Pitch changes with speed; use the pitch changer to change key alone, or the playback speed tool to listen faster without changing the file.</p></>}
            {mode === "pitch" && <Slider label="Pitch" value={semi} min={-12} max={12} step={1} onChange={setSemi} format={(v) => `${v > 0 ? "+" : ""}${v} semitones`} />}
            {mode === "channels" && <Segmented label="Channel operation" value={chOp} onChange={setChOp} options={[{ value: "mono", label: "Stereo → mono" }, { value: "stereo", label: "Mono → stereo" }, { value: "swap", label: "Swap L/R" }, { value: "left", label: "Left only" }, { value: "right", label: "Right only" }]} className="sm:col-span-full" />}
            {mode === "normalize" && <><Slider label="Target peak" value={target} min={-12} max={0} step={0.1} onChange={setTarget} format={(v) => `${v} dBFS`} /><p className="text-xs text-fg-muted">Current peak {fmtDb(db(pk))}; gain applied: {(target - db(pk)).toFixed(1)} dB. This is peak normalisation, not loudness (LUFS) normalisation.</p></>}
            {mode === "fade" && <><NumField label="Fade in (seconds)" value={fi} onChange={setFi} /><NumField label="Fade out (seconds)" value={fo} onChange={setFo} /><Segmented label="Curve" value={curve} onChange={setCurve} options={[{ value: "linear", label: "Linear" }, { value: "exp", label: "Smooth" }]} className="self-end" /></>}
            {mode === "reverse" && <p className="text-sm text-fg-muted">The whole file will be reversed.</p>}
            <Segmented label="Export as" value={fmt} onChange={setFmt} options={[{ value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }, { value: "ogg", label: "OGG" }]} className="self-end" />
            <div className="flex flex-wrap gap-2 sm:col-span-full">
              <Button variant="outline" onClick={() => (out.playing ? out.stop() : preview())}>{out.playing ? <Pause /> : <Wand2 />} {out.playing ? "Stop" : "Preview result"}</Button>
              <Button variant="primary" onClick={exportIt} disabled={job.running}>Export</Button>
            </div>
            <JobStatus state={job.state} onCancel={job.cancel} className="sm:col-span-full" />
          </div>
          {job.state.status === "done" && files[0] && <ResultCard name={`${baseName(files[0].name)}-${mode}.${fmt}`} blob={job.state.result} originalSize={files[0].size} />}
        </>
      )}
    </div>
  );
}
