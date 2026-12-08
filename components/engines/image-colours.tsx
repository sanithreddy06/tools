"use client";
import * as React from "react";
import { loadImage, samplePixels } from "@/lib/processors/image/canvas";
import { extractPalette } from "@/lib/processors/image/palette";
import { fmt, rgbToHex, textOn, type RGB } from "@/lib/processors/colour/colour";
import { FileDrop } from "@/components/upload/file-drop";
import { Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import { useObjectUrl } from "@/hooks/use-object-url";
import type { EngineProps } from "./types";

export default function ImageColoursEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [k, setK] = React.useState(6);
  const [data, setData] = React.useState<ImageData | null>(null);
  const [err, setErr] = React.useState("");
  const url = useObjectUrl(files[0]);
  React.useEffect(() => {
    if (!files[0]) { setData(null); return; }
    let live = true; setErr("");
    loadImage(files[0]).then((img) => { if (live) setData(samplePixels(img, 200)); img.close(); }).catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [files]);
  const pal = React.useMemo(() => (data ? extractPalette(data, k) : []), [data, k]);
  const hex = pal.map((p) => rgbToHex(p.colour));
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["raster", "svg"]} accept="image/*" label="an image" />
      {err && <Alert tone="danger">{err}</Alert>}
      {url && pal.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
          <img src={url} alt="Uploaded" className="max-h-96 w-full rounded-lg border border-border object-contain checker" />
          <div className="space-y-3">
            <Slider label="Number of colours" value={k} min={2} max={12} onChange={setK} />
            <div className="flex h-14 overflow-hidden rounded-lg border border-border">{pal.map((p, i) => <div key={i} style={{ background: hex[i], flex: Math.max(0.04, p.share) }} title={`${hex[i]} · ${(p.share * 100).toFixed(1)}%`} />)}</div>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {pal.map((p, i) => (
                <li key={i} className="flex items-center gap-3 px-3 py-2">
                  <span className="grid h-8 w-12 place-items-center rounded text-[10px] font-medium" style={{ background: hex[i], color: textOn(p.colour as RGB) }}>{(p.share * 100).toFixed(0)}%</span>
                  <code className="font-mono text-sm">{hex[i]}</code>
                  <code className="hidden flex-1 truncate font-mono text-xs text-fg-muted sm:block">{fmt.rgb(p.colour)}</code>
                  <CopyButton text={hex[i]} size="icon-sm" variant="ghost" />
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2"><CopyButton text={hex.join(", ")} label="Copy all" /><CopyButton text={`:root {\n${hex.map((h, i) => `  --palette-${i + 1}: ${h};`).join("\n")}\n}`} label="Copy as CSS" /></div>
          </div>
        </div>
      )}
    </div>
  );
}
