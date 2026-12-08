const MAP: [number, string][] = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error("Roman numerals cover whole numbers from 1 to 3999");
  let s = "";
  for (const [v, r] of MAP) while (n >= v) { s += r; n -= v; }
  return s;
}
export function fromRoman(s: string): number {
  const t = s.trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(t)) throw new Error("Use only the letters I, V, X, L, C, D and M");
  const val: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let n = 0;
  for (let i = 0; i < t.length; i++) {
    const a = val[t[i]], b = val[t[i + 1]] ?? 0;
    n += a < b ? -a : a;
  }
  if (n < 1 || n > 3999 || toRoman(n) !== t) throw new Error(`“${t}” is not a valid standard numeral${n >= 1 && n <= 3999 ? ` (did you mean ${toRoman(n)} = ${n}?)` : ""}`);
  return n;
}
