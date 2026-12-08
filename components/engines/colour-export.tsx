"use client";
import * as React from "react";
import { fmt, parseColour, rgbToHex, type RGB } from "@/lib/processors/colour/colour";
import { Label, Segmented, Textarea, Input } from "@/components/ui/field";
import { SwatchRow } from "@/components/tools/colour-input";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { slugify } from "@/lib/processors/text/basic";
import type { EngineProps } from "./types";

type Fmt = "css" | "scss" | "json" | "tailwind" | "tailwind3";

export default function ColourExportEngine(_: EngineProps) {
  const [input, setInput] = React.useState("primary #1f7a5c\nsecondary #e9c46a\naccent #e76f51\nink #1b1b1b\npaper #faf7f2");
  const [format, setFormat] = React.useState<Fmt>("css");
  const [notation, setNotation] = React.useState<"hex" | "rgb" | "hsl" | "oklch">("hex");
  const [prefix, setPrefix] = React.useState("color");
  const entries: { name: string; c: RGB }[] = [];
  input.split(/\n|,(?![^(]*\))/).forEach((line, i) => {
    const t = line.trim(); if (!t) return;
    const m = t.match(/^([a-z][\w-]*)\s*[:=]?\s+(.+)$/i);
    const c = parseColour(m ? m[2].trim() : t) ?? parseColour(t);
    if (c) entries.push({ name: m && parseColour(m[2].trim()) ? slugify(m[1]) : `${i + 1}`, c });
  });
  const val = (c: RGB) => notation === "oklch" ? fmt.oklch(c) : notation === "hsl" ? fmt.hsl(c) : notation === "rgb" ? fmt.rgb(c) : rgbToHex(c);
  const p = prefix ? `${slugify(prefix)}-` : "";
  const out =
    format === "css" ? `:root {\n${entries.map((e) => `  --${p}${e.name}: ${val(e.c)};`).join("\n")}\n}` :
    format === "scss" ? entries.map((e) => `$${p}${e.name}: ${val(e.c)};`).join("\n") :
    format === "json" ? JSON.stringify(Object.fromEntries(entries.map((e) => [e.name, val(e.c)])), null, 2) :
    format === "tailwind" ? `@theme {\n${entries.map((e) => `  --color-${e.name}: ${val(e.c)};`).join("\n")}\n}` :
    `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${entries.map((e) => `        "${e.name}": "${val(e.c)}",`).join("\n")}\n      },\n    },\n  },\n};`;
  const ext = { css: "css", scss: "scss", json: "json", tailwind: "css", tailwind3: "js" }[format];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="space-y-1.5"><Label htmlFor="ce-in">Colours (one per line, optionally “name colour”)</Label><Textarea id="ce-in" rows={10} value={input} onChange={(e) => setInput(e.target.value)} className="font-mono text-sm" /></div>
        {entries.length > 0 && <SwatchRow colours={entries.map((e) => e.c)} />}
        <p className="text-xs text-fg-muted">{entries.length} colours recognised.</p>
      </div>
      <div className="space-y-3">
        <Segmented label="Format" value={format} onChange={setFormat} options={[{ value: "css", label: "CSS vars" }, { value: "scss", label: "SCSS" }, { value: "json", label: "JSON" }, { value: "tailwind", label: "Tailwind v4" }, { value: "tailwind3", label: "Tailwind v3" }]} />
        <div className="flex flex-wrap items-end gap-3">
          <Segmented label="Notation" value={notation} onChange={setNotation} options={[{ value: "hex", label: "HEX" }, { value: "rgb", label: "RGB" }, { value: "hsl", label: "HSL" }, { value: "oklch", label: "OKLCH" }]} />
          {(format === "css" || format === "scss") && <div className="space-y-1"><Label htmlFor="ce-p">Prefix</Label><Input id="ce-p" value={prefix} onChange={(e) => setPrefix(e.target.value)} className="h-8 w-32" /></div>}
        </div>
        <pre className="max-h-96 overflow-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-[13px]">{out}</pre>
        <div className="flex gap-2"><CopyButton text={out} /><DownloadButton size="sm" variant="outline" text={out} filename={`colours.${ext}`} /></div>
      </div>
    </div>
  );
}
