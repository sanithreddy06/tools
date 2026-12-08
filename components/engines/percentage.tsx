"use client";
import * as React from "react";
import { NumField, num, fmt } from "@/components/tools/calc-bits";
import type { EngineProps } from "./types";

function Row({ children, result }: { children: React.ReactNode; result: string }) {
  return (
    <div className="grid items-end gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[1fr_auto]">
      <div className="flex flex-wrap items-end gap-2 text-sm">{children}</div>
      <div className="min-w-40 rounded-md bg-accent-soft px-3 py-2 text-right font-mono text-lg font-semibold tabular-nums" aria-live="polite">{result}</div>
    </div>
  );
}
const W = "w-32";

export default function PercentageEngine(_: EngineProps) {
  const [a, setA] = React.useState("18"); const [b, setB] = React.useState("2500");
  const [c, setC] = React.useState("450"); const [d, setD] = React.useState("1800");
  const [e, setE] = React.useState("1200"); const [f, setF] = React.useState("1500");
  const [g, setG] = React.useState("1000"); const [h, setH] = React.useState("12");
  const [i, setI] = React.useState("300"); const [j, setJ] = React.useState("15");
  const r1 = (num(a) / 100) * num(b);
  const r2 = (num(c) / num(d)) * 100;
  const r3 = ((num(f) - num(e)) / Math.abs(num(e))) * 100;
  const r4 = num(g) * (1 + num(h) / 100);
  const r4b = num(g) * (1 - num(h) / 100);
  const r5 = num(i) / (num(j) / 100);
  const ok = (v: number) => Number.isFinite(v);
  return (
    <div className="space-y-3">
      <Row result={ok(r1) ? fmt(r1) : "—"}><span className="pb-2">What is</span><NumField className={W} label="Percent" value={a} onChange={setA} suffix="%" /><span className="pb-2">of</span><NumField className={W} label="Value" value={b} onChange={setB} /></Row>
      <Row result={ok(r2) ? `${fmt(r2)}%` : "—"}><NumField className={W} label="Value" value={c} onChange={setC} /><span className="pb-2">is what percent of</span><NumField className={W} label="Total" value={d} onChange={setD} /></Row>
      <Row result={ok(r3) ? `${r3 > 0 ? "+" : ""}${fmt(r3)}%` : "—"}><span className="pb-2">Change from</span><NumField className={W} label="From" value={e} onChange={setE} /><span className="pb-2">to</span><NumField className={W} label="To" value={f} onChange={setF} /></Row>
      <Row result={ok(r4) ? `${fmt(r4)} / ${fmt(r4b)}` : "—"}><NumField className={W} label="Value" value={g} onChange={setG} /><span className="pb-2">increased / decreased by</span><NumField className={W} label="Percent" value={h} onChange={setH} suffix="%" /></Row>
      <Row result={ok(r5) ? fmt(r5) : "—"}><NumField className={W} label="Value" value={i} onChange={setI} /><span className="pb-2">is</span><NumField className={W} label="Percent" value={j} onChange={setJ} suffix="%" /><span className="pb-2">of what?</span></Row>
      <p className="text-xs text-fg-muted">Percentage change is relative to the starting value. Percentage points (e.g. 5% → 7% is 2 points) are a different measure.</p>
    </div>
  );
}
