"use client";
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { parseJson } from "@/lib/processors/data/structured";
import { TextInputPane } from "@/components/tools/text-pane";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

const SAMPLE = JSON.stringify({ store: { name: "Chai Point", open: true, rating: 4.6, address: { city: "Bengaluru", pin: "560001" }, menu: [{ item: "Masala chai", price: 40, tags: ["hot", "classic"] }, { item: "Samosa", price: 25, tags: [] }, { item: "Filter coffee", price: 45, tags: ["hot"] }], manager: null } }, null, 2);

const keyPath = (parent: string, k: string | number) => (typeof k === "number" ? `${parent}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${parent}.${k}` : `${parent}[${JSON.stringify(k)}]`);

function typeOf(v: unknown) {
  return v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
}

function matches(v: unknown, k: string, q: string): boolean {
  if (!q) return true;
  if (k.toLowerCase().includes(q)) return true;
  if (v !== null && typeof v === "object") return Object.entries(v as object).some(([ck, cv]) => matches(cv, ck, q));
  return String(v).toLowerCase().includes(q);
}

function Node({ k, v, path, depth, open, q, onSelect, selected }: { k: string | number | null; v: unknown; path: string; depth: number; open: number; q: string; onSelect: (p: string, v: unknown) => void; selected: string }) {
  const t = typeOf(v);
  const isObj = t === "object" || t === "array";
  // Manual toggles last until the "expand to depth" level or the search changes.
  const resetKey = `${open}|${q}|${depth}`;
  const [toggle, setToggle] = React.useState<{ key: string; v: boolean } | null>(null);
  const expanded = toggle?.key === resetKey ? toggle.v : depth < open || !!q;
  const setExpanded = (v: boolean | ((x: boolean) => boolean)) => setToggle({ key: resetKey, v: typeof v === "function" ? v(expanded) : v });
  if (q && !matches(v, String(k ?? ""), q)) return null;
  const entries = isObj ? Object.entries(v as object) : [];
  const label = k === null ? "root" : String(k);
  const valColor = { string: "text-success", number: "text-accent", boolean: "text-warning", null: "text-fg-subtle" }[t as "string"] ?? "";
  return (
    <li>
      <div
        className={cn("flex cursor-pointer items-start gap-1 rounded px-1 py-0.5 hover:bg-surface-3", selected === path && "bg-accent-soft")}
        onClick={() => { onSelect(path, v); if (isObj) setExpanded(!expanded); }}
        role="treeitem"
        aria-expanded={isObj ? expanded : undefined}
        aria-selected={selected === path}
      >
        <ChevronRight className={cn("mt-0.5 size-3.5 shrink-0 text-fg-subtle transition-transform", !isObj && "invisible", expanded && "rotate-90")} />
        <span className={cn("shrink-0", typeof k === "number" ? "text-fg-subtle" : "text-fg")}>{label}</span>
        <span className="text-fg-subtle">:</span>
        {isObj ? (
          <span className="text-fg-subtle">{t === "array" ? `[${entries.length}]` : `{${entries.length}}`}</span>
        ) : (
          <span className={cn("min-w-0 break-all", valColor)}>{t === "string" ? JSON.stringify(v) : String(v)}</span>
        )}
      </div>
      {isObj && expanded && (
        <ul className="ml-3 border-l border-border pl-2" role="group">
          {entries.slice(0, 1000).map(([ck, cv]) => (
            <Node key={ck} k={t === "array" ? Number(ck) : ck} v={cv} path={keyPath(path, t === "array" ? Number(ck) : ck)} depth={depth + 1} open={open} q={q} onSelect={onSelect} selected={selected} />
          ))}
          {entries.length > 1000 && <li className="px-1 text-fg-subtle">… {entries.length - 1000} more items not shown</li>}
        </ul>
      )}
    </li>
  );
}

export default function JsonTreeEngine(_: EngineProps) {
  const [text, setText] = React.useState("");
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(2);
  const [sel, setSel] = React.useState<{ path: string; v: unknown }>({ path: "$", v: undefined });
  const res = React.useMemo(() => {
    if (!text.trim()) return null;
    try {
      return { ok: true as const, v: parseJson(text) };
    } catch (e) {
      return { ok: false as const, error: (e as Error).message };
    }
  }, [text]);
  return (
    <div className="space-y-4">
      <TextInputPane label="JSON" value={text} onChange={setText} sample={SAMPLE} rows={8} />
      {res && !res.ok && <Alert tone="danger">{res.error}</Alert>}
      {res?.ok && (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="rounded-lg border border-border bg-surface">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
              <Input value={q} onChange={(e) => setQ(e.target.value.toLowerCase())} placeholder="Search keys and values" className="h-8 max-w-60" aria-label="Search JSON" />
              <Button size="sm" variant="ghost" onClick={() => setOpen(99)}>Expand all</Button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(1)}>Collapse</Button>
            </div>
            <ul className="max-h-[560px] overflow-auto p-2 font-mono text-[12.5px]" role="tree" aria-label="JSON tree">
              <Node k={null} v={res.v} path="$" depth={0} open={open} q={q} onSelect={(path, v) => setSel({ path, v })} selected={sel.path} />
            </ul>
          </div>
          <div className="space-y-3 rounded-lg border border-border bg-surface p-4 lg:sticky lg:top-20 lg:self-start">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-fg-muted">Path <CopyButton text={sel.path} size="icon-sm" variant="ghost" label="Copy path" /></div>
              <code className="block break-all font-mono text-[12.5px]">{sel.path}</code>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-fg-muted">Value ({typeOf(sel.path === "$" ? res.v : sel.v)}) <CopyButton text={() => JSON.stringify(sel.path === "$" ? res.v : sel.v, null, 2)} size="icon-sm" variant="ghost" label="Copy value" /></div>
              <pre className="max-h-64 overflow-auto rounded bg-surface-2 p-2 font-mono text-[12px]">{JSON.stringify(sel.path === "$" ? res.v : sel.v, null, 2)?.slice(0, 5000)}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
