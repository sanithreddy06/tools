"use client";
import * as React from "react";
import { ClipboardPaste, Pin, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import { uid } from "@/components/tools/local-data";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

interface Item { id: string; text: string; at: number; pinned?: boolean }

/** Session-only: items live in component state and disappear when the tab closes. */
export default function ClipboardEngine(_: EngineProps) {
  const [items, setItems] = React.useState<Item[]>([]);
  const [draft, setDraft] = React.useState("");
  const [q, setQ] = React.useState("");
  const [err, setErr] = React.useState("");
  const add = (text: string) => {
    if (!text.trim()) return;
    setItems((xs) => [{ id: uid(), text, at: Date.now() }, ...xs.filter((x) => x.text !== text)].slice(0, 200));
  };
  const pasteFromClipboard = async () => {
    setErr("");
    try { add(await navigator.clipboard.readText()); }
    catch { setErr("The browser didn't allow reading the clipboard. Paste with Ctrl+V (⌘V) into the box instead."); }
  };
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [contenteditable]")) return;
      const t = e.clipboardData?.getData("text/plain");
      if (t) add(t);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);
  const shown = items.filter((i) => !q || i.text.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.at - a.at);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Textarea rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste or type text, then press Add. You can also press Ctrl+V anywhere on this page." aria-label="New clipboard item" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { add(draft); setDraft(""); } }} />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => { add(draft); setDraft(""); }} disabled={!draft.trim()}>Add</Button>
          <Button variant="outline" onClick={pasteFromClipboard}><ClipboardPaste /> Paste from clipboard</Button>
          {items.length > 0 && <Button variant="ghost" onClick={() => setItems((xs) => xs.filter((x) => x.pinned))}>Clear unpinned</Button>}
        </div>
      </div>
      {err && <Alert tone="info">{err}</Alert>}
      {items.length > 3 && <Input placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" className="max-w-sm" />}
      <ul className="space-y-2">
        {shown.map((i) => (
          <li key={i.id} className={cn("flex items-start gap-2 rounded-lg border bg-surface p-3", i.pinned ? "border-accent" : "border-border")}>
            <pre className="min-w-0 flex-1 whitespace-pre-wrap break-words font-sans text-sm">{i.text.length > 1200 ? `${i.text.slice(0, 1200)}…` : i.text}</pre>
            <CopyButton text={i.text} size="icon-sm" variant="ghost" />
            <Button size="icon-sm" variant="ghost" aria-pressed={!!i.pinned} aria-label={i.pinned ? "Unpin" : "Pin"} onClick={() => setItems((xs) => xs.map((x) => (x.id === i.id ? { ...x, pinned: !x.pinned } : x)))}><Pin className={i.pinned ? "fill-current" : ""} /></Button>
            <Button size="icon-sm" variant="ghost" aria-label="Delete" onClick={() => setItems((xs) => xs.filter((x) => x.id !== i.id))}><Trash2 /></Button>
          </li>
        ))}
      </ul>
      {!items.length && <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-fg-muted">Nothing collected yet. Items stay only in this tab and are never saved or sent anywhere.</p>}
    </div>
  );
}
