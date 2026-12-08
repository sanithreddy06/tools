"use client";
import * as React from "react";
import { Combine } from "lucide-react";
import { decodeAudio, encode, fmtTime, duration } from "@/lib/processors/audio/core";
import { concat } from "@/lib/processors/audio/edit";
import { FileDrop } from "@/components/upload/file-drop";
import { SortableFiles } from "@/components/upload/sortable-files";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/field";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import type { EngineProps } from "./types";

export default function AudioMergeEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [join, setJoin] = React.useState<"none" | "gap" | "xfade">("none");
  const [sec, setSec] = React.useState(1);
  const [fmt, setFmt] = React.useState<"mp3" | "wav" | "ogg">("mp3");
  const job = useJob<{ blob: Blob; len: number }>();
  const run = () => job.run(async ({ progress, signal }) => {
    const parts = [];
    for (let i = 0; i < files.length; i++) { progress(i / files.length / 2, `Decoding ${files[i].name}`); parts.push(await decodeAudio(files[i])); }
    const p = concat(parts, join === "gap" ? sec : 0, join === "xfade" ? sec : 0);
    const blob = await encode(p, fmt, { bitrate: 192, quality: 6 }, (x) => progress(0.5 + x / 2, "Encoding"), signal);
    return { blob, len: duration(p) };
  });
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["audio"]} accept="audio/*" label="audio files" multiple hideList />
      {files.length > 0 && (
        <>
          <SortableFiles files={files} onChange={setFiles} />
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-3">
            <Segmented label="Join" value={join} onChange={setJoin} options={[{ value: "none", label: "Back to back" }, { value: "gap", label: "Silence gap" }, { value: "xfade", label: "Crossfade" }]} className="self-end" />
            {join !== "none" && <Slider label={join === "gap" ? "Gap" : "Crossfade"} value={sec} min={0.1} max={10} step={0.1} onChange={setSec} format={(v) => `${v.toFixed(1)} s`} />}
            <Segmented label="Output" value={fmt} onChange={setFmt} options={[{ value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }, { value: "ogg", label: "OGG" }]} className="self-end" />
            <div className="sm:col-span-3"><Button variant="primary" onClick={run} disabled={files.length < 2 || job.running}><Combine /> Merge {files.length} files</Button></div>
            <JobStatus state={job.state} onCancel={job.cancel} className="sm:col-span-3" />
          </div>
          {job.state.status === "done" && <ResultCard name={`merged.${fmt}`} blob={job.state.result.blob} extra={<p className="text-xs text-fg-muted">Length {fmtTime(job.state.result.len)}</p>} />}
          <p className="text-xs text-fg-muted">All files are decoded to 44.1 kHz; mono files are upmixed when mixed with stereo ones. Long merges use a lot of memory (about 10 MB per minute of stereo audio).</p>
        </>
      )}
    </div>
  );
}
