"use client";
import * as React from "react";
import { canvasToBlob, drawToCanvas, loadImage } from "@/lib/processors/image/canvas";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { JobStatus, ResultCard } from "@/components/tools/common";
import { useJob, errorMessage } from "@/hooks/use-job";
import { downloadAsZip } from "@/lib/files/download";
import { baseName } from "@/lib/files/format";
import type { EngineProps } from "./types";

export default function HeicConvertEngine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [fmt, setFmt] = React.useState<"image/jpeg" | "image/png">("image/jpeg");
  const [q, setQ] = React.useState(90);
  const job = useJob<{ ok: { name: string; blob: Blob; size: number }[]; failed: string[] }>();
  const run = () => job.run(async ({ progress }) => {
    const ok = [], failed: string[] = [];
    for (let i = 0; i < files.length; i++) {
      progress(i / files.length, `Converting ${files[i].name}`);
      try {
        const img = await loadImage(files[i]);
        const c = drawToCanvas(img, img.width, img.height, fmt === "image/jpeg" ? "#ffffff" : undefined);
        img.close();
        ok.push({ name: `${baseName(files[i].name)}.${fmt === "image/jpeg" ? "jpg" : "png"}`, blob: await canvasToBlob(c, fmt, q / 100), size: files[i].size });
      } catch (e) { failed.push(`${files[i].name}: ${errorMessage(e)}`); }
    }
    return { ok, failed };
  });
  const res = job.state.status === "done" ? job.state.result : null;
  const allFailed = res && res.ok.length === 0 && res.failed.length > 0;
  return (
    <div className="space-y-4">
      <Alert tone="info" title="Depends on your browser">HEIC decoding uses your browser&apos;s built-in support. Safari on macOS and iOS can decode HEIC; most versions of Chrome, Edge and Firefox can&apos;t. Nothing is uploaded either way.</Alert>
      <FileDrop files={files} onChange={(f) => { setFiles(f); job.reset(); }} kinds={["heic"]} accept=".heic,.heif,image/heic,image/heif" label="HEIC/HEIF photos" multiple />
      {files.length > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <Segmented label="Output" value={fmt} onChange={setFmt} options={[{ value: "image/jpeg", label: "JPG" }, { value: "image/png", label: "PNG" }]} />
          {fmt === "image/jpeg" && <Slider className="w-56" label="Quality" value={q} min={50} max={100} onChange={setQ} format={(v) => `${v}%`} />}
          <Button variant="primary" onClick={run} disabled={job.running}>Convert {files.length > 1 ? `${files.length} photos` : ""}</Button>
        </div>
      )}
      <JobStatus state={job.state} onCancel={job.cancel} />
      {allFailed && <Alert tone="danger" title="Your browser can't decode HEIC">Open this page in Safari on an iPhone, iPad or Mac, or on iPhone set Settings → Camera → Formats → Most Compatible so new photos are saved as JPG.</Alert>}
      {res && !allFailed && res.failed.length > 0 && <Alert tone="warning">{res.failed.join("; ")}</Alert>}
      {res && res.ok.length > 1 && <Button onClick={() => downloadAsZip(res.ok, "converted-photos.zip")}>Download all as ZIP</Button>}
      {res?.ok.map((r) => <ResultCard key={r.name} name={r.name} blob={r.blob} originalSize={r.size} />)}
    </div>
  );
}
