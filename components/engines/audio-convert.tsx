"use client";
import * as React from "react";
import { Play } from "lucide-react";
import { decodeAudio, encode, resample, toChannels, MP3_RATES } from "@/lib/processors/audio/core";
import { FileDrop, FileList } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Label, Segmented, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { downloadAsZip } from "@/lib/files/download";
import { baseName, formatBytes } from "@/lib/files/format";
import type { FileKind } from "@/lib/validators/files";
import { cfg, type EngineProps } from "./types";

type Fmt = "mp3" | "wav" | "ogg";
const BITRATES = [64, 96, 128, 160, 192, 256, 320];

export default function AudioConvertEngine({ tool }: EngineProps) {
  const compress = cfg(tool, "compress", false);
  const accept = cfg(tool, "accept", "any");
  const [files, setFiles] = React.useState<File[]>([]);
  const [fmt, setFmt] = React.useState<Fmt>(cfg(tool, "format", "mp3") as Fmt);
  const [bitrate, setBitrate] = React.useState(compress ? 96 : 192);
  const [quality, setQuality] = React.useState(compress ? 3 : 5);
  const [rate, setRate] = React.useState<number | "keep">("keep");
  const [ch, setCh] = React.useState<"keep" | "1" | "2">(compress ? "1" : "keep");
  const [bits, setBits] = React.useState<16 | 24>(16);
  const job = useJob<{ ok: { name: string; blob: Blob; size: number }[]; failed: string[] }>();
  const fixed = tool.slug !== "audio-converter" && !compress;
  const run = () => job.run(async ({ progress, signal }) => {
    const ok = [], failed: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        progress(i / files.length, `Decoding ${f.name}`);
        let p = await decodeAudio(f);
        if (ch !== "keep") p = toChannels(p, Number(ch) as 1 | 2);
        if (rate !== "keep") p = resample(p, rate);
        const blob = await encode(p, fmt, { bitrate, quality, bits }, (x) => progress((i + x) / files.length, `Encoding ${f.name} (${Math.round(x * 100)}%)`), signal);
        ok.push({ name: `${baseName(f.name)}${compress ? "-compressed" : ""}.${fmt}`, blob, size: f.size });
      } catch (e) { if (signal.aborted) throw e; failed.push(`${f.name}: ${errorMessage(e)}`); }
    }
    return { ok, failed };
  });
  const res = job.state.status === "done" ? job.state.result : null;
  const kinds: FileKind[] = ["audio"];
  const acceptAttr = accept === "mp3" ? ".mp3,audio/mpeg" : accept === "wav" ? ".wav,audio/wav" : "audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a,.aac,.flac,.webm";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={kinds} accept={acceptAttr} label="audio files" multiple hideList />
      {files.length > 0 && <FileList files={files} onRemove={(i) => setFiles((f) => f.filter((_, j) => j !== i))} onClear={() => setFiles([])} />}
      {files.length > 0 && (
        <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          {!fixed && <Segmented label="Output format" value={fmt} onChange={setFmt} options={[{ value: "mp3", label: "MP3" }, { value: "ogg", label: "OGG" }, { value: "wav", label: "WAV" }]} className="self-end" />}
          {fmt === "mp3" && <div className="space-y-1.5"><Label htmlFor="ac-b">Bitrate</Label><Select id="ac-b" value={bitrate} onChange={(e) => setBitrate(+e.target.value)}>{BITRATES.map((b) => <option key={b} value={b}>{b} kbps{b === 128 ? " (standard)" : b === 64 ? " (voice)" : b === 320 ? " (max)" : ""}</option>)}</Select></div>}
          {fmt === "ogg" && <div className="space-y-1.5"><Label htmlFor="ac-q">Quality</Label><Select id="ac-q" value={quality} onChange={(e) => setQuality(+e.target.value)}>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((q) => <option key={q} value={q}>q{q} (~{[64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 500][q]} kbps)</option>)}</Select></div>}
          {fmt === "wav" && <Segmented label="Bit depth" value={String(bits) as "16" | "24"} onChange={(v) => setBits(+v as 16 | 24)} options={[{ value: "16", label: "16-bit" }, { value: "24", label: "24-bit" }]} className="self-end" />}
          <div className="space-y-1.5"><Label htmlFor="ac-r">Sample rate</Label><Select id="ac-r" value={rate} onChange={(e) => setRate(e.target.value === "keep" ? "keep" : +e.target.value)}><option value="keep">44.1 kHz (default)</option>{MP3_RATES.filter((r) => r >= 16000 && r !== 44100).map((r) => <option key={r} value={r}>{r / 1000} kHz</option>)}</Select></div>
          <Segmented label="Channels" value={ch} onChange={setCh} options={[{ value: "keep", label: "Keep" }, { value: "1", label: "Mono" }, { value: "2", label: "Stereo" }]} className="self-end" />
          <div className="sm:col-span-full"><Button variant="primary" onClick={run} disabled={job.running}><Play /> {compress ? "Compress" : "Convert"} {files.length > 1 ? `${files.length} files` : ""}</Button></div>
          <JobStatus state={job.state} onCancel={job.cancel} className="sm:col-span-full" />
        </div>
      )}
      {res?.failed.length ? <Alert tone="warning" title="Some files failed">{res.failed.map((f) => <p key={f}>{f}</p>)}</Alert> : null}
      {res && res.ok.length > 1 && <Button onClick={() => downloadAsZip(res.ok, "converted-audio.zip")}>Download all as ZIP</Button>}
      {res?.ok.map((r) => <ResultCard key={r.name} name={r.name} blob={r.blob} originalSize={r.size} />)}
      {compress && res && <p className="text-xs text-fg-muted">Total: {formatBytes(res.ok.reduce((s, r) => s + r.size, 0))} → {formatBytes(res.ok.reduce((s, r) => s + r.blob.size, 0))}. Re-encoding a lossy file at a lower bitrate always loses some quality.</p>}
      <p className="text-xs text-fg-muted">Files are decoded by your browser at 44.1 kHz. Tags and cover art are not copied to the new file.</p>
    </div>
  );
}
