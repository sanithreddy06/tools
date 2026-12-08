"use client";
import * as React from "react";
import { RefreshCw } from "lucide-react";
import { randomBytes, randomString, randomBetween } from "@/lib/processors/crypto/random";
import { bytesToBase64 } from "@/lib/processors/text/encoding";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, NumberInput, Select, Textarea } from "@/components/ui/field";
import { CopyButton, DownloadButton } from "@/components/tools/common";
import { cfg, type EngineProps } from "./types";

const PRESETS: Record<string, string> = {
  alnum: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
  lower: "abcdefghijklmnopqrstuvwxyz0123456789",
  hex: "0123456789abcdef",
  nanoid: "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict",
  digits: "0123456789",
  base58: "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz",
  custom: "",
};

export default function RandomStringEngine({ tool }: EngineProps) {
  const secure = cfg(tool, "mode", "") === "secure";
  const [kind, setKind] = React.useState(secure ? "bytes" : "alnum");
  const [custom, setCustom] = React.useState("ABC123");
  const [len, setLen] = React.useState<number | "">(32);
  const [count, setCount] = React.useState<number | "">(5);
  const [prefix, setPrefix] = React.useState("");
  const [fmt, setFmt] = React.useState<"hex" | "base64" | "base64url">("hex");
  const [min, setMin] = React.useState<number | "">(1);
  const [max, setMax] = React.useState<number | "">(1_000_000);
  const [unique, setUnique] = React.useState(true);
  // Settings changes regenerate; the Generate button bumps the nonce for a fresh batch.
  const [nonce, setNonce] = React.useState(0);
  const gen = () => setNonce((x) => x + 1);
  const { list, err } = React.useMemo((): { list: string[]; err: string | null } => {
    void nonce;
    try {
      const n = Math.min(10000, Math.max(1, Number(count) || 1));
      const L = Math.min(4096, Math.max(1, Number(len) || 1));
      const out = new Set<string>();
      const make = () => {
        if (kind === "bytes") {
          const b = randomBytes(L);
          if (fmt === "hex") return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
          const s = bytesToBase64(b);
          return fmt === "base64" ? s : s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        }
        if (kind === "number") {
          const lo = Number(min), hi = Number(max);
          if (!(hi >= lo)) throw new Error("Maximum must be at least the minimum.");
          return String(randomBetween(lo, hi));
        }
        return prefix + randomString(L, kind === "custom" ? custom : PRESETS[kind]);
      };
      const list: string[] = [];
      let guard = 0;
      while (list.length < n && guard++ < n * 20) {
        const v = make();
        if (unique && out.has(v)) continue;
        out.add(v);
        list.push(v);
      }
      return { list, err: list.length < n ? `Only ${list.length} unique values exist for these settings.` : null };
    } catch (e) {
      return { list: [], err: (e as Error).message };
    }
  }, [kind, custom, len, count, prefix, fmt, min, max, unique, nonce]);
  const text = list.join("\n");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {secure && <option value="bytes">Random bytes (key / salt)</option>}
            {secure && <option value="number">Random integer</option>}
            <option value="alnum">Letters + digits</option>
            <option value="lower">Lower case + digits</option>
            <option value="hex">Hexadecimal</option>
            <option value="base58">Base58 (no look-alikes)</option>
            <option value="nanoid">URL-safe (nanoid alphabet)</option>
            <option value="digits">Digits only</option>
            <option value="custom">Custom characters…</option>
          </Select>
        </Field>
        {kind === "number" ? (
          <>
            <Field label="Minimum"><NumberInput value={min} onChange={setMin} /></Field>
            <Field label="Maximum"><NumberInput value={max} onChange={setMax} /></Field>
          </>
        ) : (
          <Field label={kind === "bytes" ? "Bytes" : "Length"}><NumberInput value={len} min={1} max={4096} onChange={setLen} /></Field>
        )}
        {kind === "bytes" && (
          <Field label="Encoding"><Select value={fmt} onChange={(e) => setFmt(e.target.value as "hex")}><option value="hex">Hex</option><option value="base64">Base64</option><option value="base64url">Base64URL</option></Select></Field>
        )}
        {kind === "custom" && <Field label="Characters"><Input value={custom} onChange={(e) => setCustom(e.target.value)} className="font-mono" /></Field>}
        {kind !== "bytes" && kind !== "number" && <Field label="Prefix (optional)"><Input value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="e.g. sk_test_" className="font-mono" /></Field>}
        <Field label="How many"><NumberInput value={count} min={1} max={10000} onChange={setCount} /></Field>
        <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-4">
          <Checkbox label="No duplicates" checked={unique} onChange={setUnique} />
          <Button variant="primary" onClick={gen} className="ml-auto"><RefreshCw /> Generate</Button>
        </div>
      </div>
      {err && <p className="text-sm text-warning">{err}</p>}
      <div className="rounded-lg border border-border bg-surface">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
          <span className="text-[13px] font-semibold">{list.length} values</span>
          <div className="flex gap-1"><CopyButton text={text} variant="ghost" /><DownloadButton text={text} filename="random.txt" size="sm" variant="outline" /></div>
        </div>
        <Textarea readOnly value={text} rows={Math.min(14, Math.max(4, list.length))} className="rounded-none rounded-b-lg border-0" aria-label="Generated values" />
      </div>
      <p className="text-xs text-fg-muted">All values come from the Web Crypto CSPRNG (crypto.getRandomValues) with rejection sampling to avoid bias.</p>
    </div>
  );
}
