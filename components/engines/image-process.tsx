"use client";
import * as React from "react";
import { Play } from "lucide-react";
import { processImage, type ImageOpts, type ImageResult, type OutFormat, type Position } from "@/lib/processors/image/ops";
import { NEUTRAL, PRESETS, type FilterValues } from "@/lib/processors/image/filters";
import { canEncode } from "@/lib/processors/image/canvas";
import { FileDrop, FileList } from "@/components/upload/file-drop";
import { Checkbox, Input, Label, Segmented, Select, Slider } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert, Spinner } from "@/components/ui/feedback";
import { ColourInput } from "@/components/tools/colour-input";
import { NumField, num } from "@/components/tools/calc-bits";
import { JobStatus, ResultCard, Section } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { useObjectUrl } from "@/hooks/use-object-url";
import { downloadAsZip } from "@/lib/files/download";
import { formatBytes } from "@/lib/files/format";
import type { FileKind } from "@/lib/validators/files";
import { cfg, type EngineProps } from "./types";

const SOCIAL: [string, number, number][] = [
  ["Instagram post (square)", 1080, 1080], ["Instagram portrait", 1080, 1350], ["Instagram / WhatsApp story", 1080, 1920],
  ["Facebook post", 1200, 630], ["Facebook cover", 1640, 624], ["X (Twitter) post", 1600, 900], ["X (Twitter) header", 1500, 500],
  ["LinkedIn post", 1200, 627], ["LinkedIn banner", 1584, 396], ["YouTube thumbnail", 1280, 720], ["YouTube channel art", 2560, 1440],
  ["Open Graph image", 1200, 630], ["Pinterest pin", 1000, 1500], ["Profile picture", 800, 800],
];
const ACCEPT: Record<string, { kinds: FileKind[]; accept: string; label: string }> = {
  jpeg: { kinds: ["jpeg"], accept: "image/jpeg,.jpg,.jpeg", label: "JPG images" },
  png: { kinds: ["png"], accept: "image/png,.png", label: "PNG images" },
  webp: { kinds: ["webp"], accept: "image/webp,.webp", label: "WebP images" },
  any: { kinds: ["raster", "svg"], accept: "image/*", label: "images" },
};
const POS: { value: Position; label: string }[] = [
  { value: "tl", label: "↖" }, { value: "tc", label: "↑" }, { value: "tr", label: "↗" }, { value: "ml", label: "←" }, { value: "mc", label: "•" },
  { value: "mr", label: "→" }, { value: "bl", label: "↙" }, { value: "bc", label: "↓" }, { value: "br", label: "↘" },
];

function defaults(mode: string, format: string, filter: string): ImageOpts {
  const f: FilterValues = { ...NEUTRAL };
  if (filter === "grayscale") f.grayscale = 100;
  if (filter === "blur") f.blur = 4;
  return {
    mode, format: (format === "keep" ? "keep" : `image/${format}`) as OutFormat, quality: mode === "compress" ? 0.75 : 0.9, background: mode === "border" ? "#ffffff" : mode === "rotate" ? "transparent" : "#ffffff",
    resizeBy: "pixels", width: 1280, height: "", percent: 50, lockAspect: true, noUpscale: false, maxSide: "",
    angle: 90, flipH: true, flipV: false, text: "© Your name", textSize: 5, textColour: "#ffffff", opacity: 0.6, position: "br",
    borderWidth: 24, radius: 8, circle: false, filters: f, block: 16, targetW: 1080, targetH: 1080, fit: "cover",
  };
}

export default function ImageProcessEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "convert");
  const filterMode = cfg(tool, "filter", "all");
  const accept = ACCEPT[cfg(tool, "accept", "any")] ?? ACCEPT.any;
  const fixedFormat = cfg(tool, "format", mode === "convert" ? "png" : "keep");
  const [files, setFiles] = React.useState<File[]>([]);
  const [o, setO] = React.useState<ImageOpts>(() => defaults(mode, fixedFormat, filterMode));
  const set = <K extends keyof ImageOpts>(k: K, v: ImageOpts[K]) => setO((p) => ({ ...p, [k]: v }));
  const setF = (k: keyof FilterValues, v: number) => setO((p) => ({ ...p, filters: { ...p.filters, [k]: v } }));
  const [preview, setPreview] = React.useState<ImageResult | null>(null);
  const [previewErr, setPreviewErr] = React.useState("");
  const [previewBusy, setPreviewBusy] = React.useState(false);
  const [support, setSupport] = React.useState<Record<string, boolean>>({});
  const job = useJob<{ ok: ImageResult[]; failed: { name: string; error: string }[] }>();
  const srcUrl = useObjectUrl(files[0]);
  const outUrl = useObjectUrl(preview?.blob);

  React.useEffect(() => {
    Promise.all(["image/webp", "image/avif"].map(async (t) => [t, await canEncode(t)] as const)).then((r) => setSupport(Object.fromEntries(r)));
  }, []);

  // Live preview of the first file (debounced).
  React.useEffect(() => {
    if (!files[0]) { setPreview(null); return; }
    let live = true;
    const t = setTimeout(() => {
      setPreviewBusy(true); setPreviewErr("");
      processImage(files[0], o).then((r) => live && setPreview(r)).catch((e) => live && (setPreview(null), setPreviewErr(errorMessage(e)))).finally(() => live && setPreviewBusy(false));
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [files, o]);

  const runAll = () => job.run(async ({ signal, progress }) => {
    const ok: ImageResult[] = [], failed: { name: string; error: string }[] = [];
    for (let i = 0; i < files.length; i++) {
      progress(i / files.length, `Processing ${i + 1} of ${files.length}: ${files[i].name}`);
      try { ok.push(await processImage(files[i], o, signal)); } catch (e) { if (signal.aborted) throw e; failed.push({ name: files[i].name, error: errorMessage(e) }); }
      await new Promise((r) => setTimeout(r, 0));
    }
    return { ok, failed };
  });

  const fmtOptions: { value: string; label: string }[] = [
    ...(mode === "convert" ? [] : [{ value: "keep", label: "Same as input" }]),
    { value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" },
    { value: "image/webp", label: `WebP${support["image/webp"] === false ? " (unsupported here)" : ""}` },
    { value: "image/avif", label: `AVIF${support["image/avif"] === false ? " (unsupported here)" : ""}` },
  ];
  const fmtUnsupported = (o.format === "image/avif" || o.format === "image/webp") && support[o.format] === false;
  const showQuality = ["image/jpeg", "image/webp", "image/avif"].includes(o.format) || (o.format === "keep" && files.some((f) => f.type === "image/jpeg" || f.type === "image/webp"));
  const result = job.state.status === "done" ? job.state.result : null;

  return (
    <div className="space-y-5">
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={accept.kinds} accept={accept.accept} label={accept.label} multiple hideList />
      {files.length > 0 && <FileList files={files} onRemove={(i) => setFiles((f) => f.filter((_, j) => j !== i))} onClear={() => setFiles([])} />}

      <Section title="Options">
        <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
          {mode === "resize" && (<>
            <Segmented label="Resize by" value={o.resizeBy} onChange={(v) => set("resizeBy", v)} options={[{ value: "pixels", label: "Pixels" }, { value: "percent", label: "Percentage" }]} className="self-end" />
            {o.resizeBy === "pixels" ? (<>
              <NumField label="Width (px)" value={String(o.width)} onChange={(v) => set("width", v === "" ? "" : num(v) || "")} placeholder="auto" />
              <NumField label="Height (px)" value={String(o.height)} onChange={(v) => set("height", v === "" ? "" : num(v) || "")} placeholder="auto" />
              <Checkbox label="Keep aspect ratio (fit inside)" checked={o.lockAspect} onChange={(v) => set("lockAspect", v)} />
            </>) : <Slider label="Scale" value={o.percent} min={1} max={400} onChange={(v) => set("percent", v)} format={(v) => `${v}%`} />}
            <Checkbox label="Never enlarge" checked={o.noUpscale} onChange={(v) => set("noUpscale", v)} />
          </>)}
          {mode === "compress" && <NumField label="Max width/height (optional)" value={String(o.maxSide)} onChange={(v) => set("maxSide", v === "" ? "" : num(v) || "")} suffix="px" placeholder="keep size" hint="Downscaling saves far more than quality alone." />}
          {mode === "rotate" && (<>
            <div className="space-y-1.5"><Label>Angle</Label><div className="flex flex-wrap gap-1">{[90, 180, 270].map((a) => <Button key={a} size="sm" variant={o.angle === a ? "primary" : "outline"} onClick={() => set("angle", a)}>{a}°</Button>)}</div></div>
            <Slider label="Custom angle" value={o.angle} min={-180} max={360} onChange={(v) => set("angle", v)} format={(v) => `${v}°`} />
            {o.angle % 90 !== 0 && <ColourInput label="Corner fill" value={o.background} onChange={(v) => set("background", v)} />}
          </>)}
          {mode === "flip" && (<><Checkbox label="Flip horizontally (mirror)" checked={o.flipH} onChange={(v) => set("flipH", v)} /><Checkbox label="Flip vertically" checked={o.flipV} onChange={(v) => set("flipV", v)} /></>)}
          {mode === "watermark" && (<>
            <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="wm-t">Watermark text</Label><Input id="wm-t" value={o.text} onChange={(e) => set("text", e.target.value)} maxLength={200} /></div>
            <ColourInput label="Text colour" value={o.textColour} onChange={(v) => set("textColour", v)} />
            <Slider label="Size" value={o.textSize} min={1} max={25} step={0.5} onChange={(v) => set("textSize", v)} format={(v) => `${v}%`} />
            <Slider label="Opacity" value={Math.round(o.opacity * 100)} min={5} max={100} onChange={(v) => set("opacity", v / 100)} format={(v) => `${v}%`} />
            <div className="space-y-1.5"><Label>Position</Label>
              <div className="flex items-start gap-3"><div className="grid w-28 grid-cols-3 gap-1">{POS.map((p) => <Button key={p.value} size="icon-sm" variant={o.position === p.value ? "primary" : "outline"} onClick={() => set("position", p.value)} aria-label={`Position ${p.value}`}>{p.label}</Button>)}</div>
                <Button size="sm" variant={o.position === "tile" ? "primary" : "outline"} onClick={() => set("position", "tile")}>Tile</Button></div></div>
          </>)}
          {mode === "border" && (<><Slider label="Border width" value={o.borderWidth} min={1} max={400} onChange={(v) => set("borderWidth", v)} format={(v) => `${v}px`} /><ColourInput label="Border colour" value={o.background} onChange={(v) => set("background", v)} /></>)}
          {mode === "rounded" && (<><Checkbox label="Circle / ellipse" checked={o.circle} onChange={(v) => set("circle", v)} />{!o.circle && <Slider label="Corner radius" value={o.radius} min={1} max={50} onChange={(v) => set("radius", v)} format={(v) => `${v}%`} />}</>)}
          {mode === "background" && <ColourInput label="Background colour" value={o.background} onChange={(v) => set("background", v)} />}
          {mode === "pixelate" && <Slider label="Block size" value={o.block} min={2} max={100} onChange={(v) => set("block", v)} format={(v) => `${v}px`} />}
          {mode === "social" && (<>
            <div className="space-y-1.5"><Label htmlFor="soc">Preset</Label>
              <Select id="soc" value={`${o.targetW}x${o.targetH}`} onChange={(e) => { const [w, h] = e.target.value.split("x").map(Number); setO((p) => ({ ...p, targetW: w, targetH: h })); }}>
                {SOCIAL.map(([n, w, h]) => <option key={n} value={`${w}x${h}`}>{n} — {w}×{h}</option>)}
              </Select></div>
            <Segmented label="Fit" value={o.fit} onChange={(v) => set("fit", v)} options={[{ value: "cover", label: "Fill & crop" }, { value: "contain", label: "Fit with padding" }]} className="self-end" />
            {o.fit === "contain" && <ColourInput label="Padding colour" value={o.background} onChange={(v) => set("background", v)} />}
            <p className="text-xs text-fg-muted sm:col-span-full">Platforms change recommended sizes from time to time; these are common current values.</p>
          </>)}
          {mode === "filter" && (<>
            <div className="flex flex-wrap gap-1 sm:col-span-full">{Object.entries(PRESETS).map(([n, p]) => <Button key={n} size="sm" variant="outline" onClick={() => set("filters", { ...NEUTRAL, ...p })}>{n}</Button>)}</div>
            {(filterMode === "all" || filterMode === "brightness") && <Slider label="Brightness" value={o.filters.brightness} min={0} max={200} onChange={(v) => setF("brightness", v)} format={(v) => `${v}%`} />}
            {(filterMode === "all" || filterMode === "contrast") && <Slider label="Contrast" value={o.filters.contrast} min={0} max={200} onChange={(v) => setF("contrast", v)} format={(v) => `${v}%`} />}
            {(filterMode === "all" || filterMode === "saturate") && <Slider label="Saturation" value={o.filters.saturate} min={0} max={300} onChange={(v) => setF("saturate", v)} format={(v) => `${v}%`} />}
            {filterMode === "all" && <Slider label="Hue rotate" value={o.filters.hue} min={-180} max={180} onChange={(v) => setF("hue", v)} format={(v) => `${v}°`} />}
            {(filterMode === "all" || filterMode === "grayscale") && <Slider label="Grayscale" value={o.filters.grayscale} min={0} max={100} onChange={(v) => setF("grayscale", v)} format={(v) => `${v}%`} />}
            {filterMode === "all" && <Slider label="Sepia" value={o.filters.sepia} min={0} max={100} onChange={(v) => setF("sepia", v)} format={(v) => `${v}%`} />}
            {filterMode === "all" && <Slider label="Invert" value={o.filters.invert} min={0} max={100} onChange={(v) => setF("invert", v)} format={(v) => `${v}%`} />}
            {(filterMode === "all" || filterMode === "blur") && <Slider label="Blur" value={o.filters.blur} min={0} max={50} step={0.5} onChange={(v) => setF("blur", v)} format={(v) => `${v}`} />}
          </>)}

          {(mode !== "convert" || fixedFormat === "any" || tool.slug === "batch-image-converter" || tool.slug === "avif-converter") ? (
            <div className="space-y-1.5"><Label htmlFor="fmt">Output format</Label>
              <Select id="fmt" value={o.format} onChange={(e) => set("format", e.target.value as OutFormat)}>
                {fmtOptions.filter((f) => mode !== "rounded" || f.value !== "image/jpeg").map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </Select></div>
          ) : null}
          {showQuality && <Slider label="Quality" value={Math.round(o.quality * 100)} min={10} max={100} onChange={(v) => set("quality", v / 100)} format={(v) => `${v}%`} />}
          {(o.format === "image/jpeg" && mode !== "background" && mode !== "border") && <ColourInput label="Fill transparency with" value={o.background === "transparent" ? "#ffffff" : o.background} onChange={(v) => set("background", v)} />}
        </div>
        {fmtUnsupported && <Alert tone="warning" title="Your browser can't encode this format">Choose WebP, PNG or JPG instead, or try a recent Chrome/Edge/Firefox for {o.format === "image/avif" ? "AVIF" : "WebP"} encoding.</Alert>}
      </Section>

      {files[0] && (
        <Section title={files.length > 1 ? `Preview (first of ${files.length})` : "Preview"} actions={previewBusy ? <Spinner /> : null}>
          {previewErr ? <Alert tone="danger">{previewErr}</Alert> : (
            <div className="grid gap-3 md:grid-cols-2">
              <figure className="space-y-1"><figcaption className="text-xs text-fg-muted">Original · {formatBytes(files[0].size)}</figcaption>{srcUrl && <img src={srcUrl} alt="Original" className="max-h-96 w-full rounded-md border border-border object-contain checker" />}</figure>
              <figure className="space-y-1"><figcaption className="text-xs text-fg-muted">Result{preview ? ` · ${preview.width}×${preview.height} · ${formatBytes(preview.blob.size)}` : ""}</figcaption>{outUrl && <img src={outUrl} alt="Processed preview" className="max-h-96 w-full rounded-md border border-border object-contain checker" />}</figure>
            </div>
          )}
          {preview?.note && <p className="text-sm text-fg-muted">{preview.note}</p>}
        </Section>
      )}

      {files.length > 0 && (
        <div className="space-y-3">
          <Button variant="primary" size="lg" onClick={runAll} disabled={job.running || fmtUnsupported}><Play /> {files.length > 1 ? `Process ${files.length} images` : "Process image"}</Button>
          <JobStatus state={job.state} onCancel={job.cancel} />
          {result && (
            <div className="space-y-2">
              {result.failed.length > 0 && <Alert tone="warning" title={`${result.failed.length} file(s) couldn't be processed`}><ul>{result.failed.map((f) => <li key={f.name}>{f.name}: {f.error}</li>)}</ul></Alert>}
              {result.ok.length > 1 && <Button variant="primary" onClick={() => downloadAsZip(result.ok.map((r) => ({ name: r.name, blob: r.blob })), `${tool.slug}.zip`)}>Download all as ZIP</Button>}
              {result.ok.map((r, i) => <ResultCard key={i} name={r.name} blob={r.blob} originalSize={files.find((f) => r.name.startsWith(f.name.replace(/\.[^.]+$/, "")))?.size} extra={<p className="text-xs text-fg-muted">{r.width}×{r.height}{r.note ? ` · ${r.note}` : ""}</p>} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
