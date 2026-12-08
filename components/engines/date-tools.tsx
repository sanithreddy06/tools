"use client";
import * as React from "react";
import { Input, Label, Checkbox, Textarea } from "@/components/ui/field";
import { Stat } from "@/components/ui/panel";
import { BigResult, NumField, fmt, num } from "@/components/tools/calc-bits";
import {
  addToDate, businessDays, daysBetween, diffYMD, isLeap, isoWeek, isoWeekStart, longDate, parseYMD, todayYMD, toUTC, weekday, weeksInYear, ymdStr, DAY, fromUTC, type YMD,
} from "@/lib/processors/calc/dates";
import { cfg, type EngineProps } from "./types";

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = React.useId();
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}
const Card = ({ children }: { children: React.ReactNode }) => <div className="space-y-4 rounded-lg border border-border bg-surface p-4">{children}</div>;
const plural = (n: number, w: string) => `${fmt(n)} ${w}${Math.abs(n) === 1 ? "" : "s"}`;
function useToday() { const [t, setT] = React.useState<YMD | null>(null); React.useEffect(() => setT(todayYMD()), []); return t; }

function Age({ days }: { days?: boolean }) {
  const today = useToday();
  const [dob, setDob] = React.useState("2000-01-15");
  const [on, setOn] = React.useState("");
  const a = parseYMD(dob); const b = parseYMD(on) ?? today;
  if (!today) return null;
  const valid = a && b && toUTC(a) <= toUTC(b);
  const diff = valid ? diffYMD(a!, b!) : null;
  const totalDays = valid ? daysBetween(a!, b!) : 0;
  let next: YMD | null = null;
  if (valid) { next = addToDate(a!, { years: diff!.years + 1 }); if (a!.m === b!.m && a!.d === b!.d) next = b; }
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2"><DateField label="Date of birth" value={dob} onChange={setDob} /><DateField label="Age on (defaults to today)" value={on || ymdStr(today)} onChange={setOn} /></div>
      {!valid ? <p className="text-sm text-fg-muted">The date of birth must be on or before the second date.</p> : days ? (
        <>
          <BigResult label="Days old" value={fmt(totalDays)} sub={`Born on a ${weekday(a!)}`} />
          <div className="grid gap-2 sm:grid-cols-4"><Stat label="Weeks" value={fmt(Math.floor(totalDays / 7))} /><Stat label="Hours" value={fmt(totalDays * 24)} /><Stat label="Minutes" value={fmt(totalDays * 1440)} /><Stat label="Seconds" value={fmt(totalDays * 86400)} /></div>
          <p className="text-xs text-fg-muted">Counted in whole calendar days; hours and minutes assume midnight to midnight.</p>
        </>
      ) : (
        <>
          <BigResult label="Age" value={`${plural(diff!.years, "year")}, ${plural(diff!.months, "month")}, ${plural(diff!.days, "day")}`} sub={`Born on a ${weekday(a!)}`} />
          <div className="grid gap-2 sm:grid-cols-3">
            <Stat label="Total months" value={fmt(diff!.years * 12 + diff!.months)} />
            <Stat label="Total days" value={fmt(totalDays)} />
            <Stat label="Next birthday" value={next ? (daysBetween(b!, next) === 0 ? "Today 🎂" : `in ${plural(daysBetween(b!, next), "day")}`) : "—"} hint={next ? `${weekday(next)}, turning ${diff!.years + (daysBetween(b!, next) === 0 ? 0 : 1)}` : undefined} />
          </div>
          {a!.m === 2 && a!.d === 29 && <p className="text-xs text-fg-muted">For 29 February birthdays, non-leap years are counted from 28 February.</p>}
        </>
      )}
    </Card>
  );
}

function Difference() {
  const today = useToday();
  const [s, setS] = React.useState("2026-01-01"); const [e, setE] = React.useState("");
  const [incl, setIncl] = React.useState(false);
  if (!today) return null;
  const a = parseYMD(s), b = parseYMD(e || ymdStr(today));
  if (!a || !b) return <Card><p>Pick two dates.</p></Card>;
  const [x, y] = toUTC(a) <= toUTC(b) ? [a, b] : [b, a];
  const days = daysBetween(x, y) + (incl ? 1 : 0);
  const d = diffYMD(x, incl ? fromUTC(toUTC(y) + DAY) : y);
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2"><DateField label="Start date" value={s} onChange={setS} /><DateField label="End date" value={e || ymdStr(today)} onChange={setE} /></div>
      <Checkbox label="Include the end date (count both days)" checked={incl} onChange={setIncl} />
      <BigResult label="Difference" value={plural(days, "day")} sub={`${plural(d.years, "year")}, ${plural(d.months, "month")}, ${plural(d.days, "day")}`} />
      <div className="grid gap-2 sm:grid-cols-3"><Stat label="Weeks" value={`${fmt(Math.floor(days / 7))} w ${days % 7} d`} /><Stat label="Months (approx.)" value={fmt(days / 30.4375, 2)} /><Stat label="Hours" value={fmt(days * 24)} /></div>
    </Card>
  );
}

function AddSub({ sign }: { sign: 1 | -1 }) {
  const today = useToday();
  const [s, setS] = React.useState("");
  const [y, setY] = React.useState("0"); const [m, setM] = React.useState("0"); const [w, setW] = React.useState("0"); const [d, setD] = React.useState("30");
  if (!today) return null;
  const a = parseYMD(s || ymdStr(today));
  const r = a ? addToDate(a, { years: sign * (num(y) || 0), months: sign * (num(m) || 0), weeks: sign * (num(w) || 0), days: sign * (num(d) || 0) }) : null;
  return (
    <Card>
      <DateField label="Start date" value={s || ymdStr(today)} onChange={setS} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><NumField label="Years" value={y} onChange={setY} /><NumField label="Months" value={m} onChange={setM} /><NumField label="Weeks" value={w} onChange={setW} /><NumField label="Days" value={d} onChange={setD} /></div>
      {r && <BigResult label={sign > 0 ? "New date" : "Earlier date"} value={longDate(r)} sub={ymdStr(r)} />}
      <p className="text-xs text-fg-muted">Years and months are applied first; if the day doesn&apos;t exist (e.g. 31 Feb) it moves to the month&apos;s last day.</p>
    </Card>
  );
}

function Countdown() {
  const [target, setTarget] = React.useState("2027-01-01");
  const [time, setTime] = React.useState("00:00");
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const a = parseYMD(target);
  if (now === null) return null;
  const [hh, mm] = time.split(":").map(Number);
  const t = a ? new Date(a.y, a.m - 1, a.d, hh || 0, mm || 0).getTime() : NaN;
  let ms = t - now; const past = ms < 0; ms = Math.abs(ms);
  const D = Math.floor(ms / DAY), H = Math.floor((ms % DAY) / 3600000), M = Math.floor((ms % 3600000) / 60000), S = Math.floor((ms % 60000) / 1000);
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2"><DateField label="Target date" value={target} onChange={setTarget} />
        <div className="space-y-1.5"><Label htmlFor="cd-t">Time (your local time)</Label><Input id="cd-t" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div></div>
      {Number.isFinite(t) && (
        <>
          <div className="grid grid-cols-4 gap-2 text-center" aria-live="off">
            {[[D, "days"], [H, "hours"], [M, "minutes"], [S, "seconds"]].map(([v, l]) => (
              <div key={l} className="rounded-lg border border-border bg-surface-2 py-4"><div className="font-mono text-3xl font-semibold tabular-nums sm:text-5xl">{String(v).padStart(2, "0")}</div><div className="text-xs text-fg-muted">{l}</div></div>
            ))}
          </div>
          <p className="text-sm text-fg-muted">{past ? "That moment has passed — showing time since." : `${fmt(D)} days from now, on ${longDate(a!)}.`}</p>
        </>
      )}
    </Card>
  );
}

function Week() {
  const today = useToday();
  const [s, setS] = React.useState("");
  const [yr, setYr] = React.useState(""); const [wk, setWk] = React.useState("");
  if (!today) return null;
  const a = parseYMD(s || ymdStr(today));
  const w = a ? isoWeek(a) : null;
  const qy = num(yr) || w?.year || today.y, qw = num(wk);
  const ws = Number.isInteger(qw) && qw >= 1 && qw <= weeksInYear(qy) ? isoWeekStart(qy, qw) : null;
  return (
    <Card>
      <DateField label="Date" value={s || ymdStr(today)} onChange={setS} />
      {w && a && <BigResult label="ISO week number" value={`Week ${w.week}`} sub={`${w.year}-W${String(w.week).padStart(2, "0")} · ${weekday(a)} · ${w.year} has ${weeksInYear(w.year)} ISO weeks`} />}
      <div className="border-t border-border pt-4">
        <p className="mb-2 text-sm font-medium">Find the dates of a week</p>
        <div className="grid grid-cols-2 gap-3"><NumField label="Year" value={yr} placeholder={String(w?.year ?? today.y)} onChange={setYr} /><NumField label="Week" value={wk} placeholder="1–53" onChange={setWk} /></div>
        {ws && <p className="mt-2 text-sm">Week {qw} of {qy}: <b>{longDate(ws)}</b> to <b>{longDate(fromUTC(toUTC(ws) + 6 * DAY))}</b></p>}
      </div>
      <p className="text-xs text-fg-muted">ISO 8601 weeks start on Monday; week 1 is the week containing the year&apos;s first Thursday.</p>
    </Card>
  );
}

function Business() {
  const [s, setS] = React.useState("2026-12-01"); const [e, setE] = React.useState("2026-12-31");
  const [sat, setSat] = React.useState(true); const [incl, setIncl] = React.useState(true);
  const [hol, setHol] = React.useState("2026-12-25");
  const a = parseYMD(s), b = parseYMD(e);
  const holidays = new Set(hol.split(/[\s,]+/).filter((x) => parseYMD(x)));
  const tooLong = a && b && Math.abs(daysBetween(a, b)) > 366 * 200;
  const r = a && b && !tooLong ? businessDays(a, b, { includeEnd: incl, weekend: sat ? [0, 6] : [0], holidays }) : null;
  return (
    <Card>
      <div className="grid gap-3 sm:grid-cols-2"><DateField label="Start date" value={s} onChange={setS} /><DateField label="End date" value={e} onChange={setE} /></div>
      <div className="flex flex-wrap gap-4"><Checkbox label="Saturday is a weekend day" checked={sat} onChange={setSat} /><Checkbox label="Include end date" checked={incl} onChange={setIncl} /></div>
      <div className="space-y-1.5"><Label htmlFor="hol">Holidays to exclude (YYYY-MM-DD, one per line or comma-separated)</Label><Textarea id="hol" rows={3} value={hol} onChange={(e) => setHol(e.target.value)} className="font-mono text-sm" /></div>
      {tooLong && <p className="text-sm text-danger">Please use a range under 200 years.</p>}
      {r && <><BigResult label="Working days" value={fmt(r.work)} /><div className="grid gap-2 sm:grid-cols-2"><Stat label="Weekend days" value={fmt(r.weekend)} /><Stat label="Holidays on weekdays" value={fmt(r.holidays)} /></div></>}
    </Card>
  );
}

function Leap() {
  const [y, setY] = React.useState("2028"); const [from, setFrom] = React.useState("2000"); const [to, setTo] = React.useState("2100");
  const Y = num(y); const ok = Number.isInteger(Y);
  const list: number[] = [];
  const F = num(from), T = num(to);
  if (Number.isInteger(F) && Number.isInteger(T) && T - F <= 5000) for (let i = F; i <= T; i++) if (isLeap(i)) list.push(i);
  return (
    <Card>
      <NumField label="Year" value={y} onChange={setY} className="max-w-xs" />
      {ok && <BigResult label={String(Y)} value={isLeap(Y) ? "Is a leap year" : "Is not a leap year"} sub={isLeap(Y) ? "February has 29 days; the year has 366 days." : Y % 100 === 0 && Y % 400 !== 0 ? "Divisible by 100 but not by 400, so it is skipped." : "The year has 365 days."} />}
      <div className="border-t border-border pt-4"><div className="grid max-w-md grid-cols-2 gap-3"><NumField label="From" value={from} onChange={setFrom} /><NumField label="To" value={to} onChange={setTo} /></div>
        <p className="mt-3 text-sm">{list.length} leap years: <span className="font-mono text-fg-muted">{list.join(", ")}</span></p></div>
      <p className="text-xs text-fg-muted">Gregorian rule: divisible by 4, except centuries, unless divisible by 400.</p>
    </Card>
  );
}

export default function DateToolsEngine({ tool }: EngineProps) {
  const mode = cfg(tool, "mode", "age");
  switch (mode) {
    case "age": return <Age />;
    case "age-days": return <Age days />;
    case "difference": return <Difference />;
    case "add": return <AddSub sign={1} />;
    case "subtract": return <AddSub sign={-1} />;
    case "countdown": return <Countdown />;
    case "week": return <Week />;
    case "business": return <Business />;
    case "leap": return <Leap />;
    default: return <Difference />;
  }
}
