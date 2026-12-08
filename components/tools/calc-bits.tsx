"use client";
import * as React from "react";
import { Input, Label } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";

/** Numeric input that keeps the raw string so users can type "1.", "-" etc. */
export function NumField({
  label, value, onChange, suffix, prefix, hint, className, min, step, placeholder,
}: {
  label: React.ReactNode; value: string; onChange: (v: string) => void; suffix?: React.ReactNode; prefix?: React.ReactNode;
  hint?: React.ReactNode; className?: string; min?: number; step?: number | "any"; placeholder?: string;
}) {
  const id = React.useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center rounded-md border border-border-strong bg-surface focus-within:ring-2 focus-within:ring-[var(--ring)]">
        {prefix && <span className="pl-3 text-sm text-fg-muted">{prefix}</span>}
        <Input
          id={id} type="text" inputMode="decimal" value={value} placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)} min={min} step={step}
          className="border-0 bg-transparent tabular-nums shadow-none focus-visible:ring-0"
        />
        {suffix && <span className="pr-3 text-sm whitespace-nowrap text-fg-muted">{suffix}</span>}
      </div>
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </div>
  );
}

/** Parses user input like "1,50,000" or "12.5" → number, or NaN. */
export function num(v: string): number {
  if (v == null) return NaN;
  const s = String(v).replace(/[,\s_₹$]/g, "");
  if (s === "" || s === "-" || s === ".") return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 });
export const money = (v: number, sym = "₹") => (Number.isFinite(v) ? `${v < 0 ? "−" : ""}${sym}${inr.format(Math.abs(v))}` : "—");
export const fmt = (v: number, digits = 4) =>
  Number.isFinite(v) ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(v) : "—";
export const fmtPlain = (v: number) => (Number.isFinite(v) ? plain.format(v) : "—");

export function BigResult({ label, value, sub, className }: { label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border border-accent/30 bg-accent-soft px-4 py-3", className)} aria-live="polite">
      <div className="text-xs font-medium text-fg-muted">{label}</div>
      <div className="mt-0.5 break-all text-2xl font-semibold tabular-nums tracking-tight text-fg sm:text-3xl">{value}</div>
      {sub && <div className="mt-1 text-sm text-fg-muted">{sub}</div>}
    </div>
  );
}
