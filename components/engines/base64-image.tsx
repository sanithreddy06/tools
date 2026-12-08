"use client";
import * as React from "react";
import { Label, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { ResultCard } from "@/components/tools/common";
import { KeyValue } from "@/components/ui/panel";
import { base64ToBytes } from "@/lib/processors/text/encoding";
import { detectType } from "@/lib/files/signature";
import { useObjectUrl } from "@/hooks/use-object-url";
import type { EngineProps } from "./types";

export default function Base64ImageEngine(_: EngineProps) {
  const [text, setText] = React.useState("");
  let blob: Blob | null = null, err = "", label = "", ext = "bin", declared = "";
  if (text.trim()) {
    try {
      let s = text.trim();
      const m = s.match(/^data:([^;,]*)(;[^,]*)?,/i);
      if (m) { declared = m[1]; if (!/;base64/i.test(m[2] ?? "")) throw new Error("This data URI isn't Base64-encoded."); s = s.slice(m[0].length); }
      s = s.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
      while (s.length % 4) s += "=";
      if (s.length > 140_000_000) throw new Error("That's too much data to decode in the browser.");
      const bytes = base64ToBytes(s);
      const d = detectType(bytes);
      if (!d || d.family !== "image") throw new Error(`The decoded data is ${d ? d.label : "not a recognised image format"}${declared ? ` (the data URI claimed ${declared})` : ""}.`);
      label = d.label; ext = d.extensions[0];
      blob = new Blob([bytes as BlobPart], { type: d.mime });
    } catch (e) { err = (e as Error).message; }
  }
  const url = useObjectUrl(blob);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="b64">Base64 or data URI</Label><Textarea id="b64" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="data:image/png;base64,iVBORw0KGgo…" className="font-mono text-xs" spellCheck={false} /></div>
      {err && <Alert tone="danger">{err}</Alert>}
      {blob && url && (
        <div className="grid gap-4 md:grid-cols-[1fr_320px]">
          <img src={url} alt="Decoded" className="max-h-96 w-full rounded-lg border border-border object-contain checker" />
          <div className="space-y-3"><KeyValue rows={[["Detected format", label], ...(declared && declared !== blob.type ? [["Declared type", `${declared} (doesn't match content)`] as [string, string]] : [])]} /><ResultCard name={`decoded-image.${ext}`} blob={blob} /></div>
        </div>
      )}
      <p className="text-xs text-fg-muted">The format is detected from the decoded bytes, not from the data URI label. SVG images are previewed as images, so any scripts inside them do not run.</p>
    </div>
  );
}
