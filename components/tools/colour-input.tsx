"use client";
import * as React from "react";
import { parseColour, rgbToHex, type RGB } from "@/lib/processors/colour/colour";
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
