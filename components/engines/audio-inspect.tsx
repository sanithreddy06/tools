"use client";
import * as React from "react";
import { decodeAudio, duration, db, fmtDb, fmtTime, peak, rms } from "@/lib/processors/audio/core";
import { parseAudio, type AudioInfo } from "@/lib/processors/audio/tags";
import { FileDrop } from "@/components/upload/file-drop";
import { KeyValue } from "@/components/ui/panel";
import { Alert, Spinner } from "@/components/ui/feedback";
import { DownloadButton, Section } from "@/components/tools/common";
import { baseName, formatBytes } from "@/lib/files/format";
import { useObjectUrl } from "@/hooks/use-object-url";
import { useAsync } from "@/hooks/use-async";
import { errorMessage } from "@/hooks/use-job";
import { cfg, type EngineProps } from "./types";

export default function AudioInspectEngine({ tool }: EngineProps) {
  const full = cfg(tool, "mode", "metadata") === "inspect";
  const [files, setFiles] = React.useState<File[]>([]);
  const f = files[0];
  const infoRes = useAsync(f ? async () => {
    const head = new Uint8Array(await f.slice(0, Math.min(f.size, 8 * 1024 * 1024)).arrayBuffer());
    const tail = f.size > head.length ? new Uint8Array(await f.slice(f.size - 128).arrayBuffer()) : null;
    let merged = head;
    if (tail) { merged = new Uint8Array(head.length + 128); merged.set(head); merged.set(tail, head.length); }
    return parseAudio(tail ? merged : head, f.size);
  } : null, [f]);
  const statsRes = useAsync(f && full ? async (): Promise<[string, string][]> => {
    const p = await decodeAudio(f);
    const d = duration(p), pk = peak(p), r = rms(p);
    return [["Duration", `${fmtTime(d)} (${d.toFixed(2)} s)`], ["Decoded channels", String(p.channels.length)], ["Average bitrate", `${Math.round((f.size * 8) / d / 1000)} kbps`], ["Peak level", fmtDb(db(pk))], ["RMS level", fmtDb(db(r))], ["Crest factor", `${(db(pk) - db(r)).toFixed(1)} dB`], ["Clipped samples", String(p.channels.reduce((s, c) => s + c.filter((v) => Math.abs(v) >= 0.999).length, 0))]];
  } : null, [f, full]);
  const info: AudioInfo | null = infoRes.value ?? null;
  const stats = statsRes.value ?? null, busy = statsRes.loading;
  const err = statsRes.error ? errorMessage(statsRes.error) : infoRes.error ? errorMessage(infoRes.error) : "";
  const cover = React.useMemo(() => (info?.cover ? new Blob([info.cover.data as BlobPart], { type: info.cover.mime }) : null), [info]);
  const coverUrl = useObjectUrl(cover);
  const json = info ? JSON.stringify({ file: files[0]?.name, size: files[0]?.size, format: info.format, details: Object.fromEntries(info.details), tags: Object.fromEntries(info.tags), stats: stats ? Object.fromEntries(stats) : undefined }, null, 2) : "";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["audio"]} accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.opus,.aac" label="an audio file" />
      {err && <Alert tone="warning">{err}</Alert>}
      {info && files[0] && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <Section title="File"><KeyValue rows={[["Name", files[0].name], ["Size", formatBytes(files[0].size)], ["Format", info.format], ...info.details]} /></Section>
            {full && (busy ? <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Analysing audio…</p> : stats && <Section title="Signal"><KeyValue rows={stats} /></Section>)}
          </div>
          <div className="space-y-4">
            {coverUrl && <Section title="Cover art"><img src={coverUrl} alt="Embedded cover art" className="max-h-64 rounded-md border border-border" />{cover && <DownloadButton size="sm" variant="outline" blob={cover} filename={`${baseName(files[0].name)}-cover.${info.cover!.mime.includes("png") ? "png" : "jpg"}`} label="Save cover" className="mt-2" />}</Section>}
            <Section title="Tags">{info.tags.length ? <KeyValue rows={info.tags} /> : <p className="text-sm text-fg-muted">No tags found.</p>}</Section>
            <DownloadButton size="sm" variant="outline" text={json} filename={`${baseName(files[0].name)}-info.json`} mime="application/json" label="Download JSON" />
          </div>
        </div>
      )}
    </div>
  );
}
