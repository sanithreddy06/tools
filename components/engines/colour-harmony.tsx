"use client";
import * as React from "react";
import { Lock, LockOpen, Plus, RefreshCw, X } from "lucide-react";
import { harmony, interpolate, rotateHue, oklchToRgb, parseColour, rgbToHex, rgbToOklch, shades, tints, textOn, fmt, type RGB } from "@/lib/processors/colour/colour";
import { randomFloat, randomInt } from "@/lib/processors/crypto/random";
import { Segmented, Slider } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { ColourInput, SwatchRow } from "@/components/tools/colour-input";
import { CopyButton } from "@/components/tools/common";
import { cfg, type EngineProps } from "./types";

const hexes = (cs: RGB[]) => cs.map((c) => rgbToHex(c));
function ExportRow({ colours, name = "colour" }: { colours: RGB[]; name?: string }) {
  const h = hexes(colours);
  return (
    <div className="flex flex-wrap gap-2">
      <CopyButton text={h.join(", ")} label="Copy HEX list" />
      <CopyButton text={`:root {\n${h.map((x, i) => `  --${name}-${i + 1}: ${x};`).join("\n")}\n}`} label="Copy CSS variables" />
      <CopyButton text={JSON.stringify(h)} label="Copy JSON" />
    </div>
  );
}

function randomPleasant(base?: RGB): RGB {
  const h = base ? rgbToOklch(base).h + (randomFloat() - 0.5) * 120 : randomFloat() * 360;
  return oklchToRgb({ l: 0.45 + randomFloat() * 0.45, c: 0.04 + randomFloat() * 0.14, h: (h + 360) % 360 });
}

function Palette({ random = false }: { random?: boolean }) {
  const [cols, setCols] = React.useState<{ c: RGB; locked: boolean }[]>(() => ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"].map((h) => ({ c: parseColour(h)!, locked: false })));
  const regen = React.useCallback(() => {
    setCols((cs) => {
      const anchor = cs.find((x) => x.locked)?.c;
      const scheme = randomInt(3);
      const baseH = anchor ? rgbToOklch(anchor).h : randomFloat() * 360;
      return cs.map((x, i) => {
        if (x.locked) return x;
        if (random) return { c: randomPleasant(), locked: false };
        const h = scheme === 0 ? baseH + i * 25 : scheme === 1 ? baseH + (i % 2) * 180 + i * 8 : baseH + i * 72;
        return { c: oklchToRgb({ l: 0.35 + ((i * 0.13 + randomFloat() * 0.2) % 0.55), c: 0.05 + randomFloat() * 0.12, h: ((h % 360) + 360) % 360 }), locked: false };
      });
    });
  }, [random]);
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === "Space" && !(e.target as HTMLElement).closest("input,textarea,button,select")) { e.preventDefault(); regen(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [regen]);
  return (
    <div className="space-y-3">
      <div className="flex h-72 overflow-hidden rounded-lg border border-border">
        {cols.map((x, i) => (
          <div key={i} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2 p-3" style={{ background: rgbToHex(x.c), color: textOn(x.c) }}>
            <button className="rounded-md p-1.5 hover:bg-black/10" onClick={() => setCols((cs) => cs.map((y, j) => (j === i ? { ...y, locked: !y.locked } : y)))} aria-label={x.locked ? "Unlock colour" : "Lock colour"} aria-pressed={x.locked}>{x.locked ? <Lock className="size-4" /> : <LockOpen className="size-4 opacity-60" />}</button>
            <input type="color" aria-label={`Edit colour ${i + 1}`} value={rgbToHex({ ...x.c, a: 1 }, false)} onChange={(e) => setCols((cs) => cs.map((y, j) => (j === i ? { c: parseColour(e.target.value)!, locked: true } : y)))} className="size-6 cursor-pointer opacity-70" />
            <span className="font-mono text-xs sm:text-sm">{rgbToHex(x.c)}</span>
            {cols.length > 2 && <button className="opacity-0 group-hover:opacity-70 focus:opacity-70" onClick={() => setCols((cs) => cs.filter((_, j) => j !== i))} aria-label="Remove colour"><X className="size-4" /></button>}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={regen}><RefreshCw /> Generate</Button>
        {cols.length < 10 && <Button variant="outline" onClick={() => setCols((cs) => [...cs, { c: randomPleasant(cs[cs.length - 1]?.c), locked: false }])}><Plus /> Add colour</Button>}
        <span className="self-center text-xs text-fg-muted">Press Space to generate. Lock colours to keep them.</span>
      </div>
      <ExportRow colours={cols.map((x) => x.c)} name="palette" />
    </div>
  );
}

function Scale() {
  const [stops, setStops] = React.useState(["#0b3d2e", "#f2e8cf"]);
  const [n, setN] = React.useState(9);
  const [space, setSpace] = React.useState<"oklch" | "oklab" | "srgb" | "hsl">("oklch");
  const parsed = stops.map(parseColour);
  const ok = parsed.every(Boolean);
  const out: RGB[] = [];
  if (ok) {
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * (stops.length - 1);
      const seg = Math.min(stops.length - 2, Math.floor(t));
      out.push(interpolate(parsed[seg]!, parsed[seg + 1]!, t - seg, space));
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4">
        {stops.map((s, i) => (
          <div key={i} className="flex items-end gap-1">
            <ColourInput label={`Stop ${i + 1}`} value={s} onChange={(v) => setStops((x) => x.map((y, j) => (j === i ? v : y)))} className="w-44" />
            {stops.length > 2 && <Button size="icon" variant="ghost" aria-label="Remove stop" onClick={() => setStops((x) => x.filter((_, j) => j !== i))}><X /></Button>}
          </div>
        ))}
        {stops.length < 6 && <Button variant="outline" onClick={() => setStops((x) => [...x, "#e76f51"])}><Plus /> Stop</Button>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider label="Steps" value={n} min={3} max={21} onChange={setN} />
        <Segmented label="Interpolation space" value={space} onChange={setSpace} options={[{ value: "oklch", label: "OKLCH" }, { value: "oklab", label: "OKLab" }, { value: "srgb", label: "sRGB" }, { value: "hsl", label: "HSL" }]} />
      </div>
      {ok && <><SwatchRow colours={out} tall /><ExportRow colours={out} name="scale" />
        <div className="space-y-1"><p className="text-xs text-fg-muted">CSS gradient</p><code className="block break-all rounded-md bg-surface-2 p-2 font-mono text-xs">linear-gradient(90deg, {hexes(out).join(", ")})</code></div></>}
      <p className="text-xs text-fg-muted">OKLCH and OKLab give perceptually even steps without the muddy middle you often get in sRGB.</p>
    </div>
  );
}

function Wheel({ mode }: { mode: string }) {
  const [v, setV] = React.useState("#1f7a5c");
  const [n, setN] = React.useState(10);
  const c = parseColour(v);
  const groups: [string, RGB[]][] = !c ? [] :
    mode === "complementary" ? [["Complementary", harmony(c, "complementary")], ["Split complementary", harmony(c, "split")]] :
    mode === "analogous" ? [["Analogous", harmony(c, "analogous")], ["Wide analogous (±60°)", [-60, -30, 0, 30, 60].map((d) => rotateHue(c, d))]] :
    mode === "triadic" ? [["Triadic", harmony(c, "triadic")], ["Tetradic (rectangle)", harmony(c, "tetradic")], ["Square", harmony(c, "square")]] :
    mode === "shades" ? [["Shades", shades(c, n)]] : [["Tints", tints(c, n)]];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface p-4">
        <ColourInput label="Base colour" value={v} onChange={setV} className="w-56" />
        {(mode === "shades" || mode === "tints") && <Slider className="w-56" label="Steps" value={n} min={3} max={20} onChange={setN} />}
      </div>
      {groups.map(([label, cs]) => (
        <div key={label} className="space-y-2"><h3 className="text-[13px] font-semibold">{label}</h3><SwatchRow colours={cs} onPick={(x) => setV(rgbToHex(x))} /><ExportRow colours={cs} /></div>
      ))}
      {c && (mode === "complementary" || mode === "analogous" || mode === "triadic") && <p className="text-xs text-fg-muted">Hues are rotated in HSL around {fmt.hsl(c)}.</p>}
    </div>
  );
}

export default function ColourHarmonyEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "palette");
  if (mode === "palette") return <Palette />;
  if (mode === "random") return <Palette random />;
  if (mode === "scale") return <Scale />;
  return <Wheel mode={mode} />;
}
