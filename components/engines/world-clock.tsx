"use client";
import * as React from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { useLocalStore } from "@/hooks/use-local-store";
import { cityName, formatOffset, listTimeZones, localZone, zoneOffsetMinutes } from "@/lib/processors/calc/timezone";
import type { EngineProps } from "./types";

export default function WorldClockEngine(_: EngineProps) {
  const zones = React.useMemo(() => listTimeZones(), []);
  const [list, setList] = useLocalStore<string[]>("world-clock", ["Asia/Kolkata", "Europe/London", "America/New_York", "Asia/Singapore", "Australia/Sydney"]);
  const [now, setNow] = React.useState<Date | null>(null);
  const [add, setAdd] = React.useState("");
  const [here, setHere] = React.useState("UTC");
  React.useEffect(() => { setHere(localZone()); setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  if (!now) return null;
  const hereOff = zoneOffsetMinutes(now, here);
  const doAdd = () => { if (zones.includes(add) && !list.includes(add)) { setList([...list, add]); setAdd(""); } };
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[here, ...list.filter((z) => z !== here)].map((z, i) => {
          const off = zoneOffsetMinutes(now, z); const diff = (off - hereOff) / 60;
          const hour = +new Intl.DateTimeFormat("en-US", { timeZone: z, hour: "numeric", hourCycle: "h23" }).format(now);
          return (
            <div key={z} className="relative rounded-lg border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div><div className="font-medium">{cityName(z)}{i === 0 && <span className="ml-2 text-xs text-accent">You</span>}</div><div className="text-xs text-fg-muted">{z} · {formatOffset(off)}</div></div>
                {i > 0 && <Button size="icon-sm" variant="ghost" aria-label={`Remove ${cityName(z)}`} onClick={() => setList(list.filter((x) => x !== z))}><X /></Button>}
              </div>
              <div className="mt-3 font-mono text-3xl font-semibold tabular-nums">{new Intl.DateTimeFormat("en-IN", { timeZone: z, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now)}</div>
              <div className="mt-1 text-sm text-fg-muted">{new Intl.DateTimeFormat("en-IN", { timeZone: z, weekday: "long", day: "numeric", month: "short" }).format(now)} · {i === 0 ? "local" : diff === 0 ? "same time" : `${diff > 0 ? "+" : ""}${diff} h`} {hour >= 6 && hour < 18 ? "☀" : "☾"}</div>
            </div>
          );
        })}
      </div>
      <div className="flex max-w-lg gap-2">
        <Input aria-label="Add a time zone" list="wc-zones" value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doAdd()} placeholder="Add a city, e.g. Europe/Paris" />
        <datalist id="wc-zones">{zones.map((z) => <option key={z} value={z}>{cityName(z)}</option>)}</datalist>
        <Button onClick={doAdd} disabled={!zones.includes(add)}><Plus /> Add</Button>
      </div>
      <p className="text-xs text-fg-muted">Your list is saved in this browser only.</p>
    </div>
  );
}
