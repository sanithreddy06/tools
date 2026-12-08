"use client";
import * as React from "react";
import { ArrowLeftRight } from "lucide-react";
import { QUANTITIES, convert, fmtNum, getQuantity } from "@/lib/processors/calc/units";
import { Select, Label } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { NumField, num } from "@/components/tools/calc-bits";
import { CopyButton } from "@/components/tools/common";
import { cfg, type EngineProps } from "./types";

const DEFAULTS: Record<string, [string, string]> = {
  length: ["cm", "in"], mass: ["kg", "lb"], temperature: ["c", "f"], speed: ["kmh", "mph"], area: ["ft2", "m2"],
  volume: ["l", "usgal"], data: ["MB", "MiB"], time: ["h", "min"], pressure: ["bar", "psi"], energy: ["kwh", "j"],
};

export default function UnitConverterEngine({ tool }: EngineProps) {
  const fixed = cfg(tool, "quantity", "all");
  const [qid, setQid] = React.useState(fixed === "all" ? "length" : fixed);
  const q = getQuantity(qid);
  const [from, setFrom] = React.useState(DEFAULTS[qid][0]);
  const [to, setTo] = React.useState(DEFAULTS[qid][1]);
  const [value, setValue] = React.useState("1");
  React.useEffect(() => { setFrom(DEFAULTS[qid][0]); setTo(DEFAULTS[qid][1]); }, [qid]);
  const fu = q.units.find((u) => u.id === from) ?? q.units[0];
  const tu = q.units.find((u) => u.id === to) ?? q.units[1];
  const v = num(value);
  const out = Number.isFinite(v) ? convert(v, fu, tu) : NaN;

  return (
    <div className="space-y-4">
      {fixed === "all" && (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Quantity">
          {QUANTITIES.map((x) => (
            <Button key={x.id} size="sm" role="tab" aria-selected={x.id === qid} variant={x.id === qid ? "primary" : "outline"} onClick={() => setQid(x.id)}>{x.label}</Button>
          ))}
        </div>
      )}
      <div className="grid items-end gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-2">
          <NumField label="Value" value={value} onChange={setValue} />
          <Select aria-label="From unit" value={from} onChange={(e) => setFrom(e.target.value)}>{q.units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</Select>
        </div>
        <Button variant="outline" size="icon" onClick={() => { setFrom(to); setTo(from); }} aria-label="Swap units" className="mb-0.5 justify-self-center"><ArrowLeftRight /></Button>
        <div className="space-y-2">
          <Label>Result</Label>
          <div className="flex h-9 items-center justify-between rounded-md border border-accent/30 bg-accent-soft px-3 font-mono text-lg font-semibold tabular-nums" aria-live="polite">
            <span className="truncate">{fmtNum(out)}</span>{Number.isFinite(out) && <CopyButton text={String(parseFloat(out.toPrecision(12)))} size="icon-sm" variant="ghost" />}
          </div>
          <Select aria-label="To unit" value={to} onChange={(e) => setTo(e.target.value)}>{q.units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}</Select>
        </div>
      </div>
      {Number.isFinite(v) && (
        <div className="rounded-lg border border-border bg-surface">
          <h3 className="border-b border-border px-4 py-2 text-[13px] font-semibold">{fmtNum(v)} {fu.label} in every unit</h3>
          <ul className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
            {q.units.filter((u) => u.id !== fu.id).map((u) => (
              <li key={u.id} className="flex justify-between gap-3 border-border px-4 py-2 text-sm sm:border-b">
                <span className="text-fg-muted">{u.label}</span><span className="font-mono tabular-nums">{fmtNum(convert(v, fu, u))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {qid === "area" && <p className="text-xs text-fg-muted">Regional land units such as bigha, kanal and biswa vary from state to state, so they are not included. Guntha and cent use their common definitions.</p>}
    </div>
  );
}
