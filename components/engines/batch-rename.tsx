"use client";
import * as React from "react";
import { FileArchive } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { SortableFiles } from "@/components/upload/sortable-files";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { computeNames, DEFAULT_RULE, type RenameRule } from "@/lib/processors/files/rename";
import { createZip } from "@/lib/processors/archive/zip";
import type { EngineProps } from "./types";

const relPath = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

export default function BatchRenameEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [r, setR] = React.useState<RenameRule>(DEFAULT_RULE);
  const set = <K extends keyof RenameRule>(k: K, v: RenameRule[K]) => setR((x) => ({ ...x, [k]: v }));
  const job = useJob<{ name: string; blob: Blob }>();
  let names: string[] = [], err = "";
  try { names = computeNames(files.map((f) => ({ name: f.name, lastModified: f.lastModified, path: relPath(f) })), r); } catch (e) { err = errorMessage(e); }
  const sortBy = (k: "name" | "date" | "size") => setFiles((fs) => [...fs].sort((a, b) => (k === "name" ? a.name.localeCompare(b.name, undefined, { numeric: true }) : k === "date" ? a.lastModified - b.lastModified : a.size - b.size)));
  const run = () => job.run(async ({ signal, progress }) => ({ name: "renamed-files.zip", blob: await createZip(files.map((f, i) => ({ path: names[i], data: f, lastModified: f.lastModified })), { level: 0, signal, onProgress: (d, t) => progress(t ? d / t : null) }) }));
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["any"]} multiple label="files to rename" hideList warnAbove={2 * 1024 ** 3} />
      {files.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Name pattern" hint="Tokens: {name} {n} {date} {time} {parent} {ext}"><Input value={r.pattern} onChange={(e) => set("pattern", e.target.value)} className="font-mono" /></Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Start at"><Input inputMode="numeric" value={r.start} onChange={(e) => set("start", Number(e.target.value) || 0)} /></Field>
              <Field label="Digits"><Input inputMode="numeric" value={r.pad} onChange={(e) => set("pad", Math.min(10, Math.max(1, Number(e.target.value) || 1)))} /></Field>
              <Field label="Step"><Input inputMode="numeric" value={r.step} onChange={(e) => set("step", Number(e.target.value) || 1)} /></Field>
            </div>
            <Field label="Change case"><Select value={r.case} onChange={(e) => set("case", e.target.value as RenameRule["case"])}><option value="keep">Keep</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option><option value="title">Title Case</option><option value="kebab">kebab-case</option><option value="snake">snake_case</option></Select></Field>
            <Field label="Find"><Input value={r.find} onChange={(e) => set("find", e.target.value)} /></Field>
            <Field label="Replace with"><Input value={r.replace} onChange={(e) => set("replace", e.target.value)} /></Field>
            <Field label="Extension case"><Select value={r.extCase} onChange={(e) => set("extCase", e.target.value as RenameRule["extCase"])}><option value="keep">Keep</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option></Select></Field>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Checkbox label="Regular expression" checked={r.regex} onChange={(v) => set("regex", v)} />
            <Checkbox label="Ignore case" checked={r.ignoreCase} onChange={(v) => set("ignoreCase", v)} />
            <span className="text-sm text-fg-muted">Order:</span>
            <Button size="sm" variant="ghost" onClick={() => sortBy("name")}>By name</Button>
            <Button size="sm" variant="ghost" onClick={() => sortBy("date")}>By date</Button>
            <Button size="sm" variant="ghost" onClick={() => sortBy("size")}>By size</Button>
          </div>
          {err && <Alert tone="danger">{err}</Alert>}
          <SortableFiles files={files} onChange={setFiles} extra={(_, i) => <span className="font-mono text-xs text-accent">→ {names[i]}</span>} />
          <Button variant="primary" onClick={run} disabled={!!err || job.running}><FileArchive /> Download renamed files (ZIP)</Button>
          <p className="text-xs text-fg-muted">Web pages can&apos;t rename files on your disk, so renamed copies are packed into a ZIP (uncompressed, so it&apos;s quick).</p>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {job.state.status === "done" && <ResultCard name={job.state.result.name} blob={job.state.result.blob} />}
        </>
      )}
    </div>
  );
}
