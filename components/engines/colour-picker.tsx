"use client";
import * as React from "react";
import { Pipette, Plus } from "lucide-react";
import { hslToRgb, rgbToHex, rgbToHsl, parseColour, type RGB } from "@/lib/processors/colour/colour";
import { Slider } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { ColourFormats, ColourInput, SwatchRow } from "@/components/tools/colour-input";
import { useLocalStore } from "@/hooks/use-local-store";
import type { EngineProps } from "./types";

interface EyeDropperCtor { new (): { open: () => Promise<{ sRGBHex: string }> } }

export default function ColourPickerEngine(_: EngineProps) {
  const [v, setV] = React.useState("#1f7a5c");
  const [saved, setSaved] = useLocalStore<string[]>("picker-saved", []);
  const [hasDropper, setHasDropper] = React.useState(false);
  React.useEffect(() => setHasDropper("EyeDropper" in window), []);
  const c = parseColour(v);
  const hsl = c ? rgbToHsl(c) : { h: 0, s: 0, l: 0, a: 1 };
  const setHsl = (p: Partial<typeof hsl>) => setV(rgbToHex(hslToRgb({ ...hsl, ...p })));
  const pickScreen = async () => {
    try { const r = await new (window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper().open(); setV(r.sRGBHex); } catch { /* user cancelled */ }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4 rounded-lg border border-border bg-surface p-4">
        <div className="h-40 rounded-lg border border-border" style={{ background: c ? rgbToHex(c) : "transparent" }} />
        <div className="flex items-end gap-2">
          <ColourInput label="Colour" value={v} onChange={setV} className="flex-1" />
          {hasDropper && <Button variant="outline" className="h-10" onClick={pickScreen}><Pipette /> Pick from screen</Button>}
        </div>
        <Slider label="Hue" value={Math.round(hsl.h)} min={0} max={360} onChange={(h) => setHsl({ h })} format={(x) => `${x}°`} />
        <Slider label="Saturation" value={Math.round(hsl.s)} min={0} max={100} onChange={(s) => setHsl({ s })} format={(x) => `${x}%`} />
        <Slider label="Lightness" value={Math.round(hsl.l)} min={0} max={100} onChange={(l) => setHsl({ l })} format={(x) => `${x}%`} />
        {!hasDropper && <p className="text-xs text-fg-muted">Your browser doesn&apos;t support the screen eyedropper (currently Chromium-based desktop browsers only). Use the picker above, or the image colour picker for colours in a picture.</p>}
      </div>
      <div className="space-y-4">
        {c && <ColourFormats c={c} />}
        <div className="space-y-2">
          <div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">Saved colours</h3>
            <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => c && setSaved([rgbToHex(c), ...saved.filter((x) => x !== rgbToHex(c))].slice(0, 24))}><Plus /> Save</Button>{saved.length > 0 && <Button size="sm" variant="ghost" onClick={() => setSaved([])}>Clear</Button>}</div></div>
          {saved.length ? <SwatchRow colours={saved.map((s) => parseColour(s) as RGB)} onPick={(x) => setV(rgbToHex(x))} /> : <p className="text-sm text-fg-muted">Saved colours stay in this browser.</p>}
        </div>
      </div>
    </div>
  );
}
