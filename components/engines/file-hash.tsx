"use client";
import * as React from "react";
import { Hash } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton, DownloadButton, JobStatus } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { hashFile } from "@/lib/workers/run-hash";
import { STREAM_ALGOS, type StreamAlgo } from "@/lib/processors/crypto/stream-hash";
import { formatBytes } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

type Result = { name: string; size: number; hashes: Partial<Record<StreamAlgo, string>> }[];

/** Guesses the algorithm from a checksum's length; also accepts "hash  filename" lines and base64. */
export function parseChecksum(input: string): { hex: string; algos: StreamAlgo[] } | null {
  let s = input.trim().split(/\s+/)[0] ?? "";
  s = s.replace(/^(md5|sha1|sha-1|sha256|sha-256|sha384|sha-384|sha512|sha-512|crc32)[:=]/i, "");
  if (!/^[0-9a-f]+$/i.test(s) && /^[A-Za-z0-9+/]+=*$/.test(s)) {
    try { s = Array.from(atob(s), (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join(""); } catch { return null; }
  }
  if (!/^[0-9a-f]+$/i.test(s)) return null;
  const byLen: Record<number, StreamAlgo[]> = { 8: ["CRC32"], 32: ["MD5"], 40: ["SHA-1"], 64: ["SHA-256"], 96: ["SHA-384"], 128: ["SHA-512"] };
  return byLen[s.length] ? { hex: s.toLowerCase(), algos: byLen[s.length] } : null;
}

export default function FileHashEngine({ tool }: EngineProps) {
  const verify = cfg(tool, "mode", "hash") === "verify";
  const [files, setFiles] = React.useState<File[]>([]);
  const [algos, setAlgos] = React.useState<StreamAlgo[]>(["MD5", "SHA-1", "SHA-256", "SHA-512"]);
  const [expected, setExpected] = React.useState("");
  const [upper, setUpper] = React.useState(false);
  const job = useJob<Result>();
  const parsed = verify ? parseChecksum(expected) : null;
  const use = verify ? parsed?.algos ?? [] : algos;
  const total = files.reduce((s, f) => s + f.size, 0);
  const run = () => job.run(async ({ signal, progress }) => {
    const out: Result = [];
    let base = 0;
    for (const f of files) {
      const hashes = await hashFile(f, use, { signal, onProgress: (d) => progress(total ? (base + d) / total : null, files.length > 1 ? `Hashing ${f.name}` : undefined) });
      out.push({ name: f.name, size: f.size, hashes });
      base += f.size;
    }
    return out;
  });
  React.useEffect(() => { job.reset(); }, [files, expected, algos]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = job.state.status === "done" ? job.state.result : null;
  const fmt = (h?: string) => (h ? (upper ? h.toUpperCase() : h) : "");
  const sums = res ? use.map((a) => `# ${a}\n${res.map((r) => `${fmt(r.hashes[a])}  ${r.name}`).join("\n")}`).join("\n\n") : "";
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} multiple={!verify} label={verify ? "the downloaded file" : "files"} warnAbove={4 * 1024 ** 3} />
      {verify ? (
        <Field label="Published checksum" hint={parsed ? `Detected ${parsed.algos[0]}` : expected.trim() ? "Not a recognised MD5, SHA-1, SHA-256, SHA-384, SHA-512 or CRC32 value." : "Paste the hash from the download page. Hex or Base64; “hash  filename” lines work too."}>
          <Input value={expected} onChange={(e) => setExpected(e.target.value)} className="font-mono text-xs" spellCheck={false} placeholder="e3b0c44298fc1c149afbf4c8996fb924…" />
        </Field>
      ) : (
        <div className="flex flex-wrap gap-4">
          {STREAM_ALGOS.map((a) => <Checkbox key={a} label={a} checked={algos.includes(a)} onChange={(on) => setAlgos((x) => (on ? STREAM_ALGOS.filter((y) => y === a || x.includes(y)) : x.filter((y) => y !== a)))} />)}
          <Checkbox label="Uppercase" checked={upper} onChange={setUpper} />
        </div>
      )}
      {files.length > 0 && <Button variant="primary" onClick={run} disabled={job.running || !use.length}><Hash /> {verify ? "Verify file" : `Hash ${files.length > 1 ? `${files.length} files` : "file"}`} ({formatBytes(total)})</Button>}
      <JobStatus state={job.state} onCancel={job.cancel} />
      {res && verify && parsed && (() => {
        const got = res[0].hashes[parsed.algos[0]] ?? "";
        return got === parsed.hex
          ? <Alert tone="success">Match. The {parsed.algos[0]} of {res[0].name} equals the published checksum, so the file arrived intact.</Alert>
          : <Alert tone="danger">No match. The file&apos;s {parsed.algos[0]} is <code className="break-all font-mono text-xs">{got}</code>. The download may be corrupted, incomplete or a different version. Download it again from the official source.</Alert>;
      })()}
      {res && !verify && (
        <div className="space-y-3">
          {res.map((r) => (
            <div key={r.name} className="rounded-lg border border-border bg-surface p-3">
              <p className="mb-2 text-sm font-medium">{r.name} <span className="text-fg-muted">· {formatBytes(r.size)}</span></p>
              <dl className="space-y-1.5">
                {use.map((a) => <div key={a} className="flex items-center gap-2"><dt className="w-20 shrink-0 text-xs text-fg-muted">{a}</dt><dd className="min-w-0 flex-1 break-all font-mono text-xs">{fmt(r.hashes[a])}</dd><CopyButton size="icon-sm" variant="ghost" text={fmt(r.hashes[a])} /></div>)}
              </dl>
            </div>
          ))}
          <DownloadButton text={sums} filename="checksums.txt" variant="outline" label="Download checksums" />
          <p className="text-xs text-fg-muted">MD5 and SHA-1 are fine for detecting accidental corruption but are broken for security. Use SHA-256 or SHA-512 to check that a file hasn&apos;t been tampered with.</p>
        </div>
      )}
    </div>
  );
}
