"use client";
import * as React from "react";
import { detectType, hexPreview } from "@/lib/files/signature";
import { parseImageHeader } from "@/lib/processors/image/header";
import { loadImage } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { KeyValue } from "@/components/ui/panel";
import { Alert, Badge } from "@/components/ui/feedback";
import { DownloadButton } from "@/components/tools/common";
import { toCsv } from "@/lib/processors/data/csv";
import { extensionOf, formatBytes } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

interface Row { name: string; size: number; format: string; width?: number; height?: number; error?: string; mismatch?: boolean; header?: ReturnType<typeof parseImageHeader>; hex: string }
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const ratio = (w: number, h: number) => { const g = gcd(w, h); return `${w / g}:${h / g}`; };

async function inspect(f: File): Promise<Row> {
  const head = new Uint8Array(await f.slice(0, 512 * 1024).arrayBuffer());
  const d = detectType(head);
  const row: Row = { name: f.name, size: f.size, format: d?.label ?? "Unknown", hex: hexPreview(head, 16) };
  if (d && !d.extensions.includes(extensionOf(f.name))) row.mismatch = true;
  if (d) row.header = parseImageHeader(head, d.id);
  row.width = row.header?.width; row.height = row.header?.height;
  if (!row.width) {
    try { const i = await loadImage(f); row.width = i.width; row.height = i.height; i.close(); } catch (e) { row.error = (e as Error).message; }
  }
  return row;
}

export default function ImageInspectEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "format");
  const [files, setFiles] = React.useState<File[]>([]);
  const [rows, setRows] = React.useState<Row[]>([]);
  React.useEffect(() => {
    let live = true;
    Promise.all(files.map(inspect)).then((r) => live && setRows(r));
    return () => { live = false; };
  }, [files]);
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={mode === "format" ? ["any"] : ["image"]} accept={mode === "format" ? undefined : "image/*"} label={mode === "format" ? "an image file" : "images"} multiple={mode !== "format"} hideList={mode !== "format"} />
      {mode === "format" && rows[0] && (() => {
        const r = rows[0];
        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2"><span className="text-2xl font-semibold">{r.format}</span>{r.mismatch && <Badge tone="warning">Extension doesn&apos;t match content</Badge>}</div>
              <KeyValue rows={[["File name", r.name], ["Size", `${formatBytes(r.size)} (${r.size.toLocaleString()} bytes)`], ...(r.width ? [["Dimensions", `${r.width} × ${r.height} px`] as [string, string], ["Megapixels", ((r.width * r.height!) / 1e6).toFixed(2)] as [string, string]] : []), ...(r.header?.details ?? []), ["First bytes", r.hex]]} />
              {r.mismatch && <Alert tone="warning">The file name says “.{extensionOf(r.name)}”, but the content is {r.format}. Some apps may refuse to open it until it&apos;s renamed.</Alert>}
            </div>
            {r.header?.structure.length ? <div className="space-y-2"><h3 className="text-[13px] font-semibold">{r.format.startsWith("PNG") ? "Chunks" : "Segments"}</h3><div className="flex flex-wrap gap-1.5">{r.header.structure.map((s, i) => <code key={i} className="rounded bg-surface-2 px-2 py-1 font-mono text-xs">{s}</code>)}</div></div> : null}
          </div>
        );
      })()}
      {mode === "dimensions" && rows.length > 0 && (
        <>
          <div className="overflow-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-left text-xs text-fg-muted"><tr><th className="px-3 py-2">File</th><th className="px-3">Format</th><th className="px-3 text-right">Width</th><th className="px-3 text-right">Height</th><th className="px-3">Aspect</th><th className="px-3 text-right">MP</th><th className="px-3 text-right">Size</th></tr></thead>
              <tbody className="divide-y divide-border tabular-nums">{rows.map((r, i) => (
                <tr key={i}><td className="max-w-56 truncate px-3 py-2" title={r.name}>{r.name}</td><td className="px-3">{r.format.replace(" image", "")}</td>
                  {r.width ? <><td className="px-3 text-right">{r.width}</td><td className="px-3 text-right">{r.height}</td><td className="px-3">{ratio(r.width, r.height!)}{r.width > r.height! ? " · landscape" : r.width < r.height! ? " · portrait" : " · square"}</td><td className="px-3 text-right">{((r.width * r.height!) / 1e6).toFixed(2)}</td></> : <td colSpan={4} className="px-3 text-danger">{r.error ?? "Unknown"}</td>}
                  <td className="px-3 text-right">{formatBytes(r.size)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <DownloadButton variant="outline" size="sm" filename="image-dimensions.csv" mime="text/csv" label="Download CSV"
            text={toCsv({ headers: ["file", "format", "width", "height", "aspect", "megapixels", "bytes"], rows: rows.map((r) => [r.name, r.format, String(r.width ?? ""), String(r.height ?? ""), r.width ? ratio(r.width, r.height!) : "", r.width ? ((r.width * r.height!) / 1e6).toFixed(2) : "", String(r.size)]) })} />
        </>
      )}
    </div>
  );
}
