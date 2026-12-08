"use client";
import * as React from "react";
import { loadPdf } from "@/lib/processors/pdf/core";
import { mm, nameSize, sizeBreakdown } from "@/lib/processors/pdf/analyse";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Alert, Spinner } from "@/components/ui/feedback";
import { Stat } from "@/components/ui/panel";
import { DownloadButton } from "@/components/tools/common";
import { toCsv } from "@/lib/processors/data/csv";
import { formatBytes } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

interface PageRow { n: number; w: number; h: number; rot: number }

export default function PdfAnalyseEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "pages");
  const { file, pdf, input } = usePdfInput();
  const [rows, setRows] = React.useState<PageRow[]>([]);
  const [size, setSize] = React.useState<Awaited<ReturnType<typeof sizeBreakdown>> | null>(null);
  const [err, setErr] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    setRows([]); setSize(null); setErr("");
    if (!pdf.doc || !file) return;
    let live = true; setBusy(true);
    (async () => {
      if (mode === "pages") {
        const out: PageRow[] = [];
        for (let i = 1; i <= pdf.doc!.numPages; i++) { const p = await pdf.doc!.getPage(i); const v = p.getViewport({ scale: 1 }); out.push({ n: i, w: v.width, h: v.height, rot: p.rotate }); }
        if (live) setRows(out);
      } else {
        const d = await loadPdf(file, { password: pdf.password });
        const r = await sizeBreakdown(d);
        if (live) setSize(r);
      }
    })().catch((e) => live && setErr(e.message)).finally(() => live && setBusy(false));
    return () => { live = false; };
  }, [pdf.doc, file, mode, pdf.password]);
  const groups = React.useMemo(() => { const m = new Map<string, number>(); rows.forEach((r) => { const k = `${nameSize(r.w, r.h)} · ${mm(r.w)}×${mm(r.h)} mm`; m.set(k, (m.get(k) ?? 0) + 1); }); return [...m.entries()]; }, [rows]);
  const total = size?.rows.reduce((s, r) => s + r.bytes, 0) ?? 0;
  return (
    <div className="space-y-4">
      {input}
      {busy && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Analysing…</p>}
      {err && <Alert tone="danger">{err}</Alert>}
      {mode === "pages" && rows.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-3"><Stat label="Pages" value={rows.length} /><Stat label="Distinct sizes" value={groups.length} /><Stat label="Rotated pages" value={rows.filter((r) => r.rot).length} /></div>
          {groups.length > 1 && <Alert tone="warning">This PDF mixes {groups.length} page sizes: {groups.map(([k, c]) => `${k} (${c})`).join("; ")}.</Alert>}
          <div className="max-h-[28rem] overflow-auto rounded-lg border border-border">
            <table className="w-full text-sm tabular-nums"><thead className="sticky top-0 bg-surface-2 text-left text-xs text-fg-muted"><tr><th className="px-3 py-2">Page</th><th className="px-3">Size</th><th className="px-3 text-right">mm</th><th className="px-3 text-right">inches</th><th className="px-3 text-right">points</th><th className="px-3">Rotation</th></tr></thead>
              <tbody className="divide-y divide-border">{rows.map((r) => <tr key={r.n}><td className="px-3 py-1.5">{r.n}</td><td className="px-3">{nameSize(r.w, r.h)}</td><td className="px-3 text-right">{mm(r.w)} × {mm(r.h)}</td><td className="px-3 text-right">{(r.w / 72).toFixed(2)} × {(r.h / 72).toFixed(2)}</td><td className="px-3 text-right">{Math.round(r.w)} × {Math.round(r.h)}</td><td className="px-3">{r.rot ? `${r.rot}°` : "—"}</td></tr>)}</tbody></table>
          </div>
          <DownloadButton variant="outline" size="sm" filename="pdf-page-sizes.csv" mime="text/csv" label="Download CSV" text={toCsv({ headers: ["page", "size", "width_mm", "height_mm", "width_pt", "height_pt", "rotation"], rows: rows.map((r) => [r.n, nameSize(r.w, r.h), mm(r.w), mm(r.h), r.w.toFixed(2), r.h.toFixed(2), r.rot].map(String)) })} />
        </>
      )}
      {mode === "size" && size && file && (
        <>
          <div className="grid gap-2 sm:grid-cols-3"><Stat label="File size" value={formatBytes(file.size)} /><Stat label="Images" value={size.images.length} hint={formatBytes(size.images.reduce((s, i) => s + i.bytes, 0))} /><Stat label="Pages" value={pdf.doc?.numPages ?? 0} /></div>
          <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
            {size.rows.map((r) => (
              <div key={r.category} className="space-y-1">
                <div className="flex justify-between text-sm"><span>{r.category} <span className="text-fg-muted">({r.count})</span></span><span className="font-mono tabular-nums">{formatBytes(r.bytes)} · {((r.bytes / total) * 100).toFixed(1)}%</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-3"><div className="h-full bg-accent" style={{ width: `${(r.bytes / total) * 100}%` }} /></div>
              </div>
            ))}
          </div>
          {size.images.length > 0 && (
            <div className="space-y-2"><h3 className="text-[13px] font-semibold">Largest images</h3>
              <ul className="divide-y divide-border rounded-lg border border-border bg-surface text-sm">{size.images.slice(0, 10).map((i, k) => <li key={k} className="flex justify-between px-3 py-1.5"><span>{i.w}×{i.h}px · {i.filter.replace("/", "")}</span><span className="font-mono">{formatBytes(i.bytes)}</span></li>)}</ul></div>
          )}
          <p className="text-xs text-fg-muted">Sizes are the stored (compressed) stream sizes. Objects inside object streams are counted as part of the object streams. {size.rows[0]?.category === "Images" && "Images dominate: the Strong mode in Compress PDF will help most."}</p>
        </>
      )}
    </div>
  );
}
