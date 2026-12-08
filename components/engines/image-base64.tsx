"use client";
import * as React from "react";
import { FileDrop } from "@/components/upload/file-drop";
import { Segmented } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { bytesToBase64 } from "@/lib/processors/text/encoding";
import { detectType } from "@/lib/files/signature";
import { baseName, formatBytes } from "@/lib/files/format";
import { useObjectUrl } from "@/hooks/use-object-url";
import type { EngineProps } from "./types";

export default function ImageBase64Engine(_: EngineProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [b64, setB64] = React.useState("");
  const [mime, setMime] = React.useState("");
  const [as, setAs] = React.useState<"datauri" | "raw" | "css" | "html" | "md">("datauri");
  const url = useObjectUrl(files[0]);
  React.useEffect(() => {
    setB64("");
    if (!files[0]) return;
    files[0].arrayBuffer().then((buf) => { const u = new Uint8Array(buf); setMime(detectType(u)?.mime ?? (files[0].type || "application/octet-stream")); setB64(bytesToBase64(u)); });
  }, [files]);
  const data = `data:${mime};base64,${b64}`;
  const out = as === "raw" ? b64 : as === "css" ? `background-image: url("${data}");` : as === "html" ? `<img src="${data}" alt="" />` : as === "md" ? `![image](${data})` : data;
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["image"]} accept="image/*" label="an image" />
      {files[0] && files[0].size > 2 * 1024 * 1024 && <Alert tone="warning">Base64 makes files about 33% larger. Embedding images over a few hundred KB usually hurts page performance.</Alert>}
      {b64 && (
        <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <div className="space-y-2">{url && <img src={url} alt="" className="w-full rounded-lg border border-border object-contain checker" />}<p className="text-xs text-fg-muted">{mime} · {formatBytes(files[0].size)} → {formatBytes(out.length)} as text</p></div>
          <div className="space-y-2">
            <Segmented label="Output" value={as} onChange={setAs} options={[{ value: "datauri", label: "Data URI" }, { value: "raw", label: "Base64 only" }, { value: "css", label: "CSS" }, { value: "html", label: "HTML <img>" }, { value: "md", label: "Markdown" }]} />
            <textarea readOnly value={out.length > 2_000_000 ? `${out.slice(0, 2_000_000)}\n… (truncated in view — use Copy or Download for the full text)` : out} rows={12} className="w-full break-all rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs" aria-label="Base64 output" />
            <div className="flex gap-2"><CopyButton text={out} /><DownloadButton size="sm" variant="outline" text={out} filename={`${baseName(files[0].name)}.base64.txt`} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
