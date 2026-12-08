"use client";
import * as React from "react";
import { Package } from "lucide-react";
import { canvasToBlob, ctx2d, drawToCanvas, loadImage, makeCanvas, resizeCanvas, type LoadedImage } from "@/lib/processors/image/canvas";
import { buildIco } from "@/lib/processors/image/ico";
import { createZip } from "@/lib/processors/archive/zip";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { ColourInput } from "@/components/tools/colour-input";
import { CopyButton, JobStatus, ResultCard } from "@/components/tools/common";
import { useJob } from "@/hooks/use-job";
import { cfg, type EngineProps } from "./types";

interface Opts { padding: number; background: string; useBg: boolean; radius: number }
async function render(img: LoadedImage, size: number, o: Opts): Promise<Uint8Array> {
  const src = drawToCanvas(img);
  const c = makeCanvas(size, size);
  const x = ctx2d(c);
  if (o.useBg) { x.fillStyle = o.background; x.beginPath(); x.roundRect(0, 0, size, size, (size * o.radius) / 100); x.fill(); }
  const pad = (size * o.padding) / 100, avail = size - 2 * pad;
  const s = Math.min(avail / img.width, avail / img.height);
  const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  x.drawImage(resizeCanvas(src, w, h), Math.round((size - w) / 2), Math.round((size - h) / 2));
  return new Uint8Array(await (await canvasToBlob(c, "image/png")).arrayBuffer());
}

export default function FaviconEngine({ tool }: EngineProps) {
  const pkg = cfg(tool, "mode", "single") === "package";
  const [files, setFiles] = React.useState<File[]>([]);
  const [o, setO] = React.useState<Opts>({ padding: 0, background: "#ffffff", useBg: false, radius: 20 });
  const [name, setName] = React.useState("My website");
  const [theme, setTheme] = React.useState("#1f7a5c");
  const [preview, setPreview] = React.useState<string[]>([]);
  const job = useJob<{ blob: Blob; name: string }>();
  const [warn, setWarn] = React.useState("");
  React.useEffect(() => {
    if (!files[0]) { setPreview([]); return; }
    let live = true;
    loadImage(files[0]).then(async (img) => {
      setWarn(img.width !== img.height ? "Your image isn't square; it will be centred on a square canvas." : img.width < 256 ? "For the sharpest icons, start from an image at least 512×512 pixels." : "");
      const out = await Promise.all([16, 32, 48, 180].map((s) => render(img, s, o)));
      img.close();
      if (live) setPreview(out.map((b) => URL.createObjectURL(new Blob([b as BlobPart], { type: "image/png" }))));
    }).catch((e) => setWarn(e.message));
    return () => { live = false; };
  }, [files, o]);
  React.useEffect(() => () => preview.forEach(URL.revokeObjectURL), [preview]);

  const build = () => job.run(async ({ progress }) => {
    const img = await loadImage(files[0]);
    try {
      const ico = buildIco(await Promise.all([16, 32, 48].map(async (s) => ({ size: s, png: await render(img, s, o) }))));
      if (!pkg) return { blob: ico, name: "favicon.ico" };
      progress(0.3, "Rendering icons");
      const sizes: [string, number, Opts][] = [["apple-touch-icon.png", 180, { ...o, useBg: true }], ["icon-192.png", 192, o], ["icon-512.png", 512, o], ["icon-maskable-512.png", 512, { ...o, useBg: true, radius: 0, padding: Math.max(o.padding, 10) }], ["favicon-32x32.png", 32, o], ["favicon-16x16.png", 16, o]];
      const entries = [{ path: "favicon.ico", data: ico as Blob | string | Uint8Array }];
      for (const [n, s, oo] of sizes) entries.push({ path: n, data: await render(img, s, oo) });
      const manifest = { name, short_name: name.slice(0, 12), icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }], theme_color: theme, background_color: o.useBg ? o.background : "#ffffff", display: "standalone" };
      entries.push({ path: "site.webmanifest", data: JSON.stringify(manifest, null, 2) });
      entries.push({ path: "README.txt", data: `Place these files in your site's root folder and add to <head>:\n\n${snippet}\n` });
      return { blob: await createZip(entries), name: "favicons.zip" };
    } finally { img.close(); }
  });
  const snippet = `<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n<meta name="theme-color" content="${theme}">`;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["raster", "svg"]} accept="image/*" label="a logo or image" />
      {warn && <Alert tone="info">{warn}</Alert>}
      {files[0] && (
        <>
          <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Slider label="Padding" value={o.padding} min={0} max={30} onChange={(v) => setO({ ...o, padding: v })} format={(v) => `${v}%`} />
            <Checkbox label="Solid background" checked={o.useBg} onChange={(v) => setO({ ...o, useBg: v })} />
            {o.useBg && <ColourInput label="Background" value={o.background} onChange={(v) => setO({ ...o, background: v })} />}
            {o.useBg && <Slider label="Corner radius" value={o.radius} min={0} max={50} onChange={(v) => setO({ ...o, radius: v })} format={(v) => `${v}%`} />}
            {pkg && <div className="space-y-1.5"><Label htmlFor="fv-n">App name (manifest)</Label><Input id="fv-n" value={name} onChange={(e) => setName(e.target.value)} /></div>}
            {pkg && <ColourInput label="Theme colour" value={theme} onChange={setTheme} />}
          </div>
          <div className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface-2 p-4">
            {preview.map((u, i) => <figure key={u} className="text-center"><img src={u} alt="" style={{ width: [16, 32, 48, 90][i], height: [16, 32, 48, 90][i], imageRendering: i < 2 ? "pixelated" : "auto" }} className="mx-auto" /><figcaption className="mt-1 text-[11px] text-fg-muted">{[16, 32, 48, 180][i]}px</figcaption></figure>)}
          </div>
          <Button variant="primary" size="lg" onClick={build} disabled={job.running}><Package /> {pkg ? "Generate package" : "Generate favicon.ico"}</Button>
          <JobStatus state={job.state} />
          {job.state.status === "done" && <ResultCard name={job.state.result.name} blob={job.state.result.blob} />}
          {pkg && <div className="space-y-2"><div className="flex items-center justify-between"><h3 className="text-[13px] font-semibold">HTML to add</h3><CopyButton text={snippet} /></div><pre className="overflow-auto rounded-lg bg-surface-2 p-3 font-mono text-xs">{snippet}</pre></div>}
          {!pkg && <p className="text-xs text-fg-muted">The .ico contains 16, 32 and 48 px PNG images.</p>}
        </>
      )}
    </div>
  );
}
