"use client";
import * as React from "react";
import { parseColour, rgbToHex, textOn } from "@/lib/processors/colour/colour";
import { Input, Label } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { ColourFormats } from "@/components/tools/colour-input";
import { BigResult } from "@/components/tools/calc-bits";
import { CopyButton } from "@/components/tools/common";
import { fmt } from "@/lib/processors/colour/colour";
import { cfg, type EngineProps } from "./types";

const EXAMPLES: Record<string, string> = { hex: "#1f7a5c", rgb: "rgb(31, 122, 92)", hsl: "hsl(160, 60%, 30%)" };

export default function ColourConvertEngine({ tool }: EngineProps) {
  const from = cfg(tool, "from", "hex");
  const to = cfg(tool, "to", "rgb") as keyof typeof fmt;
  const [v, setV] = React.useState(EXAMPLES[from] ?? "#1f7a5c");
  const c = parseColour(v);
  const out = c ? fmt[to](c) : "";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cc-in">{from.toUpperCase()} colour</Label>
          <div className="flex gap-2">
            <Input id="cc-in" value={v} onChange={(e) => setV(e.target.value)} className="h-11 font-mono text-base" spellCheck={false} />
            <input type="color" aria-label="Pick visually" value={c ? rgbToHex({ ...c, a: 1 }, false) : "#000000"} onChange={(e) => setV(from === "hex" ? e.target.value : fmt[from as keyof typeof fmt](parseColour(e.target.value)!))} className="h-11 w-14 cursor-pointer rounded-md border border-border-strong bg-surface" />
          </div>
          <p className="text-xs text-fg-muted">Any CSS colour works: {EXAMPLES[from]}, names like “teal”, or 3/8-digit hex.</p>
        </div>
        {c ? <BigResult label={to.toUpperCase()} value={<span className="flex items-center gap-3 font-mono text-xl sm:text-2xl">{out}<CopyButton text={out} size="sm" /></span>} /> : v && <Alert tone="danger">That doesn&apos;t look like a valid colour.</Alert>}
        {c && <div className="grid h-36 place-items-center rounded-lg border border-border text-lg font-semibold checker" style={{ boxShadow: `inset 0 0 0 999px rgba(${c.r},${c.g},${c.b},${c.a})`, color: textOn(c) }}>{rgbToHex(c)}</div>}
      </div>
      {c && <ColourFormats c={c} highlight={to} />}
    </div>
  );
}
