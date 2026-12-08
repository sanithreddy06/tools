/** Cryptographically secure randomness helpers (Web Crypto CSPRNG). */

export function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  // getRandomValues is limited to 65536 bytes per call.
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
  return out;
}

/** Uniform integer in [0, max) using rejection sampling (no modulo bias). */
export function randomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) throw new Error("max must be a positive integer");
  if (max === 1) return 0;
  if (max > 2 ** 32) {
    // Combine two 32-bit draws for larger ranges (up to 2^53).
    // Rejection keeps it unbiased.
    for (;;) {
      const v = randomInt(Math.ceil(max / 2 ** 21)) * 2 ** 21 + randomInt(2 ** 21);
      if (v < max) return v;
    }
  }
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}

/** Uniform integer in [min, max] inclusive. */
export function randomBetween(min: number, max: number): number {
  return min + randomInt(max - min + 1);
}

/** Uniform float in [0, 1) with 53 bits of randomness. */
export function randomFloat(): number {
  const b = new Uint32Array(2);
  crypto.getRandomValues(b);
  return (b[0] * 2 ** 21 + (b[1] >>> 11)) / 2 ** 53;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[randomInt(arr.length)];
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function randomString(length: number, alphabet: string): string {
  const chars = Array.from(new Set(Array.from(alphabet)));
  if (!chars.length) throw new Error("Character set is empty.");
  let s = "";
  for (let i = 0; i < length; i++) s += chars[randomInt(chars.length)];
  return s;
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export function uuidV4(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = hex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** RFC 9562 UUIDv7: 48-bit Unix ms timestamp + random bits. */
export function uuidV7(now = Date.now()): string {
  const b = randomBytes(16);
  const ts = BigInt(now);
  for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = hex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function parseUuid(s: string): { valid: boolean; version?: number; variant?: string; timestamp?: Date } {
  const m = s.trim().toLowerCase().match(/^\{?([0-9a-f]{8})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{4})-?([0-9a-f]{12})\}?$/);
  if (!m) return { valid: false };
  const h = m.slice(1).join("");
  if (/^0+$/.test(h)) return { valid: true, version: 0, variant: "Nil UUID" };
  if (/^f+$/.test(h)) return { valid: true, version: 15, variant: "Max UUID" };
  const version = parseInt(h[12], 16);
  const v = parseInt(h[16], 16);
  const variant = v >> 3 === 0 ? "NCS (reserved)" : v >> 2 === 2 ? "RFC 9562" : v >> 1 === 6 ? "Microsoft (reserved)" : "Future (reserved)";
  let timestamp: Date | undefined;
  if (version === 7) timestamp = new Date(parseInt(h.slice(0, 12), 16));
  if (version === 1) {
    const t = BigInt("0x" + h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8));
    timestamp = new Date(Number((t - 122192928000000000n) / 10000n));
  }
  return { valid: true, version, variant, timestamp };
}
