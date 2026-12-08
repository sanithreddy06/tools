"use client";
import * as React from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { Table } from "@/lib/processors/data/csv";

const ROW_H = 32;

/**
 * Virtualised table: renders only visible rows so files with hundreds of
 * thousands of rows stay responsive. Optional inline editing.
 */
export function DataGrid({
  table, height = 440, onSort, sort, onEdit, highlight, rowIndex,
}: {
  table: Table;
  height?: number;
  sort?: { col: number; desc: boolean } | null;
  onSort?: (col: number) => void;
  onEdit?: (row: number, col: number, value: string) => void;
  highlight?: Set<number>;
  /** Maps displayed row -> original row number for the # column. */
  rowIndex?: number[];
}) {
  const [top, setTop] = React.useState(0);
  const n = table.rows.length;
  const start = Math.max(0, Math.floor(top / ROW_H) - 10);
  const end = Math.min(n, start + Math.ceil(height / ROW_H) + 20);
  const cols = table.headers.length;
  const template = `56px repeat(${cols}, minmax(120px, 1fr))`;
  return (
    <div className="overflow-auto rounded-lg border border-border bg-surface text-sm" style={{ height: Math.min(height, ROW_H * (n + 1) + 2) }} onScroll={(e) => setTop(e.currentTarget.scrollTop)} role="table" aria-rowcount={n + 1} aria-colcount={cols}>
      <div className="sticky top-0 z-10 grid border-b border-border bg-surface-2 font-medium" style={{ gridTemplateColumns: template, minWidth: 56 + cols * 120 }} role="row">
        <div className="px-2 py-1.5 text-xs text-fg-muted" role="columnheader">#</div>
        {table.headers.map((h, c) => (
          <div key={c} role="columnheader" className="truncate px-2 py-1.5" title={h}>
            {onSort ? <button type="button" className="inline-flex max-w-full items-center gap-1 truncate hover:text-accent" onClick={() => onSort(c)}>{h}{sort?.col === c && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}</button> : h}
          </div>
        ))}
      </div>
      <div style={{ height: n * ROW_H, position: "relative", minWidth: 56 + cols * 120 }}>
        {table.rows.slice(start, end).map((r, k) => {
          const i = start + k;
          return (
            <div key={i} role="row" className={cn("absolute inset-x-0 grid border-b border-border/60", highlight?.has(i) && "bg-warning/10")} style={{ top: i * ROW_H, height: ROW_H, gridTemplateColumns: template }}>
              <div className="px-2 py-1.5 text-xs tabular-nums text-fg-subtle" role="cell">{(rowIndex?.[i] ?? i) + 1}</div>
              {table.headers.map((_, c) => onEdit
                ? <input key={c} role="cell" aria-label={`Row ${i + 1}, ${table.headers[c]}`} className="min-w-0 border-l border-border/40 bg-transparent px-2 font-mono text-xs focus:bg-accent-soft focus:outline-none" value={r[c] ?? ""} onChange={(e) => onEdit(i, c, e.target.value)} />
                : <div key={c} role="cell" className="truncate px-2 py-1.5 font-mono text-xs" title={(r[c] ?? "").length > 40 ? r[c] : undefined}>{r[c]}</div>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
