"use client";
import * as React from "react";
import { Input, Label, Segmented } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { BigResult } from "@/components/tools/calc-bits";
import { KeyValue } from "@/components/ui/panel";
import { fracStr, mixed, op, parseFrac, toDecimal } from "@/lib/processors/calc/fraction";
import type { EngineProps } from "./types";

export default function FractionEngine(_: EngineProps) {
  const [a, setA] = React.useState("1 1/2");
  const [b, setB] = React.useState("3/4");
  const [o, setO] = React.useState<"+" | "-" | "×" | "÷">("+");
  let res = null, err = "";
  try { res = op(parseFrac(a), parseFrac(b), o); } catch (e) { err = (e as Error).message; }
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="grid items-end gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-1.5"><Label htmlFor="fa">First</Label><Input id="fa" value={a} onChange={(e) => setA(e.target.value)} className="font-mono" /></div>
        <Segmented label="Operation" value={o} onChange={setO} options={(["+", "-", "×", "÷"] as const).map((x) => ({ value: x, label: <span className="px-1 font-mono">{x}</span> }))} />
        <div className="space-y-1.5"><Label htmlFor="fb">Second</Label><Input id="fb" value={b} onChange={(e) => setB(e.target.value)} className="font-mono" /></div>
      </div>
      {err ? <Alert tone="danger">{err}</Alert> : res && (
        <>
          <BigResult label="Result (simplified)" value={<span className="font-mono">{fracStr(res)}</span>} />
          <KeyValue rows={[["Mixed number", mixed(res)], ["Decimal", String(parseFloat(toDecimal(res).toPrecision(12)))], ["Percentage", `${parseFloat((toDecimal(res) * 100).toPrecision(10))}%`]]} />
        </>
      )}
      <p className="text-xs text-fg-muted">Accepts fractions (3/4), mixed numbers (1 1/2), integers and decimals (0.75). Calculations are exact.</p>
    </div>
  );
}
