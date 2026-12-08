"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { parseColour, rgbToHex } from "@/lib/processors/colour/colour";
import { ColourInput } from "@/components/tools/colour-input";
import { Button } from "@/components/ui/button";
import { Field, Segmented, Slider, Select } from "@/components/ui/field";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

interface Stop { id: number; colour: string; pos: number }
let nextId = 10;

export default function CssGradientEngine(_: EngineProps) {
  const [type, setType] = React.useState<"linear" | "radial" | "conic">("linear");
  const [angle, setAngle] = React.useState(135);
  const [shape, setShape] = React.useState("circle");
  const [space, setSpace] = React.useState("");
  const [stops, setStops] = React.useState<Stop[]>([{ id: 1, colour: "#1f6f5c", pos: 0 }, { id: 2, colour: "#e8c07d", pos: 100 }]);
  const [repeat, setRepeat] = React.useState(false);

  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const list = sorted.map((s) => `${parseColour(s.colour) ? s.colour : "transparent"} ${s.pos}%`).join(", ");
  const interp = space ? ` in ${space}` : "";
  const prefix = repeat ? "repeating-" : "";
  const css =
    type === "linear" ? `${prefix}linear-gradient(${angle}deg${interp}, ${list})`
    : type === "radial" ? `${prefix}radial-gradient(${shape} at center${interp}, ${list})`
    : `${prefix}conic-gradient(from ${angle}deg${interp}, ${list})`;
  const full = `background: ${rgbToHex(parseColour(sorted[0].colour) ?? { r: 0, g: 0, b: 0, a: 1 })};\nbackground: ${css};`;

  const update = (id: number, patch: Partial<Stop>) => setStops((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <div className="space-y-4">
      <div className="h-56 rounded-lg border border-border sm:h-72" style={{ background: css }} role="img" aria-label="Gradient preview" />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
          <Segmented value={type} onChange={setType} label="Type" options={[{ value: "linear", label: "Linear" }, { value: "radial", label: "Radial" }, { value: "conic", label: "Conic" }]} />
          {type !== "radial" ? <Slider label={type === "linear" ? "Angle" : "Start angle"} value={angle} min={0} max={360} onChange={setAngle} format={(v) => `${v}°`} />
            : <Field label="Shape"><Select value={shape} onChange={(e) => setShape(e.target.value)}><option value="circle">Circle</option><option value="ellipse">Ellipse</option><option value="circle closest-side">Circle (closest side)</option></Select></Field>}
          <Field label="Interpolation" hint="Modern browsers can blend in perceptual spaces such as OKLCH for smoother gradients.">
            <Select value={space} onChange={(e) => setSpace(e.target.value)}><option value="">sRGB (default)</option><option value="oklab">OKLab</option><option value="oklch">OKLCH</option><option value="hsl">HSL</option></Select>
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeating</label>
        </div>
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold">Colour stops</h3>
            <Button size="sm" variant="outline" onClick={() => setStops((s) => [...s, { id: nextId++, colour: "#ffffff", pos: 50 }])}><Plus /> Add stop</Button>
          </div>
          {sorted.map((s) => (
            <div key={s.id} className="flex flex-wrap items-end gap-3">
              <ColourInput label="Colour" value={s.colour} onChange={(v) => update(s.id, { colour: v })} className="min-w-44 flex-1" />
              <Slider label="Position" value={s.pos} min={0} max={100} onChange={(v) => update(s.id, { pos: v })} format={(v) => `${v}%`} className="w-40" />
              <Button size="icon" variant="ghost" disabled={stops.length <= 2} onClick={() => setStops((x) => x.filter((y) => y.id !== s.id))} aria-label="Remove stop"><Trash2 /></Button>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5"><span className="text-[13px] font-semibold">CSS</span><CopyButton text={full} /></div>
        <pre className="overflow-x-auto p-3 font-mono text-[12.5px]">{full}</pre>
      </div>
    </div>
  );
}
