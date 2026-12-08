"use client";
import * as React from "react";
import { Delete } from "lucide-react";
import { evaluate, formatResult, type AngleMode } from "@/lib/processors/calc/expression";
import { Segmented } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/tools/common";
import { useLocalStore } from "@/hooks/use-local-store";
import { cn } from "@/lib/utils/cn";
import { cfg, type EngineProps } from "./types";

const STD = [["C", "(", ")", "÷"], ["7", "8", "9", "×"], ["4", "5", "6", "−"], ["1", "2", "3", "+"], ["±", "0", ".", "="]];
const SCI = [["sin(", "cos(", "tan(", "π"], ["asin(", "acos(", "atan(", "e"], ["ln(", "log(", "√(", "^"], ["x²", "!", "%", "1/x"]];

export default function CalculatorEngine({ tool }: EngineProps) {
  const sci = cfg(tool, "mode", "standard") === "scientific";
  const [expr, setExpr] = React.useState("");
  const [mode, setMode] = useLocalStore<AngleMode>("calc-angle", "deg");
  const [history, setHistory] = useLocalStore<{ e: string; r: string }[]>("calc-history", []);
  const inputRef = React.useRef<HTMLInputElement>(null);

  let preview = "";
  let error = "";
  if (expr.trim()) {
    try { preview = formatResult(evaluate(expr, mode)); } catch (e) { error = (e as Error).message; }
  }

  const commit = () => {
    if (!expr.trim() || error) return;
    const r = formatResult(evaluate(expr, mode));
    setHistory((h) => [{ e: expr, r }, ...h].slice(0, 30));
    setExpr(r.replace(/,/g, "").replace("−", "-"));
  };
  const press = (k: string) => {
    if (k === "=") return commit();
    if (k === "C") return setExpr("");
    if (k === "±") return setExpr((e) => (e.startsWith("-(") && e.endsWith(")") ? e.slice(2, -1) : e ? `-(${e})` : "-"));
    if (k === "x²") return setExpr((e) => `(${e})^2`);
    if (k === "1/x") return setExpr((e) => `1/(${e})`);
    setExpr((e) => e + k);
    inputRef.current?.focus();
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="mx-auto w-full max-w-xl space-y-3">
        <div className="rounded-lg border border-border bg-surface p-3">
          <input
            ref={inputRef} value={expr} onChange={(e) => setExpr(e.target.value)} aria-label="Expression"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } if (e.key === "Escape") setExpr(""); }}
            placeholder={sci ? "e.g. sin(30) + 2^10 / 3!" : "e.g. 1250 × 18%"} spellCheck={false} autoComplete="off"
            className="w-full bg-transparent text-right font-mono text-xl outline-none placeholder:text-fg-subtle"
          />
          <div className={cn("mt-1 min-h-9 truncate text-right font-mono text-3xl font-semibold tabular-nums", error && "text-base font-normal text-fg-muted")} aria-live="polite">
            {error ? (expr.trim() ? error : "") : preview ? `= ${preview}` : "0"}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          {sci ? <Segmented label="Angle unit" value={mode} onChange={setMode} options={[{ value: "deg", label: "Degrees" }, { value: "rad", label: "Radians" }]} size="sm" /> : <span />}
          <div className="flex gap-1">
            {preview && <CopyButton text={preview.replace(/,/g, "")} size="sm" />}
            <Button size="sm" variant="ghost" onClick={() => setExpr((e) => e.slice(0, -1))} aria-label="Backspace"><Delete /></Button>
          </div>
        </div>
        {sci && (
          <div className="grid grid-cols-4 gap-1.5">
            {SCI.flat().map((k) => (
              <Button key={k} variant="secondary" className="h-10 font-mono text-[13px]" onClick={() => press(k)}>{k.replace("(", "")}</Button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-4 gap-1.5">
          {STD.flat().map((k) => (
            <Button key={k} variant={k === "=" ? "primary" : /[0-9.]/.test(k) ? "outline" : "secondary"} className="h-12 font-mono text-lg" onClick={() => press(k)}>{k}</Button>
          ))}
        </div>
        <p className="text-xs text-fg-muted">Type directly with your keyboard. Enter evaluates, Esc clears. {sci && "Functions: sin cos tan asin acos atan sinh cosh tanh sqrt cbrt ln log log2 abs exp floor ceil round; constants π, e, tau."} “%” is the remainder operator; use the percentage calculator for percentages.</p>
      </div>
      <aside className="rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <h3 className="text-[13px] font-semibold">History</h3>
          {history.length > 0 && <Button size="sm" variant="ghost" onClick={() => setHistory([])}>Clear</Button>}
        </div>
        {history.length === 0 ? <p className="p-3 text-sm text-fg-muted">Results you calculate appear here (saved only in this browser).</p> : (
          <ul className="max-h-96 divide-y divide-border overflow-auto">
            {history.map((h, i) => (
              <li key={i}><button className="w-full px-3 py-2 text-right font-mono text-sm hover:bg-surface-2" onClick={() => setExpr(h.e)}>
                <div className="truncate text-xs text-fg-muted">{h.e}</div><div className="truncate">{h.r}</div>
              </button></li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
