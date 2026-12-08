"use client";
import * as React from "react";
import { Input, Label } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { BigResult } from "@/components/tools/calc-bits";
import { fromRoman, toRoman } from "@/lib/processors/calc/roman";
import type { EngineProps } from "./types";

export default function RomanEngine(_: EngineProps) {
  const [v, setV] = React.useState("2026");
  const isNum = /^\s*\d+\s*$/.test(v);
  let out = "", err = "";
  try { out = isNum ? toRoman(parseInt(v, 10)) : v.trim() ? String(fromRoman(v)) : ""; } catch (e) { err = (e as Error).message; }
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="space-y-1.5"><Label htmlFor="rn">Number or Roman numeral</Label>
        <Input id="rn" value={v} onChange={(e) => setV(e.target.value)} className="h-12 font-mono text-xl" spellCheck={false} autoCapitalize="characters" /></div>
      {err ? <Alert tone="danger">{err}</Alert> : out && <BigResult label={isNum ? "Roman numeral" : "Number"} value={<span className="font-mono">{out}</span>} />}
      <p className="text-xs text-fg-muted">Direction is detected automatically. Standard subtractive notation is enforced (IV, not IIII).</p>
    </div>
  );
}
