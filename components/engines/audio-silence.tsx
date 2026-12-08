"use client";
import * as React from "react";
import { decodeAudio, duration, encode, fmtTime, type Pcm } from "@/lib/processors/audio/core";
import { findSilence, removeSegments } from "@/lib/processors/audio/edit";
import { FileDrop } from "@/components/upload/file-drop";
import { Waveform } from "@/components/audio/waveform";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Stat } from "@/components/ui/panel";
import { DownloadButton, JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { toCsv } from "@/lib/processors/data/csv";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function AudioSilenceEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [pcm, setPcm] = React.useState<Pcm | null>(null);
  const [err, setErr] = React.useState(""); const [busy, setBusy] = React.useState(false);
  const [thr, setThr] = React.useState(-45); const [min, setMin] = React.useState(0.5); const [keep, setKeep] = React.useState(0.2);
  const [fmt, setFmt] = React.useState<"wav" | "mp3">("mp3");
  const job = useJob<{ blob: Blob; len: number }>();
  React.useEffect(() => { setPcm(null); setErr(""); job.reset(); if (!files[0]) return; setBusy(true); decodeAudio(files[0]).then(setPcm).catch((e) => setErr(e.message)).finally(() => setBusy(false)); }, [files]); // eslint-disable-line react-hooks/exhaustive-deps
  const segs = React.useMemo(() => (pcm ? findSilence(pcm, thr, min) : []), [pcm, thr, min]);
  const total = segs.reduce((s, x) => s + x.end - x.start, 0);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["audio"]} accept="audio/*" label="an audio file" />
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Decoding…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {pcm && files[0] && (
        <>
          <Waveform pcm={pcm} marks={segs} />
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-3">
            <Slider label="Silence threshold" value={thr} min={-80} max={-10} onChange={setThr} format={(v) => `${v} dBFS`} />
            <Slider label="Minimum length" value={min} min={0.1} max={5} step={0.1} onChange={setMin} format={(v) => `${v.toFixed(1)} s`} />
            <Slider label="Keep at each cut" value={keep} min={0} max={1} step={0.05} onChange={setKeep} format={(v) => `${v.toFixed(2)} s`} />
          </div>
          <div className="grid gap-2 sm:grid-cols-3"><Stat label="Silent passages" value={segs.length} /><Stat label="Total silence" value={fmtTime(total)} /><Stat label="Length without silence" value={fmtTime(duration(pcm) - total + segs.length * keep)} /></div>
          {segs.length > 0 && (
            <>
              <div className="max-h-56 overflow-auto rounded-lg border border-border"><table className="w-full text-sm tabular-nums"><thead className="sticky top-0 bg-surface-2 text-left text-xs text-fg-muted"><tr><th className="px-3 py-1.5">#</th><th className="px-3">Start</th><th className="px-3">End</th><th className="px-3">Length</th></tr></thead><tbody className="divide-y divide-border">{segs.map((s, i) => <tr key={i}><td className="px-3 py-1">{i + 1}</td><td className="px-3">{fmtTime(s.start)}</td><td className="px-3">{fmtTime(s.end)}</td><td className="px-3">{(s.end - s.start).toFixed(2)} s</td></tr>)}</tbody></table></div>
              <div className="flex flex-wrap items-end gap-3">
                <DownloadButton variant="outline" size="sm" filename={`${baseName(files[0].name)}-silence.csv`} mime="text/csv" label="Download CSV" text={toCsv({ headers: ["start_s", "end_s", "length_s"], rows: segs.map((s) => [s.start.toFixed(3), s.end.toFixed(3), (s.end - s.start).toFixed(3)]) })} />
                <Segmented size="sm" label="Format" value={fmt} onChange={setFmt} options={[{ value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }]} />
                <Button variant="primary" onClick={() => job.run(async ({ progress, signal }) => { const p = removeSegments(pcm, segs, keep); return { blob: await encode(p, fmt, { bitrate: 192 }, (x) => progress(x, "Encoding"), signal), len: duration(p) }; })} disabled={job.running}>Remove silence</Button>
              </div>
            </>
          )}
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name={`${baseName(files[0].name)}-trimmed.${fmt}`} blob={job.state.result.blob} originalSize={files[0].size} extra={<p className="text-xs text-fg-muted">New length {fmtTime(job.state.result.len)}</p>} />}
        </>
      )}
    </div>
  );
}
