"use client";
import * as React from "react";
import { ArrowLeftRight, Plus, X } from "lucide-react";
import { Input, Label } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { formatOffset, listTimeZones, localZone, zoneAbbrev, zoneOffsetMinutes, zonedToInstant, cityName } from "@/lib/processors/calc/timezone";

export function ZonePicker({ value, onChange, label, zones }: { value: string; onChange: (z: string) => void; label: string; zones: string[] }) {
  const id = React.useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} list={`${id}-list`} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      <datalist id={`${id}-list`}>{zones.map((z) => <option key={z} value={z}>{cityName(z)}</option>)}</datalist>
    </div>
  );
}

export default function TimezoneEngine() {
  const zones = React.useMemo(() => listTimeZones(), []);
  // Engines render only in the browser, so the initial values can come from the user's clock and zone.
  const [from, setFrom] = React.useState(() => localZone());
  const [targets, setTargets] = React.useState(["America/New_York", "Europe/London", "UTC"]);
  const [start] = React.useState(() => new Date());
  const pad = (x: number) => String(x).padStart(2, "0");
  const [date, setDate] = React.useState(() => `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`);
  const [time, setTime] = React.useState(() => `${pad(start.getHours())}:${pad(start.getMinutes())}`);
  const valid = (z: string) => zones.includes(z);
  const [y, mo, d] = date.split("-").map(Number); const [h, mi] = time.split(":").map(Number);
  const instant = valid(from) && y && Number.isFinite(h) ? zonedToInstant(y, mo, d, h, mi, from) : null;
  const fmtZ = (z: string) => instant ? new Intl.DateTimeFormat("en-IN", { timeZone: z, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).format(instant) : "";
  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-3">
        <ZonePicker label="From time zone" value={from} onChange={setFrom} zones={zones} />
        <div className="space-y-1.5"><Label htmlFor="tz-d">Date</Label><Input id="tz-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="tz-t">Time</Label><Input id="tz-t" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        {!valid(from) && <p className="text-sm text-danger sm:col-span-3">Choose a time zone from the list (e.g. Asia/Kolkata).</p>}
      </div>
      {instant && (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          <li className="flex flex-wrap items-center gap-3 bg-surface-2 px-4 py-3">
            <div className="min-w-40 flex-1"><div className="font-medium">{cityName(from)} <span className="text-xs text-fg-muted">{zoneAbbrev(instant, from)} · {formatOffset(zoneOffsetMinutes(instant, from))}</span></div></div>
            <div className="font-mono tabular-nums">{fmtZ(from)}</div>
          </li>
          {targets.map((z, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-56 flex-1"><Input aria-label="Target zone" list="tz-all" value={z} onChange={(e) => setTargets((t) => t.map((x, j) => (j === i ? e.target.value : x)))} className="h-8" /></div>
              {valid(z) ? (<><span className="text-xs text-fg-muted">{zoneAbbrev(instant, z)} · {formatOffset(zoneOffsetMinutes(instant, z))}</span><div className="font-mono tabular-nums">{fmtZ(z)}</div></>) : <span className="text-sm text-danger">Unknown zone</span>}
              <Button size="icon-sm" variant="ghost" aria-label="Swap with source" onClick={() => { if (valid(z)) { setTargets((t) => t.map((x, j) => (j === i ? from : x))); setFrom(z); } }}><ArrowLeftRight /></Button>
              <Button size="icon-sm" variant="ghost" aria-label="Remove" onClick={() => setTargets((t) => t.filter((_, j) => j !== i))}><X /></Button>
            </li>
          ))}
        </ul>
      )}
      <datalist id="tz-all">{zones.map((z) => <option key={z} value={z} />)}</datalist>
      <Button size="sm" variant="outline" onClick={() => setTargets((t) => [...t, "Asia/Tokyo"])}><Plus /> Add time zone</Button>
      <p className="text-xs text-fg-muted">Offsets and daylight-saving rules come from your browser&apos;s built-in time-zone database. Times that don&apos;t exist during a DST change are shifted forward.</p>
    </div>
  );
}
