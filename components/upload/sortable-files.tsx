"use client";
import * as React from "react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/files/format";
import { useObjectUrl } from "@/hooks/use-object-url";

function Thumb({ file }: { file: File }) {
  const url = useObjectUrl(file.type.startsWith("image/") ? file : null);
  return url ? <img src={url} alt="" className="size-10 rounded border border-border object-cover" /> : <span className="grid size-10 place-items-center rounded border border-border bg-surface-2 text-[10px] font-semibold uppercase text-fg-muted">{file.name.split(".").pop()?.slice(0, 4)}</span>;
}

/** Reorderable file list (drag, or the up/down buttons for keyboard users). */
export function SortableFiles({ files, onChange, extra }: { files: File[]; onChange: (f: File[]) => void; extra?: (f: File, i: number) => React.ReactNode }) {
  const [dragI, setDragI] = React.useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return;
    const next = files.slice();
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    onChange(next);
  };
  return (
    <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
      {files.map((f, i) => (
        <li
          key={`${f.name}-${f.size}-${f.lastModified}-${i}`}
          draggable
          onDragStart={() => setDragI(i)}
          onDragOver={(e) => { e.preventDefault(); if (dragI !== null && dragI !== i) { move(dragI, i); setDragI(i); } }}
          onDragEnd={() => setDragI(null)}
          className={`flex items-center gap-3 px-2 py-2 text-sm ${dragI === i ? "bg-accent-soft" : ""}`}
        >
          <GripVertical className="size-4 shrink-0 cursor-grab text-fg-subtle" aria-hidden />
          <span className="w-6 text-right font-mono text-xs text-fg-muted">{i + 1}</span>
          <Thumb file={f} />
          <span className="min-w-0 flex-1 truncate" title={f.name}>{f.name}</span>
          {extra?.(f, i)}
          <span className="hidden font-mono text-xs text-fg-muted sm:inline">{formatBytes(f.size)}</span>
          <Button size="icon-sm" variant="ghost" aria-label={`Move ${f.name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Move ${f.name} down`} disabled={i === files.length - 1} onClick={() => move(i, i + 1)}><ArrowDown /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((_, j) => j !== i))}><X /></Button>
        </li>
      ))}
    </ol>
  );
}
