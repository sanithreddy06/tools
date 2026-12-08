"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Download, Maximize, MoveHorizontal, Search, ZoomIn, ZoomOut } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { renderPage } from "@/lib/processors/pdf/core";
import { extractText } from "@/lib/processors/pdf/text";
import { usePdfInput } from "@/components/pdf/use-pdf-file";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Spinner } from "@/components/ui/feedback";
import { downloadBlob } from "@/lib/files/download";
import { cfg, type EngineProps } from "./types";

function PageView({ doc, n, scale, onVisible }: { doc: PDFDocumentProxy; n: number; scale: number; onVisible: (n: number) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [img, setImg] = React.useState<string | null>(null);
  const [dims, setDims] = React.useState({ w: 600, h: 800 });
  const [near, setNear] = React.useState(false);
  React.useEffect(() => { doc.getPage(n).then((p) => { const v = p.getViewport({ scale }); setDims({ w: v.width, h: v.height }); }); }, [doc, n, scale]);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver((e) => { setNear(e[0].isIntersecting); }, { rootMargin: "800px 0px" });
    const vis = new IntersectionObserver((e) => { if (e[0].intersectionRatio > 0.5) onVisible(n); }, { threshold: [0.5] });
    io.observe(el); vis.observe(el);
    return () => { io.disconnect(); vis.disconnect(); };
  }, [n, onVisible]);
  React.useEffect(() => {
    if (!near) return;
    let live = true;
    doc.getPage(n).then(async (p) => { const c = await renderPage(p, scale * (window.devicePixelRatio || 1)); if (live) setImg(c.toDataURL("image/png")); c.width = c.height = 0; }).catch(() => {});
    return () => { live = false; };
  }, [doc, n, scale, near]);
  return (
    <div ref={ref} id={`pdf-page-${n}`} className="relative mx-auto bg-white shadow-md" style={{ width: dims.w, height: dims.h }}>
      {img ? <img src={img} alt={`Page ${n}`} className="h-full w-full" /> : <div className="grid h-full place-items-center"><Spinner className="text-fg-subtle" /></div>}
    </div>
  );
}

export default function PdfViewerEngine({ tool }: EngineProps) {
  const searchFirst = cfg(tool, "mode", "view") === "search";
  const { file, pdf, input } = usePdfInput();
  const doc = pdf.doc;
  const [scale, setScale] = React.useState(1);
  const [page, setPage] = React.useState(1);
  const [q, setQ] = React.useState("");
  const [texts, setTexts] = React.useState<string[] | null>(null);
  const [indexing, setIndexing] = React.useState(false);
  const scroller = React.useRef<HTMLDivElement>(null);
  const onVisible = React.useCallback((n: number) => setPage(n), []);
  React.useEffect(() => { setTexts(null); setPage(1); }, [doc]);
  const fit = React.useCallback(async (mode: "width" | "page") => {
    if (!doc || !scroller.current) return;
    const p = await doc.getPage(page); const v = p.getViewport({ scale: 1 });
    const W = scroller.current.clientWidth - 32, H = scroller.current.clientHeight - 32;
    setScale(mode === "width" ? W / v.width : Math.min(W / v.width, H / v.height));
  }, [doc, page]);
  React.useEffect(() => { if (doc) void fit("width"); }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (n: number) => { const t = Math.min(Math.max(1, n), doc?.numPages ?? 1); document.getElementById(`pdf-page-${t}`)?.scrollIntoView({ block: "start" }); };
  const ensureIndex = async () => { if (texts || !doc || indexing) return; setIndexing(true); try { setTexts(await extractText(doc)); } finally { setIndexing(false); } };
  React.useEffect(() => { if (searchFirst && doc) void ensureIndex(); }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const hits = React.useMemo(() => {
    if (!texts || q.trim().length < 2) return [];
    const needle = q.trim().toLowerCase(); const out: { page: number; snippet: string; idx: number }[] = [];
    texts.forEach((t, i) => { const lower = t.toLowerCase(); let k = lower.indexOf(needle); while (k >= 0 && out.length < 500) { out.push({ page: i + 1, idx: k, snippet: t.slice(Math.max(0, k - 50), k + needle.length + 50).replace(/\s+/g, " ") }); k = lower.indexOf(needle, k + needle.length); } });
    return out;
  }, [texts, q]);
  return (
    <div className="space-y-3">
      {input}
      {doc && file && (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface px-2 py-1.5">
              <Button size="icon-sm" variant="ghost" aria-label="Previous page" onClick={() => go(page - 1)}><ChevronLeft /></Button>
              <span className="flex items-center gap-1 text-sm"><Input aria-label="Page number" className="h-7 w-14 text-center" value={page} onChange={(e) => { const v = parseInt(e.target.value, 10); if (v) go(v); }} /> / {doc.numPages}</span>
              <Button size="icon-sm" variant="ghost" aria-label="Next page" onClick={() => go(page + 1)}><ChevronRight /></Button>
              <span className="mx-1 h-5 w-px bg-border" />
              <Button size="icon-sm" variant="ghost" aria-label="Zoom out" onClick={() => setScale((s) => Math.max(0.25, s / 1.2))}><ZoomOut /></Button>
              <span className="w-12 text-center text-xs tabular-nums">{Math.round(scale * 100)}%</span>
              <Button size="icon-sm" variant="ghost" aria-label="Zoom in" onClick={() => setScale((s) => Math.min(5, s * 1.2))}><ZoomIn /></Button>
              <Button size="sm" variant="ghost" onClick={() => fit("width")}><MoveHorizontal /> Width</Button>
              <Button size="sm" variant="ghost" onClick={() => fit("page")}><Maximize /> Page</Button>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => downloadBlob(file, file.name)}><Download /> Download</Button>
            </div>
            <div ref={scroller} className="h-[75vh] space-y-4 overflow-auto bg-surface-3 p-4">
              {Array.from({ length: doc.numPages }, (_, i) => <PageView key={i} doc={doc} n={i + 1} scale={scale} onVisible={onVisible} />)}
            </div>
          </div>
          <aside className="w-full space-y-2 lg:w-72">
            <div className="flex gap-1"><Input aria-label="Search text" value={q} onFocus={ensureIndex} onChange={(e) => { setQ(e.target.value); void ensureIndex(); }} placeholder="Search in document" /><Button size="icon" variant="outline" aria-label="Search" onClick={ensureIndex}><Search /></Button></div>
            {indexing && <p className="flex items-center gap-2 text-xs text-fg-muted"><Spinner /> Reading text…</p>}
            {texts && q.trim().length >= 2 && <p className="text-xs text-fg-muted">{hits.length === 500 ? "500+" : hits.length} match{hits.length === 1 ? "" : "es"} on {new Set(hits.map((h) => h.page)).size} page(s)</p>}
            {texts && texts.every((t) => !t.trim()) && <p className="text-xs text-warning">No text layer — this looks like a scanned document, so search isn&apos;t possible.</p>}
            <ul className="max-h-[65vh] space-y-1 overflow-auto">
              {hits.map((h, i) => {
                const k = h.snippet.toLowerCase().indexOf(q.trim().toLowerCase());
                return <li key={i}><button onClick={() => go(h.page)} className="w-full rounded-md border border-border bg-surface px-2 py-1.5 text-left text-xs hover:border-accent"><span className="font-medium">Page {h.page}</span><br /><span className="text-fg-muted">…{h.snippet.slice(0, k)}<mark className="bg-accent-soft text-fg">{h.snippet.slice(k, k + q.trim().length)}</mark>{h.snippet.slice(k + q.trim().length)}…</span></button></li>;
              })}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
