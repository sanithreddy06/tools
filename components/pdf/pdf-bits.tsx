"use client";
import * as React from "react";
import { Lock } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdfjs, PasswordRequiredError, renderPage } from "@/lib/processors/pdf/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Alert, Spinner } from "@/components/ui/feedback";
import { cn } from "@/lib/utils/cn";

/** Opens a PDF with pdf.js, asking for a password when needed. */
export function usePdfjs(file: File | undefined) {
  const [doc, setDoc] = React.useState<PDFDocumentProxy | null>(null);
  const [needPassword, setNeedPassword] = React.useState<false | "ask" | "wrong">(false);
  const [password, setPassword] = React.useState<string | undefined>();
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  React.useEffect(() => { setPassword(undefined); setNeedPassword(false); }, [file]);
  React.useEffect(() => {
    setDoc(null); setError("");
    if (!file) return;
    let live = true; let opened: PDFDocumentProxy | null = null;
    setLoading(true);
    openPdfjs(file, password)
      .then((d) => { opened = d; if (live) { setDoc(d); setNeedPassword(false); } else void d.loadingTask.destroy(); })
      .catch((e) => { if (!live) return; if (e instanceof PasswordRequiredError) setNeedPassword(e.wrong ? "wrong" : "ask"); else setError(e.message); })
      .finally(() => live && setLoading(false));
    return () => { live = false; void opened?.loadingTask.destroy(); };
  }, [file, password]);
  return { doc, needPassword, setPassword, password, error, loading };
}

export function PasswordPrompt({ wrong, onSubmit }: { wrong?: boolean; onSubmit: (p: string) => void }) {
  const [v, setV] = React.useState("");
  return (
    <form className="space-y-2 rounded-lg border border-warning/40 bg-warning-soft p-4" onSubmit={(e) => { e.preventDefault(); onSubmit(v); }}>
      <p className="flex items-center gap-2 text-sm font-medium"><Lock className="size-4" /> This PDF is password-protected</p>
      <div className="flex max-w-md gap-2"><Input type="password" autoComplete="off" aria-label="PDF password" value={v} onChange={(e) => setV(e.target.value)} placeholder="Password" autoFocus /><Button type="submit" variant="primary">Open</Button></div>
      {wrong && <p className="text-sm text-danger">That password didn&apos;t work. Try again.</p>}
      <p className="text-xs text-fg-muted">The password is used only in this tab to decrypt the file.</p>
    </form>
  );
}

/** Lazily rendered page thumbnail. */
export function PageThumb({ doc, index, width = 140, rotation = 0, className, children }: { doc: PDFDocumentProxy; index: number; width?: number; rotation?: number; className?: string; children?: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [src, setSrc] = React.useState<string | null>(null);
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setVisible(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  React.useEffect(() => {
    if (!visible) return;
    let live = true;
    doc.getPage(index + 1).then(async (p) => {
      const vp = p.getViewport({ scale: 1 });
      const c = await renderPage(p, (width * 2) / vp.width);
      if (live) setSrc(c.toDataURL("image/jpeg", 0.8));
    }).catch(() => {});
    return () => { live = false; };
  }, [doc, index, width, visible]);
  return (
    <div ref={ref} className={cn("relative flex items-center justify-center", className)} style={{ width, minHeight: width * 1.3 }}>
      {src ? <img src={src} alt={`Page ${index + 1}`} className="max-h-full max-w-full border border-border bg-white shadow-sm transition-transform" style={{ transform: `rotate(${rotation}deg)` }} draggable={false} /> : <Spinner className="text-fg-subtle" />}
      {children}
    </div>
  );
}

export function PdfLoadState({ state }: { state: ReturnType<typeof usePdfjs> }) {
  if (state.needPassword) return <PasswordPrompt wrong={state.needPassword === "wrong"} onSubmit={state.setPassword} />;
  if (state.error) return <Alert tone="danger">{state.error}</Alert>;
  if (state.loading) return <p className="flex items-center gap-2 text-sm text-fg-muted"><Spinner /> Opening PDF…</p>;
  return null;
}
