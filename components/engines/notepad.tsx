"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Textarea } from "@/components/ui/field";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { LocalBackup, isArrayOf, uid } from "@/components/tools/local-data";
import { useLocalStore } from "@/hooks/use-local-store";
import { markdownToSafeHtml } from "@/lib/processors/code/sanitize";
import { sanitizeFilename } from "@/lib/files/format";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

interface Note { id: string; body: string; updated: number; tags?: string[] }
const titleOf = (n: Note) => n.body.trim().split("\n")[0].replace(/^#+\s*/, "").slice(0, 60) || "Untitled";

export default function NotepadEngine({ tool }: EngineProps) {
  const md = cfg(tool, "mode", "plain") === "markdown";
  const [notes, setNotes] = useLocalStore<Note[]>(md ? "notes-md" : "notes-plain", []);
  const [activeId, setActive] = useLocalStore<string | null>(md ? "notes-md-active" : "notes-plain-active", null);
  const [q, setQ] = React.useState("");
  const [view, setView] = React.useState<"edit" | "split" | "preview">("split");
  const [html, setHtml] = React.useState("");
  const active = notes.find((n) => n.id === activeId) ?? notes[0];
  const add = () => { const n = { id: uid(), body: "", updated: Date.now(), tags: [] }; setNotes([n, ...notes]); setActive(n.id); };
  const update = (patch: Partial<Note>) => active && setNotes(notes.map((n) => (n.id === active.id ? { ...n, ...patch, updated: Date.now() } : n)));
  const remove = (id: string) => { setNotes(notes.filter((n) => n.id !== id)); if (id === active?.id) setActive(null); };
  React.useEffect(() => { if (!notes.length) add(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!md || !active) return;
    let live = true;
    const t = setTimeout(() => markdownToSafeHtml(active.body).then((h) => live && setHtml(h)), 120);
    return () => { live = false; clearTimeout(t); };
  }, [md, active?.body]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = notes.filter((n) => !q || n.body.toLowerCase().includes(q.toLowerCase()) || n.tags?.some((t) => t.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.updated - a.updated);
  const words = active?.body.trim() ? active.body.trim().split(/\s+/).length : 0;
  return (
    <div className="space-y-3">
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-2">
          <div className="flex gap-2"><Input placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" /><Button size="icon-sm" variant="outline" aria-label="New note" onClick={add}><Plus /></Button></div>
          <ul className="max-h-[28rem] space-y-1 overflow-auto">
            {shown.map((n) => (
              <li key={n.id} className={cn("group flex items-center rounded-md", n.id === active?.id ? "bg-accent-soft" : "hover:bg-surface-2")}>
                <button type="button" className="min-w-0 flex-1 px-2.5 py-2 text-left" onClick={() => setActive(n.id)}>
                  <span className="block truncate text-sm font-medium">{titleOf(n)}</span>
                  <span className="block text-[11px] text-fg-muted">{new Date(n.updated).toLocaleString()}{n.tags?.length ? ` · ${n.tags.join(", ")}` : ""}</span>
                </button>
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${titleOf(n)}`} className="opacity-60 group-hover:opacity-100" onClick={() => remove(n.id)}><Trash2 /></Button>
              </li>
            ))}
          </ul>
        </aside>
        {active && (
          <div className="min-w-0 space-y-2">
            {md && (
              <div className="flex flex-wrap items-center gap-3">
                <Segmented label="View" value={view} onChange={setView} options={[{ value: "edit", label: "Write" }, { value: "split", label: "Split" }, { value: "preview", label: "Preview" }]} />
                <Input className="max-w-xs" placeholder="Tags, comma-separated" value={(active.tags ?? []).join(", ")} onChange={(e) => update({ tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })} aria-label="Tags" />
              </div>
            )}
            <div className={cn("grid gap-3", md && view === "split" && "lg:grid-cols-2")}>
              {(!md || view !== "preview") && <Textarea value={active.body} onChange={(e) => update({ body: e.target.value })} rows={20} className={cn("min-h-[24rem] text-[15px] leading-relaxed", md && "font-mono text-sm")} placeholder={md ? "# Title\n\nWrite Markdown here…" : "Start typing. Notes save automatically."} aria-label="Note" autoFocus />}
              {md && view !== "edit" && <div className="prose-tool min-h-[24rem] overflow-auto rounded-lg border border-border bg-surface p-4" dangerouslySetInnerHTML={{ __html: html }} />}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-fg-muted">{words.toLocaleString()} words · {active.body.length.toLocaleString()} characters · saved</span>
              <span className="flex-1" />
              <CopyButton text={active.body} size="sm" />
              <DownloadButton size="sm" variant="outline" text={active.body} filename={`${sanitizeFilename(titleOf(active))}.${md ? "md" : "txt"}`} mime={md ? "text/markdown" : "text/plain"} />
            </div>
          </div>
        )}
      </div>
      <LocalBackup name={md ? "markdown-notes" : "notes"} data={notes} onImport={setNotes} validate={(d): d is Note[] => isArrayOf(d, ["id", "body"])} />
    </div>
  );
}
