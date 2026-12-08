"use client";
import * as React from "react";
import { FileArchive } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Segmented } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { createZip } from "@/lib/processors/archive/zip";
import { createEncryptedZip } from "@/lib/processors/archive/encrypt";
import { formatBytes, sanitizeFilename } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

type Level = "store" | "fast" | "normal" | "max";
const LEVELS: Record<Level, 0 | 1 | 6 | 9> = { store: 0, fast: 1, normal: 6, max: 9 };

const relPath = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

export default function ZipCreateEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "create") as "create" | "batch" | "encrypt" | "folder";
  const [files, setFiles] = React.useState<File[]>([]);
  const [name, setName] = React.useState(mode === "folder" ? "" : "archive");
  const [level, setLevel] = React.useState<Level>("normal");
  const [keepPaths, setKeepPaths] = React.useState(true);
  const [pw, setPw] = React.useState("");
  const [pw2, setPw2] = React.useState("");
  const [legacy, setLegacy] = React.useState(false);
  const [perFile, setPerFile] = React.useState(false);
  const job = useJob<{ name: string; blob: Blob }[]>();
  const encrypt = mode === "encrypt";
  const total = files.reduce((s, f) => s + f.size, 0);
  const folderName = files[0] ? relPath(files[0]).split("/")[0] : "";
  const outName = sanitizeFilename((name.trim() || (folderName && folderName !== files[0]?.name ? folderName : "archive")).replace(/\.zip$/i, "")) + ".zip";
  const pwError = encrypt && (!pw ? "Enter a password." : pw !== pw2 ? "The passwords don't match." : "");

  const run = () => job.run(async ({ signal, progress }) => {
    const entries = files.map((f) => ({ path: keepPaths ? relPath(f) : f.name, data: f as Blob, lastModified: f.lastModified }));
    const onProgress = (d: number, t: number) => progress(t ? d / t : null);
    if (mode === "batch" && perFile) {
      const out: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < entries.length; i++) {
        progress(i / entries.length, `Packing ${entries[i].path}`);
        out.push({ name: `${sanitizeFilename(files[i].name)}.zip`, blob: await createZip([{ ...entries[i], path: files[i].name }], { level: LEVELS[level], signal }) });
      }
      return out;
    }
    const blob = encrypt
      ? await createEncryptedZip(entries, pw, { legacy, level: LEVELS[level], signal, onProgress })
      : await createZip(entries, { level: LEVELS[level], signal, onProgress });
    return [{ name: outName, blob }];
  });
  const res = job.state.status === "done" ? job.state.result : null;

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["any"]} multiple directory={mode === "folder"} label={mode === "folder" ? "a folder or files" : "files"} warnAbove={1024 ** 3} />
      {files.length > 0 && (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <p className="text-sm text-fg-muted">{files.length} file{files.length === 1 ? "" : "s"} · {formatBytes(total)}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {!(mode === "batch" && perFile) && <Field label="ZIP file name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={folderName || "archive"} /></Field>}
            <Segmented label="Compression" value={level} onChange={setLevel} options={[{ value: "store", label: "None" }, { value: "fast", label: "Fast" }, { value: "normal", label: "Normal" }, { value: "max", label: "Maximum" }]} />
          </div>
          {mode === "batch" && <Checkbox label="Make a separate ZIP for each file" checked={perFile} onChange={setPerFile} />}
          {(mode === "folder" || files.some((f) => relPath(f) !== f.name)) && <Checkbox label="Keep folder structure" checked={keepPaths} onChange={setKeepPaths} />}
          {encrypt && (
            <div className="space-y-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Password"><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
                <Field label="Confirm password"><Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
              </div>
              <Checkbox label="Use legacy ZipCrypto (weak; only for very old unzip tools)" checked={legacy} onChange={setLegacy} />
              <Alert tone={legacy ? "warning" : "info"}>
                {legacy
                  ? "ZipCrypto is easy to break. Use it only if the recipient's software can't open AES ZIPs."
                  : "Files are encrypted with AES-256. Windows' built-in extractor can't open AES ZIPs; use 7-Zip, macOS Archive Utility (recent versions), or this site's extractor. File names inside the ZIP are not hidden."}
              </Alert>
              {pw && pw.length < 10 && <p className="text-sm text-warning">Short passwords can be guessed offline. Use 12 or more characters, or a passphrase.</p>}
            </div>
          )}
          {pwError && pw && <p className="text-sm text-danger">{pwError}</p>}
          <Button variant="primary" onClick={run} disabled={!!pwError || job.running}><FileArchive /> {encrypt ? "Create encrypted ZIP" : "Create ZIP"}</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
        </div>
      )}
      {res && <div className="max-h-96 space-y-2 overflow-auto">{res.map((r) => <ResultCard key={r.name} name={r.name} blob={r.blob} originalSize={res.length === 1 ? total : undefined} />)}</div>}
    </div>
  );
}
