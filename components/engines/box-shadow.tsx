"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { parseColour } from "@/lib/processors/colour/colour";
import { ColourInput } from "@/components/tools/colour-input";
import { Button } from "@/components/ui/button";
import { Checkbox, Slider } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import { cn } from "@/lib/utils/cn";
import type { EngineProps } from "./types";

interface Layer { x: number; y: number; blur: number; spread: number; colour: string; opacity: number; inset: boolean }
const layerCss = (l: Layer) => {
  const c = parseColour(l.colour) ?? { r: 0, g: 0, b: 0, a: 1 };
  return `${l.inset ? "inset " : ""}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px rgb(${c.r} ${c.g} ${c.b} / ${(l.opacity / 100).toFixed(2)})`;
};

export default function BoxShadowEngine(_: EngineProps) {
  const [layers, setLayers] = React.useState<Layer[]>([
    { x: 0, y: 1, blur: 2, spread: 0, colour: "#1c1917", opacity: 6, inset: false },
    { x: 0, y: 8, blur: 24, spread: -6, colour: "#1c1917", opacity: 18, inset: false },
  ]);
  const [sel, setSel] = React.useState(0);
  const [radius, setRadius] = React.useState(10);
  const [bg, setBg] = React.useState("#f5f5f4");
  const css = layers.map(layerCss).join(",\n    ");
  const L = layers[sel];
  const set = (p: Partial<Layer>) => setLayers((ls) => ls.map((l, i) => (i === sel ? { ...l, ...p } : l)));

  return (
    <div className="space-y-4">
      <div className="flex h-72 items-center justify-center rounded-lg border border-border" style={{ background: bg }}>
        <div className="size-40 bg-white" style={{ boxShadow: layers.map(layerCss).join(", "), borderRadius: radius }} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">Layers</h3>
            <Button size="icon-sm" variant="outline" onClick={() => { setLayers((l) => [...l, { x: 0, y: 4, blur: 12, spread: 0, colour: "#000000", opacity: 15, inset: false }]); setSel(layers.length); }} aria-label="Add layer"><Plus /></Button></div>
          {layers.map((l, i) => (
            <div key={i} className={cn("flex items-center gap-2 rounded-md px-2 py-1.5 text-sm", i === sel ? "bg-surface-3" : "hover:bg-surface-2")}>
              <button className="flex-1 text-left font-mono text-xs" onClick={() => setSel(i)}>{l.inset ? "inset " : ""}{l.x} {l.y} {l.blur} {l.spread}</button>
              <Button size="icon-sm" variant="ghost" disabled={layers.length < 2} onClick={() => { setLayers((x) => x.filter((_, j) => j !== i)); setSel(0); }} aria-label="Remove layer"><Trash2 /></Button>
            </div>
          ))}
          <div className="space-y-3 border-t border-border pt-3">
            <Slider label="Box radius" value={radius} min={0} max={80} onChange={setRadius} format={(v) => `${v}px`} />
            <ColourInput label="Canvas" value={bg} onChange={setBg} />
          </div>
        </div>
        {L && (
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
            <Slider label="Horizontal offset" value={L.x} min={-100} max={100} onChange={(x) => set({ x })} format={(v) => `${v}px`} />
            <Slider label="Vertical offset" value={L.y} min={-100} max={100} onChange={(y) => set({ y })} format={(v) => `${v}px`} />
            <Slider label="Blur" value={L.blur} min={0} max={150} onChange={(blur) => set({ blur })} format={(v) => `${v}px`} />
            <Slider label="Spread" value={L.spread} min={-60} max={60} onChange={(spread) => set({ spread })} format={(v) => `${v}px`} />
            <ColourInput label="Colour" value={L.colour} onChange={(colour) => set({ colour })} />
            <Slider label="Opacity" value={L.opacity} min={0} max={100} onChange={(opacity) => set({ opacity })} format={(v) => `${v}%`} />
            <Checkbox label="Inset" checked={L.inset} onChange={(inset) => set({ inset })} />
          </div>
        )}
      </div>
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5"><span className="text-[13px] font-semibold">CSS</span><CopyButton text={`box-shadow: ${css};`} /></div>
        <pre className="overflow-x-auto p-3 font-mono text-[12.5px]">{`box-shadow: ${css};`}</pre>
      </div>
    </div>
  );
}
