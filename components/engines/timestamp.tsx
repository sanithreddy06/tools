"use client";
import * as React from "react";
import { listTimeZones, localZone, formatInZone, zoneOffsetMinutes, formatOffset, zonedToInstant } from "@/lib/processors/calc/timezone";
import { Field, Input, Select, Segmented } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { KeyValue } from "@/components/ui/panel";
import { Alert } from "@/components/ui/feedback";
import { CopyButton } from "@/components/tools/common";
import type { EngineProps } from "./types";

function relative(ms: number): string {
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const diff = (ms - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
  for (const [u, s] of units) if (Math.abs(diff) >= s || u === "second") return rtf.format(Math.round(diff / s), u);
  return "";
}

export default function TimestampEngine(_: EngineProps) {
  const zones = React.useMemo(listTimeZones, []);
  const [zone, setZone] = React.useState("UTC");
  React.useEffect(() => setZone(localZone()), []);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [input, setInput] = React.useState("");
  const [unit, setUnit] = React.useState<"auto" | "s" | "ms">("auto");
  const [dateStr, setDateStr] = React.useState("");

  const parsed = React.useMemo(() => {
    const s = input.trim();
    if (!s) return null;
    if (/^-?\d+(\.\d+)?$/.test(s)) {
      const n = Number(s);
      const u = unit === "auto" ? (Math.abs(n) >= 1e11 ? "ms" : "s") : unit;
      return { date: new Date(u === "s" ? n * 1000 : n), unit: u };
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? { error: "Not a number or a recognisable date." } : { date: d, unit: "date" };
  }, [input, unit]);

  const fromDate = React.useMemo(() => {
    const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return null;
    return zonedToInstant(+m[1], +m[2], +m[3], +m[4], +m[5], zone);
  }, [dateStr, zone]);

  const rows = (d: Date): [string, React.ReactNode][] => {
    const sec = Math.floor(d.getTime() / 1000);
    const iso = d.toISOString();
    return [
      ["Unix seconds", <span key="s" className="flex items-center justify-between gap-2">{sec}<CopyButton text={String(sec)} size="icon-sm" variant="ghost" /></span>],
      ["Unix milliseconds", <span key="ms" className="flex items-center justify-between gap-2">{d.getTime()}<CopyButton text={String(d.getTime())} size="icon-sm" variant="ghost" /></span>],
      ["ISO 8601 (UTC)", <span key="iso" className="flex items-center justify-between gap-2">{iso}<CopyButton text={iso} size="icon-sm" variant="ghost" /></span>],
      [`In ${zone}`, `${formatInZone(d, zone, { dateStyle: "full", timeStyle: "long" })} (${formatOffset(zoneOffsetMinutes(d, zone))})`],
      ["UTC", formatInZone(d, "UTC", { dateStyle: "full", timeStyle: "long" })],
      ["RFC 2822", d.toUTCString()],
      ["Relative", relative(d.getTime())],
    ];
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
        <div>
          <div className="text-xs text-fg-muted">Current Unix time</div>
          <div className="font-mono text-2xl tabular-nums">{Math.floor(now / 1000)}</div>
        </div>
        <div className="flex items-center gap-2">
          <CopyButton text={String(Math.floor(now / 1000))} label="Copy seconds" />
          <CopyButton text={String(now)} label="Copy ms" />
        </div>
      </div>
      <Field label="Display time zone" className="max-w-sm">
        <Select value={zone} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z} value={z}>{z}</option>)}</Select>
      </Field>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <h3 className="text-[13px] font-semibold">Timestamp → date</h3>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Timestamp or date string" className="min-w-52 flex-1"><Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="1767225600 or 2026-01-01T00:00Z" className="font-mono" /></Field>
            <Segmented value={unit} onChange={setUnit} label="Unit" options={[{ value: "auto", label: "Auto" }, { value: "s", label: "s" }, { value: "ms", label: "ms" }]} />
            <Button size="sm" variant="ghost" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>Now</Button>
          </div>
          {parsed && "error" in parsed && <Alert tone="danger">{parsed.error}</Alert>}
          {parsed && "date" in parsed && parsed.date && (isNaN(parsed.date.getTime()) ? <Alert tone="danger">Out of range.</Alert> : (
            <>
              {parsed.unit !== "date" && <p className="text-xs text-fg-muted">Interpreted as {parsed.unit === "s" ? "seconds" : "milliseconds"}.</p>}
              <KeyValue rows={rows(parsed.date)} />
            </>
          ))}
        </div>
        <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <h3 className="text-[13px] font-semibold">Date → timestamp</h3>
          <Field label={`Date and time in ${zone}`}><Input type="datetime-local" value={dateStr} onChange={(e) => setDateStr(e.target.value)} /></Field>
          {fromDate && <KeyValue rows={rows(fromDate)} />}
        </div>
      </div>
    </div>
  );
}
