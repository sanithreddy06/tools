"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { useLocalStore } from "@/hooks/use-local-store";
import { errorMessage } from "@/hooks/use-job";
import { openEpub, resolvePath, type Epub } from "@/lib/processors/document/epub";
import { sanitizeHtml } from "@/lib/processors/code/sanitize";
import type { EngineProps } from "./types";

export default function EpubReaderEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [book, setBook] = React.useState<Epub | null>(null);
  const [err, setErr] = React.useState("");
  const [idx, setIdx] = React.useState(0);
  const [html, setHtml] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [fontSize, setFontSize] = useLocalStore("epub-font", 18);
  const [positions, setPositions] = useLocalStore<Record<string, number>>("epub-positions", {});
  const urls = React.useRef<string[]>([]);
  const view = React.useRef<HTMLDivElement>(null);
  const bookKey = files[0] ? `${files[0].name}:${files[0].size}` : "";

  React.useEffect(() => {
    let live = true, opened: Epub | null = null;
    setBook(null); setErr(""); setHtml("");
    if (!files[0]) return;
    setLoading(true);
    openEpub(files[0]).then((b) => { opened = b; if (!live) return; if (!b.chapters.length) throw new Error("This book has no readable chapters."); setBook(b); setIdx(Math.min(positions[bookKey] ?? 0, b.chapters.length - 1)); })
      .catch((e) => live && setErr(errorMessage(e))).finally(() => live && setLoading(false));
    return () => { live = false; opened?.close(); };
  }, [files]); // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    if (!book) return;
    let live = true;
    setLoading(true);
    (async () => {
      const ch = book.chapters[idx];
      const raw = (await (await book.read(ch.href))?.text()) ?? "";
      const doc = new DOMParser().parseFromString(raw, raw.includes("xmlns") ? "application/xhtml+xml" : "text/html");
      const body = doc.querySelector("parsererror") ? new DOMParser().parseFromString(raw, "text/html").body : (doc.body ?? doc.documentElement);
      // Swap images inside the book for local blob URLs; nothing is fetched from the network.
      urls.current.forEach(URL.revokeObjectURL); urls.current = [];
      for (const img of Array.from(body.querySelectorAll("img, image"))) {
        const attr = img.tagName.toLowerCase() === "image" ? (img.getAttribute("href") ? "href" : "xlink:href") : "src";
        const src = img.getAttribute(attr) ?? "";
        const blob = /^(https?:|data:)/i.test(src) ? null : await book.read(resolvePath(ch.href, src));
        if (blob) { const u = URL.createObjectURL(blob); urls.current.push(u); const out = doc.createElement("img"); out.setAttribute("src", `#epub-img-${urls.current.length - 1}`); out.setAttribute("alt", img.getAttribute("alt") ?? ""); img.replaceWith(out); }
        else img.remove();
      }
      // DOMPurify drops blob: URLs, so images carry placeholders that are swapped back after sanitising.
      const clean = sanitizeHtml(body.innerHTML).replace(/src="#epub-img-(\d+)"/g, (_, n) => `src="${urls.current[+n]}"`);
      if (live) { setHtml(clean); view.current?.scrollTo({ top: 0 }); }
    })().catch((e) => live && setErr(errorMessage(e))).finally(() => live && setLoading(false));
    setPositions((p) => ({ ...p, [bookKey]: idx }));
    return () => { live = false; };
  }, [book, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);

  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a || !book) return;
    const href = a.getAttribute("href") ?? "";
    if (/^(https?:|mailto:)/i.test(href)) return; // external links open in a new tab (set by the sanitiser)
    e.preventDefault();
    const target = resolvePath(book.chapters[idx].href, href);
    const i = book.chapters.findIndex((c) => c.href === target);
    if (i >= 0) setIdx(i);
  };
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!book || (e.target as HTMLElement).closest("input, textarea, select")) return; if (e.key === "ArrowRight") setIdx((i) => Math.min(book.chapters.length - 1, i + 1)); if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1)); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [book]);

  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["epub"]} accept=".epub,application/epub+zip" label="an EPUB book" />
      {err && <Alert tone="danger">{err}</Alert>}
      {loading && !html && <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Opening book…</p>}
      {book && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{book.title}</p>{book.author && <p className="truncate text-sm text-fg-muted">{book.author}</p>}</div>
            <Select className="max-w-64" value={idx} onChange={(e) => setIdx(+e.target.value)} aria-label="Chapter">{book.chapters.map((c, i) => <option key={c.id + i} value={i}>{c.title}</option>)}</Select>
            <Button size="icon-sm" variant="outline" aria-label="Smaller text" onClick={() => setFontSize(Math.max(12, fontSize - 1))}><Minus /></Button>
            <Button size="icon-sm" variant="outline" aria-label="Larger text" onClick={() => setFontSize(Math.min(32, fontSize + 1))}><Plus /></Button>
          </div>
          <div ref={view} onClick={onClick} lang={book.language || undefined} className="prose-tool mx-auto max-h-[75vh] max-w-3xl overflow-auto rounded-lg border border-border bg-surface px-6 py-8 font-serif [&_img]:mx-auto [&_img]:max-w-full" style={{ fontSize }} dangerouslySetInnerHTML={{ __html: html }} />
          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ChevronLeft /> Previous</Button>
            <span className="text-sm text-fg-muted">{idx + 1} / {book.chapters.length}</span>
            <Button variant="outline" disabled={idx >= book.chapters.length - 1} onClick={() => setIdx(idx + 1)}>Next <ChevronRight /></Button>
          </div>
          <p className="text-xs text-fg-muted">Your place is remembered in this browser. Books with DRM can&apos;t be opened. The book&apos;s own styles and scripts are removed for safety.</p>
        </div>
      )}
    </div>
  );
}
