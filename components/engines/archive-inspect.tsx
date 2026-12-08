"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { Alert, Spinner } from "@/components/ui/feedback";
import { KeyValue, Stat } from "@/components/ui/panel";
import { Section } from "@/components/tools/common";
import { errorMessage } from "@/hooks/use-job";
import { detectType, type Detected } from "@/lib/files/signature";
import { openArchive, type Archive } from "@/lib/processors/archive/read";
import { extensionOf, formatBytes } from "@/lib/files/format";
import type { EngineProps } from "./types";

interface Report { det: Detected | null; arc: Archive | null; err: string; extMismatch: boolean }

export default function ArchiveInspectEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [rep, setRep] = React.useState<Report | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    setRep(null);
    const f = files[0];
    if (!f) return;
    setLoading(true);
    (async () => {
      const head = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
      const det = detectType(head);
      const ext = extensionOf(f.name);
      const extMismatch = !!det && !!ext && !det.extensions.includes(ext) && !(det.id === "gzip" && /tar\.gz$/i.test(f.name));
      let arc: Archive | null = null, err = "";
      try { arc = await openArchive(f); } catch (e) { err = errorMessage(e); }
      if (live) setRep({ det, arc, err, extMismatch });
      arc?.close();
    })().finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [files]);

  const arc = rep?.arc;
  const fileEntries = arc?.entries.filter((e) => !e.dir) ?? [];
  const unpacked = fileEntries.reduce((s, e) => s + e.size, 0);
  const packed = fileEntries.reduce((s, e) => s + e.compressed, 0);
  const exts = new Map<string, { n: number; size: number }>();
  for (const e of fileEntries) { const x = extensionOf(e.path) || "(none)"; const v = exts.get(x) ?? { n: 0, size: 0 }; v.n++; v.size += e.size; exts.set(x, v); }
  const topExt = [...exts.entries()].sort((a, b) => b[1].size - a[1].size).slice(0, 12);
  const largest = [...fileEntries].sort((a, b) => b.size - a.size).slice(0, 10);
  const dates = fileEntries.map((e) => e.date).filter((d): d is Date => !!d && !isNaN(+d)).sort((a, b) => +a - +b);
  const depth = Math.max(0, ...fileEntries.map((e) => e.safePath.split("/").length - 1));
  const risky = fileEntries.filter((e) => /\.(exe|msi|bat|cmd|com|scr|ps1|vbs|js|jar|apk|dll|lnk|sh|app|dmg|hta)$/i.test(e.path));

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} label="an archive file" />
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Inspecting…</p>}
      {rep && (
        <div className="space-y-5">
          <KeyValue rows={[
            ["Detected format", rep.det ? `${rep.det.label} (${rep.det.mime})` : "Unknown — no recognised signature"],
            ["Container", arc?.format ?? "—"],
            ["File size", formatBytes(files[0].size)],
            ["Signature bytes", rep.det?.signature ? <code key="s" className="font-mono text-xs">{rep.det.signature}</code> : "—"],
            ["Extension matches content", rep.det ? (rep.extMismatch ? `No — .${extensionOf(files[0].name)} but content is ${rep.det.label}` : "Yes") : "—"],
            ["Encryption", arc ? (arc.encrypted ? `Yes (${fileEntries.filter((e) => e.encrypted).length} encrypted entries)` : "None") : "—"],
          ]} />
          {rep.err && <Alert tone={rep.det?.family === "archive" ? "warning" : "info"}>{rep.err}</Alert>}
          {arc && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Files" value={fileEntries.length.toLocaleString()} hint={`${(arc.entries.length - fileEntries.length).toLocaleString()} folders`} />
                <Stat label="Uncompressed" value={formatBytes(unpacked)} />
                <Stat label="Compression" value={unpacked && packed < unpacked ? `${((1 - packed / unpacked) * 100).toFixed(1)}%` : "—"} hint={packed < unpacked ? `ratio ${(unpacked / Math.max(1, packed)).toFixed(1)}:1` : "stored"} />
                <Stat label="Deepest folder" value={depth} hint="levels" />
              </div>
              {arc.problems.map((p) => <Alert key={p} tone="danger">{p}</Alert>)}
              {arc.warnings.map((p) => <Alert key={p} tone="warning">{p}</Alert>)}
              {risky.length > 0 && <Alert tone="warning">Contains {risky.length} executable or script file{risky.length === 1 ? "" : "s"} (for example {risky.slice(0, 3).map((r) => r.safePath).join(", ")}). Only run them if you trust the source.</Alert>}
              {!arc.problems.length && !arc.warnings.length && <Alert tone="success">No unsafe paths, size limits or decompression-bomb patterns found.</Alert>}
              <div className="grid gap-5 lg:grid-cols-2">
                <Section title="By file type">
                  <KeyValue rows={topExt.map(([x, v]) => [`.${x}`.replace(".(none)", "(no extension)"), `${v.n.toLocaleString()} · ${formatBytes(v.size)}`])} />
                </Section>
                <Section title="Largest files">
                  <KeyValue rows={largest.map((e) => [<span key="n" className="font-mono text-xs break-all">{e.safePath}</span>, formatBytes(e.size)])} />
                </Section>
              </div>
              {dates.length > 0 && <p className="text-sm text-fg-muted">Timestamps range from {dates[0].toLocaleDateString()} to {dates[dates.length - 1].toLocaleDateString()}.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
