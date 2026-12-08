/** Human-readable byte sizes (base 1024, with SI-like labels used by most OSes). */
export function formatBytes(bytes: number, digits = 1): string {
  if (!Number.isFinite(bytes)) return "—";
  const sign = bytes < 0 ? "-" : "";
  let b = Math.abs(bytes);
  if (b < 1024) return `${sign}${b} B`;
  const units = ["KB", "MB", "GB", "TB", "PB"];
  let i = -1;
  do {
    b /= 1024;
    i++;
  } while (b >= 1024 && i < units.length - 1);
  return `${sign}${b.toFixed(b >= 100 ? 0 : digits)} ${units[i]}`;
}

/** Percentage change from a to b, e.g. -42.1 for a 42.1% reduction. */
export function percentChange(from: number, to: number): number {
  if (from === 0) return 0;
  return ((to - from) / from) * 100;
}

const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/**
 * Make an untrusted file name safe to use for a download: strips paths,
 * control characters and characters that are invalid on common file systems.
 */
export function sanitizeFilename(name: string, fallback = "file"): string {
  let n = String(name ?? "")
    .normalize("NFC")
    .replace(/[\\/]+/g, "_")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .replace(/^[.\s]+/, "")
    .replace(/[.\s]+$/, "")
    .trim();
  if (RESERVED.test(n)) n = `_${n}`;
  if (n.length > 180) {
    const dot = n.lastIndexOf(".");
    const ext = dot > 0 && n.length - dot <= 10 ? n.slice(dot) : "";
    n = n.slice(0, 180 - ext.length) + ext;
  }
  return n || fallback;
}

export function baseName(name: string): string {
  const clean = name.split(/[\\/]/).pop() ?? name;
  const dot = clean.lastIndexOf(".");
  return dot > 0 ? clean.slice(0, dot) : clean;
}

export function extensionOf(name: string): string {
  const clean = name.split(/[\\/]/).pop() ?? name;
  const dot = clean.lastIndexOf(".");
  return dot > 0 ? clean.slice(dot + 1).toLowerCase() : "";
}

/** "photo.jpeg" + "png" → "photo.png"; optional suffix → "photo-compressed.png" */
export function withExtension(name: string, ext: string, suffix = ""): string {
  return sanitizeFilename(`${baseName(name)}${suffix}.${ext.replace(/^\./, "")}`);
}

/** Ensures names are unique inside one ZIP or batch: a.txt, a (2).txt … */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const key = n.toLowerCase();
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return n;
    const dot = n.lastIndexOf(".");
    return dot > 0 ? `${n.slice(0, dot)} (${count + 1})${n.slice(dot)}` : `${n} (${count + 1})`;
  });
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const ss = sec.toFixed(sec < 10 && h === 0 && m === 0 ? 2 : 0).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss.padStart(2, "0")}` : `${m}:${ss.padStart(2, "0")}`;
}
