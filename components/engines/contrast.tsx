"use client";
import * as React from "react";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { contrastRatio, parseColour, rgbToHex, suggestContrast, wcagLevels } from "@/lib/processors/colour/colour";
import { ColourInput } from "@/components/tools/colour-input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

function Pass({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className={cn("flex items-center justify-between rounded-md border px-3 py-2 text-sm", ok ? "border-success/30 bg-success-soft" : "border-danger/30 bg-danger-soft")}>
      <span>{label}</span>
      <span className={cn("flex items-center gap-1 font-medium", ok ? "text-success" : "text-danger")}>{ok ? <Check className="size-4" /> : <X className="size-4" />}{ok ? "Pass" : "Fail"}</span>
    </div>
  );
}

export default function ContrastEngine(_: EngineProps) {
  const [fg, setFg] = React.useState("#4a4a4a");
  const [bg, setBg] = React.useState("#ffffff");
  const F = parseColour(fg), B = parseColour(bg);
  const ratio = F && B ? contrastRatio(F, { ...B, a: 1 }) : null;
  const lv = ratio ? wcagLevels(ratio) : null;
  const fix = F && B && ratio && ratio < 4.5 ? suggestContrast(F, B, 4.5) : null;
  const fix7 = F && B && ratio && ratio < 7 ? suggestContrast(F, B, 7) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4">
        <ColourInput label="Text colour" value={fg} onChange={setFg} className="min-w-52 flex-1" />
        <Button variant="outline" size="icon" className="h-10 w-10" onClick={() => { setFg(bg); setBg(fg); }} aria-label="Swap colours"><ArrowLeftRight /></Button>
        <ColourInput label="Background" value={bg} onChange={setBg} className="min-w-52 flex-1" />
      </div>
      {F && B && ratio && lv && (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="overflow-hidden rounded-lg border border-border" style={{ background: rgbToHex(B), color: `rgba(${F.r},${F.g},${F.b},${F.a})` }}>
            <div className="space-y-3 p-6">
              <p className="text-3xl font-semibold">Large heading text</p>
              <p className="text-[15px] leading-relaxed">Body text at normal size. The quick brown fox jumps over the lazy dog. ₹1,234.56</p>
              <p className="text-xs">Small print at 12px is the hardest to read.</p>
              <span className="inline-block rounded-md border-2 px-3 py-1.5 text-sm font-medium" style={{ borderColor: "currentColor" }}>Button outline</span>
            </div>
          </div>
          <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <div className="text-center">
              <div className="font-mono text-5xl font-semibold tabular-nums tracking-tight">{ratio.toFixed(2)}<span className="text-2xl text-fg-muted">:1</span></div>
              <div className="mt-1 text-sm text-fg-muted">Contrast ratio (WCAG 2.2)</div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Pass ok={lv.aaNormal} label="AA normal text" />
              <Pass ok={lv.aaLarge} label="AA large text" />
              <Pass ok={lv.aaaNormal} label="AAA normal text" />
              <Pass ok={lv.aaaLarge} label="AAA large text" />
              <Pass ok={lv.ui} label="UI components (1.4.11)" />
            </div>
            {(fix || fix7) && (
              <div className="space-y-2 border-t border-border pt-3 text-sm">
                <p className="text-fg-muted">Closest text colours that pass (same hue, adjusted lightness):</p>
                {[[fix, "AA 4.5:1"], [fix7, "AAA 7:1"]].map(([c, l]) => c && typeof c === "object" && (
                  <button key={String(l)} onClick={() => setFg(rgbToHex(c))} className="flex w-full items-center gap-3 rounded-md border border-border px-3 py-2 text-left hover:bg-surface-2">
                    <span className="size-5 rounded border border-border" style={{ background: rgbToHex(c) }} />
                    <span className="font-mono">{rgbToHex(c)}</span>
                    <span className="ml-auto text-xs text-fg-muted">{String(l)} · use</span>
                  </button>
                ))}
              </div>
            )}
            <p className="text-xs text-fg-muted">Large text is 24px, or 18.66px bold. Semi-transparent text is blended over the background first.</p>
          </div>
        </div>
      )}
    </div>
  );
}
