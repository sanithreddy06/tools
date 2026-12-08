export interface Frac { n: bigint; d: bigint }
const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
export function norm(n: bigint, d: bigint): Frac {
  if (d === 0n) throw new Error("Denominator cannot be zero");
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
/** Parses "3/4", "1 1/2", "-2", "0.75" */
export function parseFrac(s: string): Frac {
  const t = s.trim();
  let m = t.match(/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) { const sign = m[1] ? -1n : 1n; const d = BigInt(m[4]); return norm(sign * (BigInt(m[2]) * d + BigInt(m[3])), d); }
  m = t.match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
  if (m) return norm(BigInt(m[1]), BigInt(m[2]));
  m = t.match(/^(-?)(\d*)\.(\d+)$/);
  if (m) { const d = 10n ** BigInt(m[3].length); return norm((m[1] ? -1n : 1n) * (BigInt(m[2] || "0") * d + BigInt(m[3])), d); }
  if (/^-?\d+$/.test(t)) return { n: BigInt(t), d: 1n };
  throw new Error(`Can't read “${s}” — use forms like 3/4, 1 1/2 or 0.75`);
}
export function op(a: Frac, b: Frac, o: string): Frac {
  switch (o) {
    case "+": return norm(a.n * b.d + b.n * a.d, a.d * b.d);
    case "-": return norm(a.n * b.d - b.n * a.d, a.d * b.d);
    case "×": return norm(a.n * b.n, a.d * b.d);
    case "÷": if (b.n === 0n) throw new Error("Cannot divide by zero"); return norm(a.n * b.d, a.d * b.n);
  }
  throw new Error("Unknown operator");
}
export const fracStr = (f: Frac) => (f.d === 1n ? `${f.n}` : `${f.n}/${f.d}`);
export function mixed(f: Frac): string {
  if (f.d === 1n) return `${f.n}`;
  const neg = f.n < 0n; const a = neg ? -f.n : f.n;
  const w = a / f.d, r = a % f.d;
  return w === 0n ? fracStr(f) : `${neg ? "-" : ""}${w} ${r}/${f.d}`;
}
export const toDecimal = (f: Frac) => Number(f.n) / Number(f.d);
