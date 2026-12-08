"use client";
import * as React from "react";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Segmented } from "@/components/ui/field";
import { NumField, num, fmt } from "@/components/tools/calc-bits";
import { CopyButton } from "@/components/tools/common";
import { randomBetween, randomFloat, randomInt } from "@/lib/processors/crypto/random";
import { cfg, type EngineProps } from "./types";

function NumberGen() {
  const [min, setMin] = React.useState("1"); const [max, setMax] = React.useState("100");
  const [count, setCount] = React.useState("1"); const [unique, setUnique] = React.useState(true);
  const [dec, setDec] = React.useState(false); const [places, setPlaces] = React.useState("2");
  const [sorted, setSorted] = React.useState(false);
  const [out, setOut] = React.useState<number[]>([]); const [err, setErr] = React.useState("");
  const gen = () => {
    setErr("");
    const lo = num(min), hi = num(max), n = Math.floor(num(count));
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return setErr("Minimum must be less than or equal to maximum.");
    if (!(n >= 1 && n <= 10000)) return setErr("Generate between 1 and 10,000 numbers at a time.");
    const res: number[] = [];
    if (dec) {
      const p = Math.min(10, Math.max(0, Math.floor(num(places) || 0)));
      for (let i = 0; i < n; i++) res.push(+(lo + randomFloat() * (hi - lo)).toFixed(p));
    } else {
      const L = Math.ceil(lo), H = Math.floor(hi);
      if (unique && H - L + 1 < n) return setErr(`Only ${H - L + 1} unique whole numbers exist in that range.`);
      if (H - L > 2 ** 48) return setErr("Range too large.");
      const seen = new Set<number>();
      while (res.length < n) { const v = randomBetween(L, H); if (unique) { if (seen.has(v)) continue; seen.add(v); } res.push(v); }
    }
    setOut(sorted ? [...res].sort((a, b) => a - b) : res);
  };
  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-3"><NumField label="Minimum" value={min} onChange={setMin} /><NumField label="Maximum" value={max} onChange={setMax} /><NumField label="How many" value={count} onChange={setCount} /></div>
      <div className="flex flex-wrap items-center gap-4">
        <Checkbox label="Decimals" checked={dec} onChange={setDec} />
        {dec ? <NumField className="w-28" label="Places" value={places} onChange={setPlaces} /> : <Checkbox label="No repeats" checked={unique} onChange={setUnique} />}
        <Checkbox label="Sort results" checked={sorted} onChange={setSorted} />
      </div>
      <Button variant="primary" onClick={gen}><Dices /> Generate</Button>
      {err && <p className="text-sm text-danger">{err}</p>}
      {out.length > 0 && (
        <div className="space-y-2">
          <div className={out.length === 1 ? "text-center font-mono text-6xl font-semibold tabular-nums" : "max-h-72 overflow-auto rounded-md bg-surface-2 p-3 font-mono text-sm"} aria-live="polite">{out.join(", ")}</div>
          <CopyButton text={out.join("\n")} />
        </div>
      )}
      <p className="text-xs text-fg-muted">Uses your browser&apos;s cryptographically secure random generator with rejection sampling, so every value is equally likely.</p>
    </div>
  );
}

const PIPS: Record<number, [number, number][]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]] };
function Die({ v }: { v: number }) {
  return (
    <svg viewBox="0 0 30 30" className="size-16" role="img" aria-label={`Die showing ${v}`}>
      <rect x="1" y="1" width="28" height="28" rx="6" className="fill-surface stroke-border-strong" strokeWidth="1.5" />
      {PIPS[v].map(([r, c], i) => <circle key={i} cx={7 + c * 8} cy={7 + r * 8} r="2.6" className="fill-fg" />)}
    </svg>
  );
}
function DiceGen() {
  const [sides, setSides] = React.useState("6"); const [count, setCount] = React.useState("2"); const [mod, setMod] = React.useState("0");
  const [rolls, setRolls] = React.useState<number[]>([]);
  const roll = () => { const n = Math.min(100, Math.max(1, Math.floor(num(count) || 1))); setRolls(Array.from({ length: n }, () => randomInt(+sides) + 1)); };
  const total = rolls.reduce((a, b) => a + b, 0) + (num(mod) || 0);
  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
      <Segmented label="Dice" value={sides} onChange={setSides} options={["4", "6", "8", "10", "12", "20", "100"].map((s) => ({ value: s, label: `d${s}` }))} />
      <div className="grid max-w-sm grid-cols-2 gap-3"><NumField label="Number of dice" value={count} onChange={setCount} /><NumField label="Modifier" value={mod} onChange={setMod} /></div>
      <Button variant="primary" onClick={roll}><Dices /> Roll</Button>
      {rolls.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          <div className="flex flex-wrap gap-2">{rolls.map((r, i) => sides === "6" ? <Die key={i} v={r} /> : <span key={i} className="grid size-14 place-items-center rounded-lg border border-border-strong font-mono text-xl font-semibold">{r}</span>)}</div>
          <p className="text-lg">Total: <b className="font-mono">{total}</b> <span className="text-sm text-fg-muted">({count}d{sides}{num(mod) ? (num(mod) > 0 ? `+${num(mod)}` : num(mod)) : ""})</span></p>
        </div>
      )}
    </div>
  );
}

function Coin() {
  const [last, setLast] = React.useState<("H" | "T")[]>([]);
  const [n, setN] = React.useState("1");
  const flip = () => { const k = Math.min(10000, Math.max(1, Math.floor(num(n) || 1))); setLast(Array.from({ length: k }, () => (randomInt(2) ? "H" : "T"))); };
  const h = last.filter((x) => x === "H").length;
  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-4 text-center">
      <div className="mx-auto grid size-36 place-items-center rounded-full border-4 border-accent bg-accent-soft text-2xl font-semibold" aria-live="polite">{last.length ? (last[last.length - 1] === "H" ? "Heads" : "Tails") : "?"}</div>
      <div className="mx-auto flex max-w-xs items-end gap-2"><NumField label="Flips" value={n} onChange={setN} className="flex-1" /><Button variant="primary" onClick={flip}>Flip</Button></div>
      {last.length > 1 && <p className="text-sm">Heads <b>{fmt(h)}</b> ({fmt((h / last.length) * 100, 1)}%) · Tails <b>{fmt(last.length - h)}</b> ({fmt(((last.length - h) / last.length) * 100, 1)}%)</p>}
    </div>
  );
}

export default function RandomizerEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "number");
  return mode === "dice" ? <DiceGen /> : mode === "coin" ? <Coin /> : <NumberGen />;
}
