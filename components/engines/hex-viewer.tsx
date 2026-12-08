"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { FileDrop } from "@/components/upload/file-drop";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { formatBytes } from "@/lib/files/format";
import { cfg, type EngineProps } from "./types";

const PAGE_ROWS = 64;

/** Parses "4F 67 67", "0x4f6767" or quoted text into bytes for searching. */
export function parseNeedle(q: string, asText: boolean): Uint8Array | null {
  if (!q) return null;
  if (asText) return new TextEncoder().encode(q);
  const h = q.replace(/0x/gi, "").replace(/[\s,:]/g, "");
  if (!/^([0-9a-f]{2})+$/i.test(h)) return null;
  return Uint8Array.from(h.match(/../g)!, (x) => parseInt(x, 16));
}

export default function HexViewerEngine({ tool }: EngineProps) {
  const binary = cfg(tool, "mode", "hex") === "binary";
  const [files, setFiles] = React.useState<File[]>([]);
  const f = files[0];
  const [width, setWidth] = React.useState(binary ? 8 : 16);
  const [offset, setOffset] = React.useState(0);
  const [bytes, setBytes] = React.useState<Uint8Array>(new Uint8Array());
  const [jump, setJump] = React.useState("");
  const [q, setQ] = React.useState("");
  const [qText, setQText] = React.useState<"hex" | "text">("hex");
  const [found, setFound] = React.useState<{ at: number; len: number } | null>(null);
  const [msg, setMsg] = React.useState("");
  const page = width * PAGE_ROWS;
  React.useEffect(() => { setOffset(0); setFound(null); setMsg(""); }, [f]);
  React.useEffect(() => {
    let live = true;
    if (!f) { setBytes(new Uint8Array()); return; }
    f.slice(offset, offset + page).arrayBuffer().then((b) => live && setBytes(new Uint8Array(b)));
    return () => { live = false; };
  }, [f, offset, page]);
  const go = (o: number) => setOffset(Math.max(0, Math.min(Math.floor(o / width) * width, Math.max(0, Math.floor((f!.size - 1) / width) * width))));
  const search = async (from: number) => {
    const needle = parseNeedle(q, qText === "text");
    if (!needle || !f) { setMsg(qText === "hex" ? "Enter hex bytes like 50 4B 03 04." : "Enter text to find."); return; }
    setMsg("Searching…");
    const CH = 4 * 1024 * 1024;
    for (let start = from; start < f.size; start += CH - needle.length + 1) {
      const buf = new Uint8Array(await f.slice(start, start + CH).arrayBuffer());
      outer: for (let i = 0; i + needle.length <= buf.length; i++) {
        for (let j = 0; j < needle.length; j++) if (buf[i + j] !== needle[j]) continue outer;
        setFound({ at: start + i, len: needle.length }); go(start + i); setMsg(`Found at offset 0x${(start + i).toString(16).toUpperCase()} (${(start + i).toLocaleString()}).`);
        return;
      }
    }
    setFound(null); setMsg(from > 0 ? "No more matches after this point." : "Not found.");
  };
  const rows = Math.ceil(bytes.length / width);
  const addrW = Math.max(8, (f?.size ?? 0).toString(16).length);
  const hi = (i: number) => found && offset + i >= found.at && offset + i < found.at + found.len;
  const fmtB = (b: number) => (binary ? b.toString(2).padStart(8, "0") : b.toString(16).padStart(2, "0").toUpperCase());
  const ascii = (b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "·");
  return (
    <div className="space-y-4">
      <FileDrop files={files} onChange={setFiles} kinds={["any"]} label="any file" warnAbove={Infinity} />
      {f && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Bytes per row"><Select value={width} onChange={(e) => { setWidth(+e.target.value); setOffset(0); }}>{(binary ? [4, 6, 8] : [8, 16, 24, 32]).map((w) => <option key={w}>{w}</option>)}</Select></Field>
            <Field label="Go to offset (hex 0x… or decimal)"><Input className="w-44 font-mono" value={jump} onChange={(e) => setJump(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { const n = /^0x/i.test(jump) ? parseInt(jump, 16) : Number(jump); if (Number.isFinite(n)) go(n); } }} placeholder="0x1F0" /></Field>
            <div className="flex items-end gap-2">
              <Field label={qText === "hex" ? "Find bytes" : "Find text"}><Input className="w-48 font-mono" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search(0)} placeholder={qText === "hex" ? "50 4B 03 04" : "IHDR"} /></Field>
              <Segmented label="Search as" value={qText} onChange={setQText} options={[{ value: "hex", label: "Hex" }, { value: "text", label: "Text" }]} />
              <Button variant="outline" onClick={() => search(0)}><Search /> Find</Button>
              {found && <Button variant="ghost" onClick={() => search(found.at + 1)}>Next</Button>}
            </div>
          </div>
          {msg && <p className="text-sm text-fg-muted" role="status">{msg}</p>}
          <div className="overflow-auto rounded-lg border border-border bg-surface p-3 font-mono text-xs leading-6">
            <div className="whitespace-pre text-fg-subtle">{"Offset".padEnd(addrW)}  {Array.from({ length: width }, (_, i) => (binary ? i.toString(16).toUpperCase().padEnd(8) : i.toString(16).toUpperCase().padStart(2, "0"))).join(" ")}  ASCII</div>
            {Array.from({ length: rows }, (_, r) => {
              const row = bytes.subarray(r * width, (r + 1) * width);
              return (
                <div key={r} className="whitespace-pre">
                  <span className="text-fg-subtle">{(offset + r * width).toString(16).toUpperCase().padStart(addrW, "0")}</span>{"  "}
                  {Array.from({ length: width }, (_, i) => i < row.length ? <span key={i} className={hi(r * width + i) ? "rounded-sm bg-warning-soft text-warning" : row[i] === 0 ? "text-fg-subtle" : ""}>{fmtB(row[i])}{i < width - 1 ? " " : ""}</span> : <span key={i}>{" ".repeat(binary ? 9 : 3)}</span>)}
                  {"  "}<span className="text-fg-muted">{Array.from(row, (b, i) => <span key={i} className={hi(r * width + i) ? "bg-warning-soft text-warning" : ""}>{ascii(b)}</span>)}</span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={offset === 0} onClick={() => go(offset - page)}><ChevronLeft /> Previous</Button>
            <Button size="sm" variant="outline" disabled={offset + page >= f.size} onClick={() => go(offset + page)}>Next <ChevronRight /></Button>
            <Button size="sm" variant="ghost" onClick={() => go(f.size - 1)}>End</Button>
            <span className="text-sm text-fg-muted">Bytes {offset.toLocaleString()}–{Math.min(f.size, offset + page).toLocaleString()} of {f.size.toLocaleString()} ({formatBytes(f.size)})</span>
          </div>
          {f.size === 0 && <Alert tone="info">This file is empty.</Alert>}
        </>
      )}
    </div>
  );
}
