"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { Alert, Badge, Spinner } from "@/components/ui/feedback";
import { KeyValue, Stat } from "@/components/ui/panel";
import { DataGrid } from "@/components/data/data-grid";
import { Section, DownloadButton } from "@/components/tools/common";
import { detectFileType, hexPreview, type Detected } from "@/lib/files/signature";
import { sniffText } from "@/lib/files/text-sniff";
import { extensionOf, formatBytes } from "@/lib/files/format";
import { toCsv } from "@/lib/processors/data/csv";
import { cfg, type EngineProps } from "./types";

type Mode = "signature" | "metadata" | "size" | "type" | "mime" | "extension" | "timestamp";
interface Info { file: File; det: Detected | null; head: Uint8Array; extOk: boolean | null; meta: [string, string][]; metaNote?: string }

const relPath = (f: File) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;

async function inspect(file: File, deep: boolean): Promise<Info> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const det = (await detectFileType(file)) ?? sniffText(head, file.name);
  const ext = extensionOf(file.name);
  const extOk = det && ext ? det.extensions.includes(ext) || (det.id.startsWith("zip") && ["zip"].includes(ext)) || (det.family === "text" && ["txt", "log", "md"].includes(ext)) : null;
  const meta: [string, string][] = [];
  let metaNote: string | undefined;
  if (deep && det) {
    try {
      if (det.family === "image" && det.id !== "svg") {
        const exifr = (await import("exifr")).default;
        const m = (await exifr.parse(file, { tiff: true, exif: true, gps: true, xmp: true, iptc: true, icc: false, translateValues: true, reviveValues: true })) as Record<string, unknown> | undefined;
        for (const [k, v] of Object.entries(m ?? {}).slice(0, 80)) if (v != null && typeof v !== "object" || v instanceof Date) meta.push([k, v instanceof Date ? v.toLocaleString() : String(v).slice(0, 200)]);
        if (!meta.length) metaNote = "No embedded EXIF, XMP or IPTC metadata.";
      } else if (det.family === "audio") {
        const { parseAudio } = await import("@/lib/processors/audio/tags");
        const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 8 * 1024 * 1024)).arrayBuffer());
        const a = parseAudio(bytes, file.size);
        meta.push(...a.details, ...a.tags);
      } else if (det.id === "pdf") {
        const { loadPdf } = await import("@/lib/processors/pdf/core");
        const doc = await loadPdf(file, { ignoreEncryption: true });
        const rows: [string, string | undefined][] = [["Title", doc.getTitle()], ["Author", doc.getAuthor()], ["Subject", doc.getSubject()], ["Creator", doc.getCreator()], ["Producer", doc.getProducer()], ["Created", doc.getCreationDate()?.toLocaleString()], ["Modified", doc.getModificationDate()?.toLocaleString()], ["Pages", String(doc.getPageCount())], ["Encrypted", doc.isEncrypted ? "Yes" : "No"]];
        for (const [k, v] of rows) if (v) meta.push([k, v]);
      } else metaNote = "No format-specific metadata reader for this type.";
    } catch (e) { metaNote = `Couldn't read embedded metadata: ${(e as Error).message}`; }
  }
  return { file, det, head, extOk, meta, metaNote };
}

export default function FileInspectEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "type") as Mode;
  const multi = mode === "size" || mode === "type" || mode === "extension" || mode === "mime" || mode === "timestamp";
  const [files, setFiles] = React.useState<File[]>([]);
  const [infos, setInfos] = React.useState<Info[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    let live = true;
    setInfos(null);
    if (!files.length) return;
    setBusy(true);
    (async () => {
      const out: Info[] = [];
      const list = mode === "size" ? files : files.slice(0, 500);
      for (const f of list) {
        if (!live) return;
        out.push(mode === "size" ? { file: f, det: null, head: new Uint8Array(), extOk: null, meta: [] } : await inspect(f, mode === "metadata" || mode === "timestamp"));
      }
      if (live) setInfos(out);
    })().finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [files, mode]);

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} multiple={multi} directory={mode === "size"} label={multi ? "one or more files" : "a file"} hideList={mode === "size"} warnAbove={Infinity} />
      <p className="text-xs text-fg-muted">Files are read only in this tab. Nothing is uploaded.</p>
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Inspecting…</p>}
      {infos && (mode === "size" ? <SizeReport infos={infos} /> : infos.length > 1 ? <MultiReport infos={infos} mode={mode} /> : <SingleReport info={infos[0]} mode={mode} />)}
    </div>
  );
}

function SingleReport({ info, mode }: { info: Info; mode: Mode }) {
  const { file, det, head, extOk, meta } = info;
  const ext = extensionOf(file.name);
  return (
    <div className="space-y-4">
      {det ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
          <div className="min-w-0 flex-1"><p className="text-lg font-semibold">{det.label}</p><p className="font-mono text-sm text-fg-muted">{det.mime}</p></div>
          <Badge tone="accent">{det.family}</Badge>
        </div>
      ) : <Alert tone="info">No known signature matched. This may be a raw binary, encrypted data, or a format not in the signature list.</Alert>}
      {extOk === false && <Alert tone="warning">The extension “.{ext}” doesn&apos;t match the content, which looks like {det?.label} (usually .{det?.extensions[0]}). The file may have been renamed. Be careful opening files whose type is disguised, especially executables.</Alert>}
      {extOk === true && (mode === "extension" || mode === "type") && <Alert tone="success">The extension .{ext} matches the content.</Alert>}
      {det?.family === "executable" && <Alert tone="warning">This is an executable program. Only run it if you trust where it came from.</Alert>}
      <KeyValue rows={[
        ["Name", file.name],
        ["Size", `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`],
        ["Detected type", det ? det.label : "Unknown"],
        ["MIME (from content)", det?.mime ?? "application/octet-stream"],
        ["MIME (reported by browser)", file.type || "(none; usually based on the extension)"],
        ["Extension", ext ? `.${ext}` : "(none)"],
        ["Expected extensions", det?.extensions.map((e) => `.${e}`).join(", ") || "—"],
        ["Signature", det?.signature ? <code key="s" className="font-mono text-xs">{det.signature}</code> : "—"],
        ["First 16 bytes", <code key="h" className="font-mono text-xs">{hexPreview(head, 16) || "(empty file)"}</code>],
        ["Last modified", new Date(file.lastModified).toLocaleString()],
        ...Object.entries(det?.details ?? {}),
      ]} />
      {(mode === "metadata" || mode === "timestamp") && (
        <Section title="Embedded metadata">
          {meta.length ? <KeyValue rows={mode === "timestamp" ? meta.filter(([k]) => /date|time|created|modified/i.test(k)).concat(meta.some(([k]) => /date|time|created|modified/i.test(k)) ? [] : [["Embedded dates", "None found"]]) : meta} /> : <p className="text-sm text-fg-muted">{info.metaNote ?? "None found."}</p>}
        </Section>
      )}
      {mode === "timestamp" && <p className="text-xs text-fg-muted">Web pages can only see a file&apos;s last-modified time. Creation and last-access times stay on your device. Modified times can change when files are copied, downloaded or synced.</p>}
    </div>
  );
}

function MultiReport({ infos, mode }: { infos: Info[]; mode: Mode }) {
  const table = {
    headers: ["File", "Size", "Detected type", "MIME", "Extension OK", "Modified"],
    rows: infos.map((i) => [i.file.name, formatBytes(i.file.size), i.det?.label ?? "Unknown", i.det?.mime ?? "", i.extOk == null ? "—" : i.extOk ? "Yes" : "MISMATCH", new Date(i.file.lastModified).toLocaleString()]),
  };
  const bad = infos.filter((i) => i.extOk === false).length;
  return (
    <div className="space-y-3">
      {mode === "extension" && <Alert tone={bad ? "warning" : "success"}>{bad ? `${bad} file${bad === 1 ? "" : "s"} have an extension that doesn't match the content.` : "Every extension matches its content."}</Alert>}
      <DataGrid table={table} height={420} highlight={new Set(infos.map((i, k) => (i.extOk === false ? k : -1)).filter((k) => k >= 0))} />
      <DownloadButton text={toCsv(table)} filename="file-report.csv" mime="text/csv" variant="outline" label="Download report (CSV)" />
    </div>
  );
}

function SizeReport({ infos }: { infos: Info[] }) {
  const total = infos.reduce((s, i) => s + i.file.size, 0);
  const sorted = [...infos].sort((a, b) => b.file.size - a.file.size);
  const byExt = new Map<string, { n: number; size: number }>();
  for (const i of infos) { const e = extensionOf(i.file.name) || "(none)"; const v = byExt.get(e) ?? { n: 0, size: 0 }; v.n++; v.size += i.file.size; byExt.set(e, v); }
  const byFolder = new Map<string, number>();
  for (const i of infos) { const p = relPath(i.file).split("/"); const k = p.length > 2 ? p.slice(0, 2).join("/") : p.length > 1 ? p[0] : "(top level)"; byFolder.set(k, (byFolder.get(k) ?? 0) + i.file.size); }
  const table = { headers: ["File", "Bytes", "Size", "% of total"], rows: sorted.map((i) => [relPath(i.file), String(i.file.size), formatBytes(i.file.size), total ? ((i.file.size / total) * 100).toFixed(2) : "0"]) };
  const bar = (v: number) => <div className="h-1.5 rounded-full bg-surface-3"><div className="h-1.5 rounded-full bg-[var(--series-1)]" style={{ width: `${total ? Math.max(0.5, (v / total) * 100) : 0}%` }} /></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Files" value={infos.length.toLocaleString()} /><Stat label="Total size" value={formatBytes(total)} />
        <Stat label="Average" value={formatBytes(total / Math.max(1, infos.length))} /><Stat label="Largest" value={formatBytes(sorted[0]?.file.size ?? 0)} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="By type">{[...byExt].sort((a, b) => b[1].size - a[1].size).slice(0, 12).map(([e, v]) => <div key={e} className="space-y-1 py-1 text-sm"><div className="flex justify-between gap-2"><span>.{e.replace("(none)", "—")} <span className="text-fg-muted">· {v.n}</span></span><span className="tabular-nums">{formatBytes(v.size)}</span></div>{bar(v.size)}</div>)}</Section>
        {byFolder.size > 1 && <Section title="By folder">{[...byFolder].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([f, v]) => <div key={f} className="space-y-1 py-1 text-sm"><div className="flex justify-between gap-2"><span className="truncate">{f}</span><span className="tabular-nums">{formatBytes(v)}</span></div>{bar(v)}</div>)}</Section>}
      </div>
      <DataGrid table={table} height={360} />
      <DownloadButton text={toCsv(table)} filename="file-sizes.csv" mime="text/csv" variant="outline" label="Download report (CSV)" />
    </div>
  );
}
