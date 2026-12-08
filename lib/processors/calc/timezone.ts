/**
 * Time-zone helpers built only on Intl (no hard-coded offsets), so daylight
 * saving and rule changes come from the browser's own tz database.
 */

export function listTimeZones(): string[] {
  const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  const list = fn ? fn("timeZone") : [];
  const base = list.length ? list : ["UTC", "Asia/Kolkata", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Tokyo", "Australia/Sydney"];
  return base.includes("UTC") ? base : ["UTC", ...base];
}

export function localZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Offset of `zone` from UTC at instant `date`, in minutes (e.g. +330 for IST). */
export function zoneOffsetMinutes(date: Date, zone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** Converts a wall-clock time in `zone` to a real instant. */
export function zonedToInstant(y: number, mo: number, d: number, h: number, mi: number, zone: string): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let off = zoneOffsetMinutes(new Date(guess), zone);
  let t = guess - off * 60000;
  const off2 = zoneOffsetMinutes(new Date(t), zone);
  if (off2 !== off) {
    off = off2;
    t = guess - off * 60000;
  }
  return new Date(t);
}

export function formatOffset(min: number): string {
  const s = min >= 0 ? "+" : "-";
  const a = Math.abs(min);
  return `UTC${s}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

export function formatInZone(date: Date, zone: string, opts: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: zone, dateStyle: "medium", timeStyle: "medium", ...opts }).format(date);
}

export function zoneAbbrev(date: Date, zone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "short" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ?? "";
}

export function cityName(zone: string): string {
  return zone.split("/").pop()!.replace(/_/g, " ");
}
