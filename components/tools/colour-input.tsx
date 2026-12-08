"use client";
import * as React from "react";
import { fmt, parseColour, rgbToHex, textOn, type RGB } from "@/lib/processors/colour/colour";
import { CopyButton } from "@/components/tools/common";
import { cn } from "@/lib/utils/cn";

/** Text field + native colour picker that accepts any CSS colour syntax. */
export function ColourInput({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  className?: string;
}) {
  const id = React.useId();
  const parsed = parseColour(value);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">{label}</label>
      <div className={cn("flex h-10 items-center gap-2 rounded-md border bg-surface pl-1.5 pr-2 focus-within:ring-2 focus-within:ring-[var(--ring)]", parsed ? "border-border-strong" : "border-danger")}>
        <span className="relative size-7 shrink-0 overflow-hidden rounded border border-border checker">
          <span className="absolute inset-0" style={{ background: parsed ? `rgba(${parsed.r},${parsed.g},${parsed.b},${parsed.a})` : "transparent" }} />
          <input
            type="color"
            aria-label={`${label} picker`}
            value={parsed ? rgbToHex({ ...parsed, a: 1 }, false) : "#000000"}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </span>
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm outline-none" />
      </div>
      {!parsed && value && <span className="text-xs text-danger">Not a recognised colour</span>}
    </div>
  );
}

export function Swatch({ c, className, label }: { c: RGB; className?: string; label?: string }) {
  return <span title={label ?? rgbToHex(c)} className={cn("inline-block rounded border border-border", className)} style={{ background: `rgba(${c.r},${c.g},${c.b},${c.a})` }} />;
}

/** Every common notation for a colour, each copyable. */
export function ColourFormats({ c, highlight }: { c: RGB; highlight?: string }) {
  const rows = (Object.keys(fmt) as (keyof typeof fmt)[]).map((k) => [k, fmt[k](c)] as const);
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {rows.map(([k, v]) => (
        <li key={k} className={cn("flex items-center gap-3 px-3 py-2", highlight === k && "bg-accent-soft")}>
          <span className="w-14 text-xs font-medium uppercase text-fg-muted">{k}</span>
          <code className="min-w-0 flex-1 truncate font-mono text-sm">{v}</code>
          <CopyButton text={v} size="icon-sm" variant="ghost" label={`Copy ${k}`} />
        </li>
      ))}
    </ul>
  );
}

/** Row of large swatches with hex labels; click copies. */
export function SwatchRow({ colours, onPick, tall = false }: { colours: RGB[]; onPick?: (c: RGB) => void; tall?: boolean }) {
  const [copied, setCopied] = React.useState<number | null>(null);
  return (
    <div className="flex overflow-hidden rounded-lg border border-border">
      {colours.map((c, i) => {
        const hex = rgbToHex(c);
        return (
          <button
            key={i}
            type="button"
            className={cn("group flex min-w-0 flex-1 flex-col items-center justify-end gap-0.5 p-2 text-[11px] font-mono transition-[flex] hover:flex-[1.4]", tall ? "h-40" : "h-24")}
            style={{ background: hex, color: textOn(c) }}
            onClick={() => {
              onPick?.(c);
              void navigator.clipboard?.writeText(hex).catch(() => {});
              setCopied(i);
              setTimeout(() => setCopied(null), 1000);
            }}
            title={`${hex} — click to copy`}
          >
            <span className="truncate">{copied === i ? "Copied" : hex}</span>
          </button>
        );
      })}
    </div>
  );
}
