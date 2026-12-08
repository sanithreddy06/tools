"use client";
import * as React from "react";
import { Input, Label, Select } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import { Alert } from "@/components/ui/feedback";
import type { EngineProps } from "./types";

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
export function parseBig(s: string, base: number): bigint {
  let t = s.trim().toLowerCase().replace(/[\s_]/g, "");
  let neg = false;
  if (t.startsWith("-")) { neg = true; t = t.slice(1); }
  if (base === 16) t = t.replace(/^0x/, ""); if (base === 2) t = t.replace(/^0b/, ""); if (base === 8) t = t.replace(/^0o/, "");
  if (!t) throw new Error("Enter a number");
  let v = 0n; const B = BigInt(base);
  for (const ch of t) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) throw new Error(`“${ch}” is not a valid base-${base} digit`);
    v = v * B + BigInt(d);
  }
  return neg ? -v : v;
}
const group = (s: string, n: number) => s.replace(new RegExp(`\\B(?=(.{${n}})+$)`, "g"), " ");

export default function NumberBaseEngine(_: EngineProps) {
  const [value, setValue] = React.useState("255");
  const [base, setBase] = React.useState(10);
  const [custom, setCustom] = React.useState(36);
  let v: bigint | null = null; let err = "";
  try { v = parseBig(value, base); } catch (e) { err = (e as Error).message; }
  const rows: [string, number][] = [["Binary", 2], ["Octal", 8], ["Decimal", 10], ["Hexadecimal", 16], [`Base ${custom}`, custom]];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[1fr_200px]">
        <div className="space-y-1.5"><Label htmlFor="nb-in">Number</Label><Input id="nb-in" value={value} onChange={(e) => setValue(e.target.value)} className="font-mono" spellCheck={false} /></div>
        <div className="space-y-1.5"><Label htmlFor="nb-base">Input base</Label>
          <Select id="nb-base" value={base} onChange={(e) => setBase(+e.target.value)}>{Array.from({ length: 35 }, (_, i) => i + 2).map((b) => <option key={b} value={b}>{b === 2 ? "2 (binary)" : b === 8 ? "8 (octal)" : b === 10 ? "10 (decimal)" : b === 16 ? "16 (hex)" : b}</option>)}</Select>
        </div>
      </div>
      {err && value.trim() && <Alert tone="danger">{err}</Alert>}
      {v !== null && (
        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
          {rows.map(([label, b]) => {
            const s = v!.toString(b);
            return (
              <div key={label} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <span className="w-28 text-sm text-fg-muted">{label === `Base ${custom}` ? (
                  <Select aria-label="Custom base" className="h-7 w-24" value={custom} onChange={(e) => setCustom(+e.target.value)}>{Array.from({ length: 35 }, (_, i) => i + 2).map((x) => <option key={x} value={x}>Base {x}</option>)}</Select>
                ) : label}</span>
                <code className="min-w-0 flex-1 break-all font-mono text-sm">{b === 2 ? group(s, 4) : b === 16 ? group(s.toUpperCase(), 2) : b === 10 ? BigInt(s).toLocaleString("en-US") : s}</code>
                <CopyButton text={b === 16 ? s.toUpperCase() : s} size="icon-sm" variant="ghost" />
              </div>
            );
          })}
          <div className="px-4 py-2.5 text-xs text-fg-muted">
            {v >= 0n ? `${v.toString(2).length} bits` : "Negative numbers are shown with a minus sign, not two's complement."} Uses arbitrary-precision integers, so very large values stay exact.
          </div>
        </div>
      )}
    </div>
  );
}
