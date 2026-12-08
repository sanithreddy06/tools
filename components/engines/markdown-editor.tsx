"use client";
import * as React from "react";
import { Bold, Code, Heading2, Italic, Link2, List, ListOrdered, Quote, Table } from "lucide-react";
import { MarkdownView } from "@/components/preview/markdown-view";
import { TextInputPane } from "@/components/tools/text-pane";
import { Button } from "@/components/ui/button";
import { Textarea, Segmented } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import { downloadText } from "@/lib/files/download";
import { markdownToSafeHtml } from "@/lib/processors/code/sanitize";
import { textStats } from "@/lib/processors/text/basic";
import { useLocalStore } from "@/hooks/use-local-store";
import { cfg, type EngineProps } from "./types";

const SAMPLE = `# Project notes

Write **Markdown** on the left and see it rendered on the right. Everything is *autosaved* in this browser.

## Checklist

- [x] Draft the outline
- [ ] Review with the team

| Tool | Category |
| --- | --- |
| Merge PDF | PDF |
| JSON formatter | Developer |

> Tip: select text and use the toolbar.

\`\`\`js
const greeting = "namaste";
\`\`\`
`;

type Wrap = { before: string; after?: string; line?: boolean; placeholder?: string };
const ACTIONS: { icon: React.ReactNode; label: string; w: Wrap }[] = [
  { icon: <Bold />, label: "Bold", w: { before: "**", after: "**", placeholder: "bold" } },
  { icon: <Italic />, label: "Italic", w: { before: "_", after: "_", placeholder: "italic" } },
  { icon: <Heading2 />, label: "Heading", w: { before: "## ", line: true } },
  { icon: <Link2 />, label: "Link", w: { before: "[", after: "](https://)", placeholder: "link text" } },
  { icon: <List />, label: "Bulleted list", w: { before: "- ", line: true } },
  { icon: <ListOrdered />, label: "Numbered list", w: { before: "1. ", line: true } },
  { icon: <Quote />, label: "Quote", w: { before: "> ", line: true } },
  { icon: <Code />, label: "Code", w: { before: "`", after: "`", placeholder: "code" } },
  { icon: <Table />, label: "Table", w: { before: "\n| Column | Column |\n| --- | --- |\n| Cell | Cell |\n", placeholder: "" } },
];

export default function MarkdownEditorEngine({ tool }: EngineProps) {
  const previewOnly = cfg(tool, "mode", "editor") === "preview";
  const [md, setMd] = useLocalStore<string>(previewOnly ? "md-preview:doc" : "md-editor:doc", previewOnly ? "" : SAMPLE);
  const [view, setView] = React.useState<"split" | "edit" | "preview">("split");
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const words = textStats(md).words;

  const apply = (w: Wrap) => {
    const ta = ref.current;
    if (!ta) return;
    const s = ta.selectionStart, e = ta.selectionEnd;
    const sel = md.slice(s, e) || w.placeholder || "";
    let next: string, cursor: number;
    if (w.line) {
      const ls = md.lastIndexOf("\n", s - 1) + 1;
      next = md.slice(0, ls) + w.before + md.slice(ls);
      cursor = e + w.before.length;
    } else {
      next = md.slice(0, s) + w.before + sel + (w.after ?? "") + md.slice(e);
      cursor = s + w.before.length + sel.length;
    }
    setMd(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(cursor, cursor);
    });
  };

  const exportHtml = async () => {
    const body = await markdownToSafeHtml(md);
    downloadText(`<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Document</title>\n<style>body{font:16px/1.6 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}pre{background:#f5f5f4;padding:1rem;overflow:auto}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:.3rem .6rem}</style></head><body>\n${body}\n</body></html>`, "document.html", "text/html");
  };

  if (previewOnly)
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <TextInputPane label="Markdown" value={md} onChange={setMd} sample={SAMPLE} accept=".md,.markdown,.txt" rows={22} />
        <div className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-3 py-1.5"><span className="text-[13px] font-semibold">Preview</span><span className="text-xs text-fg-muted">{words} words</span></div>
          <MarkdownView source={md} className="max-h-[640px] overflow-auto p-5" />
        </div>
      </div>
    );

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        {ACTIONS.map((a) => (
          <Button key={a.label} size="icon-sm" variant="ghost" onClick={() => apply(a.w)} aria-label={a.label} title={a.label}>{a.icon}</Button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <span className="hidden text-xs text-fg-muted sm:inline">{words} words · autosaved</span>
          <Segmented size="sm" value={view} onChange={setView} label="Layout" options={[{ value: "edit", label: "Write" }, { value: "split", label: "Split" }, { value: "preview", label: "Preview" }]} />
          <CopyButton text={md} variant="ghost" />
          <Button size="sm" variant="outline" onClick={() => downloadText(md, "document.md", "text/markdown")}>.md</Button>
          <Button size="sm" variant="outline" onClick={exportHtml}>.html</Button>
        </div>
      </div>
      <div className={view === "split" ? "grid md:grid-cols-2" : ""}>
        {view !== "preview" && (
          <Textarea ref={ref} value={md} onChange={(e) => setMd(e.target.value)} rows={26} aria-label="Markdown source" className="min-h-[520px] rounded-none border-0 md:border-r" />
        )}
        {view !== "edit" && <MarkdownView source={md} className="max-h-[640px] min-h-[520px] overflow-auto p-5" />}
      </div>
    </div>
  );
}
