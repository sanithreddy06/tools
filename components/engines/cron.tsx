"use client";
import * as React from "react";
import { Field, Input, Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/feedback";
import { listTimeZones, localZone, formatInZone } from "@/lib/processors/calc/timezone";
import type { EngineProps } from "./types";

const PRESETS = [
  ["*/5 * * * *", "Every 5 minutes"], ["0 * * * *", "Hourly"], ["0 9 * * 1-5", "09:00 on weekdays"], ["30 18 * * 5", "18:30 every Friday"],
  ["0 0 1 * *", "Midnight on the 1st"], ["0 0 * * 0", "Weekly (Sunday)"], ["15 2 1 1 *", "02:15 on 1 January"], ["0 */6 * * *", "Every 6 hours"],
];

export default function CronEngine(_: EngineProps) {
  const [expr, setExpr] = React.useState("0 9 * * 1-5");
  const zones = React.useMemo(listTimeZones, []);
  const [zone, setZone] = React.useState("UTC");
  React.useEffect(() => setZone(localZone()), []);
  const [res, setRes] = React.useState<{ text?: string; next?: Date[]; error?: string }>({});

  React.useEffect(() => {
    let alive = true;
    (async () => {
      const e = expr.trim();
      if (!e) return setRes({});
      try {
        const [{ default: cronstrue }, { CronExpressionParser }] = await Promise.all([import("cronstrue"), import("cron-parser")]);
        const text = cronstrue.toString(e, { use24HourTimeFormat: true, verbose: true });
        const it = CronExpressionParser.parse(e, { tz: zone });
        const next: Date[] = [];
        for (let i = 0; i < 10; i++) next.push(it.next().toDate());
        if (alive) setRes({ text, next });
      } catch (err) {
        if (alive) setRes({ error: String((err as Error).message ?? err) });
      }
    })();
    return () => {
      alive = false;
    };
  }, [expr, zone]);

  const fields = expr.trim().split(/\s+/);
  const names = fields.length === 6 ? ["second", "minute", "hour", "day (month)", "month", "day (week)"] : ["minute", "hour", "day (month)", "month", "day (week)"];

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <Field label="Cron expression" hint="5 fields (minute hour day month weekday), or 6 with seconds first. Supports ranges, steps, lists, L, # and @daily-style macros.">
          <Input value={expr} onChange={(e) => setExpr(e.target.value)} className="h-11 font-mono text-base" spellCheck={false} />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map(([e, l]) => <button key={e} onClick={() => setExpr(e)} className="rounded-full border border-border px-2.5 py-1 text-xs text-fg-muted hover:border-border-strong hover:text-fg">{l}</button>)}
        </div>
      </div>
      {res.error && <Alert tone="danger" title="Invalid expression">{res.error}</Alert>}
      {res.text && (
        <div className="rounded-lg border border-border bg-surface p-5">
          <p className="text-lg font-medium">“{res.text}”</p>
          {fields.length >= 5 && fields.length <= 6 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {fields.map((f, i) => (
                <div key={i} className="rounded-md border border-border bg-surface-2 px-3 py-1.5 text-center">
                  <div className="font-mono text-sm">{f}</div>
                  <div className="text-[11px] text-fg-muted">{names[i]}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {res.next && (
        <div className="space-y-2 rounded-lg border border-border bg-surface p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="text-[13px] font-semibold">Next 10 runs</h3>
            <Field label="Time zone" className="w-64"><Select value={zone} onChange={(e) => setZone(e.target.value)}>{zones.map((z) => <option key={z}>{z}</option>)}</Select></Field>
          </div>
          <ol className="divide-y divide-border font-mono text-[13px]">
            {res.next.map((d, i) => <li key={i} className="flex justify-between py-1.5"><span>{formatInZone(d, zone, { dateStyle: "full", timeStyle: "short" })}</span><span className="text-fg-subtle">{d.toISOString()}</span></li>)}
          </ol>
        </div>
      )}
    </div>
  );
}
