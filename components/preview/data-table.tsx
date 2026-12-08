"use client";
import * as React from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const ROW_H = 32;

/**
 * Virtualised table: only rows in view are rendered, so tables with hundreds
 * of thousands of rows stay responsive. Optional column sort and cell editing.
 */
export function DataTable({
  headers,
  rows,
  height = 480,
  sortable = false,
  editable = false,
  onEdit,
  onHeaderEdit,
  rowNumbers = true,
  highlightRows,
}: {
  headers: string[];
  rows: string[][];
  height?: number;
  sortable?: boolean;
  editable?: boolean;
  onEdit?: (row: number, col: number, value: string) => void;
  onHeaderEdit?: (col: number, value: string) => void;
  rowNumbers?: boolean;
  highlightRows?: Set<number>;
}) {
  const [scroll, setScroll] = React.useState(0);
  const [sort, setSort] = React.useState<{ col: number; dir: 1 | -1 } | null>(null);
  const order = React.useMemo(() => {
    const idx = rows.map((_, i) => i);
    if (!sort) return idx;
    const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    return idx.sort((a, b) => {
      const x = rows[a][sort.col] ?? "", y = rows[b][sort.col] ?? "";
      const nx = Number(x), ny = Number(y);
      const c = x !== "" && y !== "" && !isNaN(nx) && !isNaN(ny) ? nx - ny : coll.compare(x, y);
      return c * sort.dir;
    });
  }, [rows, sort]);
  const start = Math.max(0, Math.floor(scroll / ROW_H) - 10);
  const end = Math.min(order.length, start + Math.ceil(height / ROW_H) + 20);
  const colW = headers.map((h, i) => Math.min(320, Math.max(80, 12 + 8 * Math.max(h.length, ...rows.slice(0, 200).map((r) => Math.min(40, (r[i] ?? "").length))))));
  const totalW = colW.reduce((a, b) => a + b, 0) + (rowNumbers ? 56 : 0);

  return (
    <div className="overflow-auto rounded-lg border border-border bg-surface" style={{ height }} onScroll={(e) => setScroll(e.currentTarget.scrollTop)} role="grid" aria-rowcount={rows.length + 1} aria-colcount={headers.length}>
      <div style={{ width: totalW, minWidth: "100%" }}>
        <div className="sticky top-0 z-10 flex border-b border-border bg-surface-2 text-xs font-medium text-fg-muted" role="row">
          {rowNumbers && <div className="w-14 shrink-0 px-2 py-2 text-right" role="columnheader">#</div>}
          {headers.map((h, i) => (
            <div key={i} style={{ width: colW[i] }} className="shrink-0 truncate border-l border-border px-2 py-2" role="columnheader" aria-sort={sort?.col === i ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
              {onHeaderEdit ? (
                <input value={h} onChange={(e) => onHeaderEdit(i, e.target.value)} className="w-full bg-transparent font-medium text-fg outline-none" aria-label={`Column ${i + 1} name`} />
              ) : sortable ? (
                <button className="flex w-full items-center gap-1 truncate text-left hover:text-fg" onClick={() => setSort((s) => (s?.col === i ? (s.dir === 1 ? { col: i, dir: -1 } : null) : { col: i, dir: 1 }))}>
                  <span className="truncate">{h}</span>
                  {sort?.col === i && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                </button>
              ) : (
                <span title={h}>{h}</span>
              )}
            </div>
          ))}
        </div>
        <div style={{ height: order.length * ROW_H, position: "relative" }}>
          {order.slice(start, end).map((ri, k) => (
            <div key={ri} role="row" className={cn("absolute left-0 flex w-full border-b border-border/60 text-[13px]", highlightRows?.has(ri) && "bg-warning-soft")} style={{ top: (start + k) * ROW_H, height: ROW_H }}>
              {rowNumbers && <div className="w-14 shrink-0 px-2 py-1.5 text-right font-mono text-xs text-fg-subtle" role="rowheader">{ri + 1}</div>}
              {headers.map((_, ci) => (
                <div key={ci} style={{ width: colW[ci] }} className="shrink-0 truncate border-l border-border/60 px-2 py-1.5" role="gridcell" title={rows[ri][ci]}>
                  {editable ? (
                    <input value={rows[ri][ci] ?? ""} onChange={(e) => onEdit?.(ri, ci, e.target.value)} className="w-full bg-transparent outline-none focus:bg-accent-soft" aria-label={`Row ${ri + 1}, ${headers[ci]}`} />
                  ) : (
                    rows[ri][ci]
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
