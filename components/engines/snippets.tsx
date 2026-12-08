"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Badge } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import { LocalBackup, isArrayOf, uid } from "@/components/tools/local-data";
import { useLocalStore } from "@/hooks/use-local-store";
import type { EngineProps } from "./types";

interface Snip { id: string; title: string; body: string; tags: string[]; used: number }

/** Fills {placeholders} like {name} or {date}. */
function fill(body: string, vals: Record<string, string>) {
  return body.replace(/\{(\w+)\}/g, (m, k) => (k === "date" && !vals[k] ? new Date().toLocaleDateString() : vals[k] ?? m));
}

export default function SnippetsEngine(_: EngineProps) {
  const [snips, setSnips] = useLocalStore<Snip[]>("snippets", []);
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Snip | null>(null);
  const [vals, setVals] = React.useState<Record<string, string>>({});
  const save = () => { if (!editing || !editing.body.trim()) return; setSnips(snips.some((s) => s.id === editing.id) ? snips.map((s) => (s.id === editing.id ? editing : s)) : [editing, ...snips]); setEditing(null); };
  const shown = snips.filter((s) => !q || `${s.title} ${s.body} ${s.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.used - a.used);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-sm" placeholder="Search snippets" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search snippets" />
        <Button variant="primary" onClick={() => setEditing({ id: uid(), title: "", body: "", tags: [], used: 0 })}><Plus /> New snippet</Button>
      </div>
      {editing && (
        <div className="space-y-3 rounded-lg border border-accent bg-surface p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title"><Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} autoFocus /></Field>
            <Field label="Tags"><Input value={editing.tags.join(", ")} onChange={(e) => setEditing({ ...editing, tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })} placeholder="email, support" /></Field>
          </div>
          <Field label="Text" hint="Use {placeholders} like {name}; {date} fills today's date."><Textarea rows={6} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} /></Field>
          <div className="flex gap-2"><Button variant="primary" onClick={save} disabled={!editing.body.trim()}>Save</Button><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button></div>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((s) => {
          const keys = [...new Set([...s.body.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => k !== "date"))];
          const out = fill(s.body, vals);
          return (
            <div key={s.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 truncate font-medium">{s.title || s.body.split("\n")[0].slice(0, 50)}</p>
                {s.tags.map((t) => <Badge key={t}>{t}</Badge>)}
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-sans text-sm text-fg-muted">{out}</pre>
              {keys.length > 0 && <div className="flex flex-wrap gap-2">{keys.map((k) => <Input key={k} className="w-36" placeholder={k} value={vals[k] ?? ""} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))} aria-label={k} />)}</div>}
              <div className="flex gap-1">
                <span onClickCapture={() => setSnips(snips.map((x) => (x.id === s.id ? { ...x, used: x.used + 1 } : x)))}><CopyButton text={out} size="sm" /></span>
                <Button size="sm" variant="ghost" onClick={() => setEditing(s)}>Edit</Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete snippet" onClick={() => setSnips(snips.filter((x) => x.id !== s.id))}><Trash2 /></Button>
              </div>
            </div>
          );
        })}
      </div>
      {!snips.length && !editing && <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-fg-muted">No snippets yet. Save replies, addresses, signatures or code you reuse.</p>}
      <LocalBackup name="snippets" data={snips} onImport={setSnips} validate={(d): d is Snip[] => isArrayOf(d, ["id", "body"])} />
    </div>
  );
}
