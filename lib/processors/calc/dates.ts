/** Calendar-date helpers working on plain Y-M-D (UTC-based to avoid DST shifts). */
export interface YMD { y: number; m: number; d: number }
export const parseYMD = (s: string): YMD | null => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const r = { y: +m[1], m: +m[2], d: +m[3] };
  const t = new Date(Date.UTC(r.y, r.m - 1, r.d));
  return t.getUTCMonth() === r.m - 1 ? r : null;
};
export const toUTC = (a: YMD) => Date.UTC(a.y, a.m - 1, a.d);
export const fromUTC = (t: number): YMD => { const d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; };
export const ymdStr = (a: YMD) => `${String(a.y).padStart(4, "0")}-${String(a.m).padStart(2, "0")}-${String(a.d).padStart(2, "0")}`;
export const todayYMD = (): YMD => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; };
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const DAY = 86400000;
export const daysBetween = (a: YMD, b: YMD) => Math.round((toUTC(b) - toUTC(a)) / DAY);

/** Calendar difference a→b in years, months, days (a <= b). */
export function diffYMD(a: YMD, b: YMD): { years: number; months: number; days: number } {
  let years = b.y - a.y, months = b.m - a.m, days = b.d - a.d;
  if (days < 0) { months--; const pm = b.m - 1 || 12; const py = b.m - 1 ? b.y : b.y - 1; days += daysInMonth(py, pm); }
  if (months < 0) { years--; months += 12; }
  return { years, months, days };
}

/** Adds years/months (clamping day to month end) then days/weeks. */
export function addToDate(a: YMD, n: { years?: number; months?: number; weeks?: number; days?: number }): YMD {
  const totalM = a.y * 12 + (a.m - 1) + (n.years ?? 0) * 12 + (n.months ?? 0);
  const y = Math.floor(totalM / 12), m = (totalM % 12 + 12) % 12 + 1;
  const d = Math.min(a.d, daysInMonth(y, m));
  return fromUTC(toUTC({ y, m, d }) + ((n.weeks ?? 0) * 7 + (n.days ?? 0)) * DAY);
}

/** ISO-8601 week number and week-year. */
export function isoWeek(a: YMD): { week: number; year: number } {
  const t = new Date(toUTC(a));
  const day = (t.getUTCDay() + 6) % 7; // Mon=0
  t.setUTCDate(t.getUTCDate() - day + 3);
  const year = t.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((t.getTime() - jan4.getTime()) / DAY - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return { week, year };
}
export function isoWeekStart(year: number, week: number): YMD {
  const jan4 = Date.UTC(year, 0, 4);
  const day = (new Date(jan4).getUTCDay() + 6) % 7;
  return fromUTC(jan4 - day * DAY + (week - 1) * 7 * DAY);
}
export const weeksInYear = (y: number) => isoWeek({ y, m: 12, d: 28 }).week;

/** Counts weekdays between a (inclusive) and b (inclusive or exclusive). */
export function businessDays(a: YMD, b: YMD, opts: { includeEnd: boolean; weekend: number[]; holidays: Set<string> }) {
  let s = toUTC(a), e = toUTC(b);
  let sign = 1;
  if (e < s) { [s, e] = [e, s]; sign = -1; }
  if (!opts.includeEnd) e -= DAY;
  let work = 0, weekend = 0, hol = 0;
  for (let t = s; t <= e; t += DAY) {
    const dow = new Date(t).getUTCDay();
    if (opts.weekend.includes(dow)) weekend++;
    else if (opts.holidays.has(ymdStr(fromUTC(t)))) hol++;
    else work++;
  }
  return { work: work * sign, weekend, holidays: hol };
}
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekday = (a: YMD) => WEEKDAYS[new Date(toUTC(a)).getUTCDay()];
export const longDate = (a: YMD) => new Date(toUTC(a)).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
