"use client";
import * as React from "react";
import { Download, FolderOpen, Lock } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { JobStatus } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { openArchive, ArchivePasswordError, type Archive, type ArchiveEntry } from "@/lib/processors/archive/read";
import { createZip } from "@/lib/processors/archive/zip";
import { LIMITS } from "@/lib/processors/archive/safety";
import { downloadBlob } from "@/lib/files/download";
import { baseName, formatBytes, sanitizeFilename } from "@/lib/files/format";
import type { FileKind } from "@/lib/validators/files";
import { cfg, type EngineProps } from "./types";

const KINDS: Record<string, FileKind[]> = { zip: ["zip"], tar: ["tar", "gzip"], gzip: ["gzip"], any: ["archive", "zip", "tar", "gzip"] };
const ACCEPT: Record<string, string> = { zip: ".zip,application/zip", tar: ".tar,.tgz,.tar.gz,.gz", gzip: ".gz,.gzip,.tgz", any: ".zip,.tar,.tgz,.gz,.gzip,.jar,.epub,.docx,.xlsx,.pptx,.odt" };

export default function ArchiveExtractEngine({ tool }: EngineProps) {
  const accept = cfg(tool, "accept", "any");
  const viewOnly = cfg(tool, "view", false);
  const wantPassword = cfg(tool, "password", false);
  const [files, setFiles] = React.useState<File[]>([]);
  const [arc, setArc] = React.useState<Archive | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [pw, setPw] = React.useState("");
  const [pwErr, setPwErr] = React.useState("");
  const [sel, setSel] = React.useState<Set<number>>(new Set());
  const [filter, setFilter] = React.useState("");
  const job = useJob<{ name: string; blob: Blob }>();

  React.useEffect(() => {
    let live = true;
    setArc(null); setErr(""); setSel(new Set()); setPwErr(""); job.reset();
    const f = files[0];
    if (!f) return;
    setLoading(true);
    let opened: Archive | null = null;
    openArchive(f)
      .then((a) => { opened = a; if (live) { setArc(a); setSel(new Set(a.entries.map((e, i) => (e.dir ? -1 : i)).filter((i) => i >= 0))); } })
      .catch((e) => live && setErr(errorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => { live = false; opened?.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const fileEntries = arc ? arc.entries.map((e, i) => ({ e, i })).filter(({ e }) => !e.dir) : [];
  const shown = filter ? fileEntries.filter(({ e }) => e.path.toLowerCase().includes(filter.toLowerCase())) : fileEntries;
  const chosen = fileEntries.filter(({ i }) => sel.has(i));
  const chosenSize = chosen.reduce((s, { e }) => s + e.size, 0);
  const tooBig = chosenSize > LIMITS.maxTotalUncompressed;
  const needsPw = !!arc?.encrypted;

  const readOne = async (e: ArchiveEntry, signal?: AbortSignal, onProgress?: (d: number, t: number) => void) => {
    try { const b = await e.read({ password: pw || undefined, signal, onProgress }); setPwErr(""); return b; }
    catch (x) { if (x instanceof ArchivePasswordError) setPwErr(x.message); throw x; }
  };
  const saveOne = (e: ArchiveEntry) => job.run(async ({ signal, progress }) => {
    const blob = await readOne(e, signal, (d, t) => progress(t ? d / t : null));
    const name = sanitizeFilename(e.safePath.split("/").pop() || "file");
    downloadBlob(blob, name);
    return { name, blob };
  });
  const saveAll = () => job.run(async ({ signal, progress }) => {
    const out: { path: string; data: Blob }[] = [];
    let done = 0;
    for (const { e } of chosen) {
      progress(chosenSize ? done / chosenSize : null, `Extracting ${e.safePath}`);
      out.push({ path: e.safePath, data: await readOne(e, signal) });
      done += e.size;
    }
    if (out.length === 1) { const name = sanitizeFilename(out[0].path.split("/").pop() || "file"); downloadBlob(out[0].data, name); return { name, blob: out[0].data }; }
    progress(null, "Packing into a ZIP");
    const blob = await createZip(out, { level: 0, signal });
    const name = `${sanitizeFilename(baseName(baseName(files[0].name)))}-extracted.zip`;
    downloadBlob(blob, name);
    return { name, blob };
  });

  const toggleAll = (on: boolean) => setSel(on ? new Set(shown.map(({ i }) => i)) : new Set());

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={KINDS[accept] ?? KINDS.any} accept={ACCEPT[accept] ?? ACCEPT.any} label={accept === "any" ? "a ZIP, TAR or GZIP archive" : `a ${accept.toUpperCase()} archive`} />
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Reading archive…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {arc && (
        <div className="space-y-4">
          <p className="text-sm text-fg-muted">{arc.format} · {fileEntries.length.toLocaleString()} file{fileEntries.length === 1 ? "" : "s"} · {formatBytes(fileEntries.reduce((s, { e }) => s + e.size, 0))} uncompressed{arc.encrypted && " · encrypted"}</p>
          {arc.problems.map((p) => <Alert key={p} tone="danger">{p}</Alert>)}
          {arc.warnings.map((p) => <Alert key={p} tone="warning">{p}</Alert>)}
          {needsPw && (
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface p-4">
              <Field label={<span className="inline-flex items-center gap-1"><Lock className="size-3.5" /> Archive password</span>} className="min-w-60 flex-1"><Input type="password" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
              {pwErr && <p className="w-full text-sm text-danger">{pwErr}</p>}
            </div>
          )}
          {!needsPw && wantPassword && <Alert tone="info">This archive isn&apos;t encrypted, so no password is needed.</Alert>}
          {fileEntries.length > 0 && (
            <div className="rounded-lg border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
                <Input className="max-w-xs" placeholder="Filter by name" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter files" />
                {!viewOnly && <>
                  <Button size="sm" variant="ghost" onClick={() => toggleAll(true)}>Select all</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleAll(false)}>Select none</Button>
                  <span className="ml-auto text-sm text-fg-muted">{chosen.length} selected · {formatBytes(chosenSize)}</span>
                </>}
              </div>
              <div className="max-h-[28rem] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-xs text-fg-muted"><tr>{!viewOnly && <th className="w-8 p-2" />}<th className="p-2">Name</th><th className="p-2 text-right">Size</th><th className="hidden p-2 text-right sm:table-cell">Packed</th><th className="hidden p-2 md:table-cell">Modified</th><th className="w-10 p-2" /></tr></thead>
                  <tbody>
                    {shown.slice(0, 2000).map(({ e, i }) => (
                      <tr key={i} className="border-t border-border">
                        {!viewOnly && <td className="p-2"><input type="checkbox" className="size-4" aria-label={`Select ${e.path}`} checked={sel.has(i)} onChange={(ev) => setSel((s) => { const n = new Set(s); if (ev.target.checked) n.add(i); else n.delete(i); return n; })} /></td>}
                        <td className="max-w-0 truncate p-2 font-mono text-xs" title={e.path}>{e.encrypted && <Lock className="mr-1 inline size-3" />}{e.safePath || e.path}</td>
                        <td className="p-2 text-right tabular-nums">{formatBytes(e.size)}</td>
                        <td className="hidden p-2 text-right tabular-nums text-fg-muted sm:table-cell">{formatBytes(e.compressed)}</td>
                        <td className="hidden p-2 text-fg-muted md:table-cell">{e.date && !isNaN(+e.date) ? e.date.toLocaleString() : ""}</td>
                        <td className="p-2"><Button size="icon-sm" variant="ghost" aria-label={`Download ${e.path}`} disabled={job.running || e.size > LIMITS.maxEntryUncompressed} onClick={() => saveOne(e)}><Download /></Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {shown.length > 2000 && <p className="p-3 text-sm text-fg-muted">Showing the first 2,000 matches. Use the filter to narrow the list.</p>}
              </div>
            </div>
          )}
          {!viewOnly && fileEntries.length > 0 && (
            <div className="space-y-2">
              <Button variant="primary" onClick={saveAll} disabled={!chosen.length || tooBig || job.running || (needsPw && !pw)}><FolderOpen /> {chosen.length > 1 ? `Extract ${chosen.length} files as ZIP` : "Extract file"}</Button>
              {tooBig && <p className="text-sm text-danger">The selection is over the {LIMITS.maxTotalUncompressed / 1024 ** 3} GB in-browser limit. Select fewer files.</p>}
              <p className="text-xs text-fg-muted">Browsers can&apos;t write folders directly, so several files are saved as one uncompressed ZIP with safe paths. Use the per-file buttons to save single files.</p>
            </div>
          )}
          <JobStatus state={job.state} onCancel={job.cancel} />
        </div>
      )}
    </div>
  );
}
