"use client";
import * as React from "react";
import { nearestNamed, parseColour, textOn } from "@/lib/processors/colour/colour";
import { ColourInput } from "@/components/tools/colour-input";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

export default function ColourNameEngine(_: EngineProps) {
  const [v, setV] = React.useState("#3a7d6b");
  const c = parseColour(v);
  const list = c ? nearestNamed(c, 8) : [];
  return (
    <div className="space-y-4">
      <ColourInput label="Colour" value={v} onChange={setV} className="max-w-sm" />
      {c && list[0] && (
        <>
          <div className="flex items-center gap-4 rounded-lg border border-border p-5" style={{ background: v, color: textOn(c) }}>
            <div><div className="text-xs opacity-80">Closest CSS name</div><div className="text-3xl font-semibold">{list[0].name}</div><div className="font-mono text-sm opacity-80">{list[0].hex} · {list[0].distance < 0.005 ? "exact match" : `ΔE ${(list[0].distance * 100).toFixed(1)}`}</div></div>
          </div>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {list.map((n) => (
              <li key={n.name} className="flex items-center gap-3 px-3 py-2">
                <span className="size-7 rounded border border-border" style={{ background: n.hex }} />
                <span className="flex-1 font-medium">{n.name}</span>
                <code className="font-mono text-xs text-fg-muted">{n.hex}</code>
                <span className="w-20 text-right text-xs text-fg-muted">ΔE {(n.distance * 100).toFixed(1)}</span>
                <CopyButton text={n.name} size="icon-sm" variant="ghost" />
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-muted">Distance is measured in the perceptual OKLab space (×100). Under about 2 is hard to tell apart.</p>
        </>
      )}
    </div>
  );
}
