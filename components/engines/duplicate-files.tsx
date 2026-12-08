"use client";
import * as React from "react";
import { Search } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { Stat } from "@/components/ui/panel";
import { DownloadButton, JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { hashFile } from "@/lib/workers/run-hash";
import { formatBytes } from "@/lib/files/format";
import { toCsv } from "@/lib/processors/data/csv";
import type { EngineProps } from "./types";

const relPath = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
interface Group { hash: string; size: number; files: File[] }

export default function DuplicateFilesEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [skipEmpty, setSkipEmpty] = React.useState(true);
  const job = useJob<{ groups: Group[]; hashed: number }>();
  React.useEffect(() => { job.reset(); }, [files]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => job.run(async ({ signal, progress }) => {
    // Only files that share a size can be identical, so hash just those.
    const bySize = new Map<number, File[]>();
    for (const f of files) { if (skipEmpty && f.size === 0) continue; const a = bySize.get(f.size) ?? []; a.push(f); bySize.set(f.size, a); }
    const candidates = [...bySize.values()].filter((a) => a.length > 1).flat();
    const total = candidates.reduce((s, f) => s + f.size, 0);
    let done = 0;
    const byHash = new Map<string, Group>();
    for (const f of candidates) {
      const h = (await hashFile(f, ["SHA-256"], { signal, onProgress: (d) => progress(total ? (done + d) / total : null, `Hashing ${relPath(f)}`) }))["SHA-256"]!;
      done += f.size;
      const g = byHash.get(h) ?? { hash: h, size: f.size, files: [] };
      g.files.push(f); byHash.set(h, g);
    }
    return { groups: [...byHash.values()].filter((g) => g.files.length > 1).sort((a, b) => b.size * (b.files.length - 1) - a.size * (a.files.length - 1)), hashed: candidates.length };
  });
  const res = job.state.status === "done" ? job.state.result : null;
  const wasted = res?.groups.reduce((s, g) => s + g.size * (g.files.length - 1), 0) ?? 0;
  const csv = res ? toCsv({ headers: ["group", "sha256", "bytes", "path", "keep"], rows: res.groups.flatMap((g, i) => g.files.map((f, k) => [String(i + 1), g.hash, String(g.size), relPath(f), k === 0 ? "keep" : "duplicate"])) }) : "";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} multiple directory label="a folder or many files" hideList warnAbove={Infinity} />
      {files.length > 0 && (
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" onClick={run} disabled={job.running || files.length < 2}><Search /> Find duplicates in {files.length.toLocaleString()} files</Button>
          <Checkbox label="Ignore empty files" checked={skipEmpty} onChange={setSkipEmpty} />
        </div>
      )}
      <JobStatus state={job.state} onCancel={job.cancel} />
      {res && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Files scanned" value={files.length.toLocaleString()} /><Stat label="Hashed" value={res.hashed.toLocaleString()} hint="same-size files only" />
            <Stat label="Duplicate groups" value={res.groups.length.toLocaleString()} /><Stat label="Space used by copies" value={formatBytes(wasted)} />
          </div>
          {res.groups.length === 0 ? <Alert tone="success">No duplicate files found. Every file&apos;s content is unique.</Alert> : (
            <>
              <div className="max-h-[32rem] space-y-3 overflow-auto">
                {res.groups.slice(0, 500).map((g) => (
                  <div key={g.hash} className="rounded-lg border border-border bg-surface p-3">
                    <p className="mb-1 text-sm"><b>{g.files.length} identical files</b> · {formatBytes(g.size)} each <code className="ml-1 font-mono text-[11px] text-fg-subtle">{g.hash.slice(0, 16)}…</code></p>
                    <ul className="space-y-0.5 font-mono text-xs">{g.files.map((f, i) => <li key={i} className={i ? "text-fg-muted" : ""}>{relPath(f)}{i === 0 && <span className="ml-2 font-sans text-[11px] text-success">first copy</span>}</li>)}</ul>
                  </div>
                ))}
              </div>
              <DownloadButton text={csv} filename="duplicates.csv" mime="text/csv" variant="outline" label="Download list (CSV)" />
              <p className="text-xs text-fg-muted">Web pages can&apos;t delete files on your device. Use the list to remove copies yourself. Files are matched by SHA-256 of their full contents, so names and dates don&apos;t matter.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
