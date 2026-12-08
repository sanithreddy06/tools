/** Pure finance helpers (no rounding until display). */
export function emi(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (months <= 0) return NaN;
  if (r === 0) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

export interface AmortRow { month: number; payment: number; interest: number; principal: number; balance: number }
export function amortise(principal: number, annualRatePct: number, months: number, extraMonthly = 0): AmortRow[] {
  const r = annualRatePct / 12 / 100;
  const pay = emi(principal, annualRatePct, months);
  const rows: AmortRow[] = [];
  let bal = principal;
  for (let m = 1; m <= months * 2 && bal > 0.005; m++) {
    const interest = bal * r;
    let p = pay + extraMonthly - interest;
    if (p > bal) p = bal;
    bal -= p;
    rows.push({ month: m, payment: p + interest, interest, principal: p, balance: Math.max(0, bal) });
    if (m > 1200) break;
  }
  return rows;
}

export function compound(principal: number, ratePct: number, years: number, perYear: number, contribution = 0, contributionsPerYear = 12) {
  // Simulate per compounding period; contributions added at the end of each contribution period.
  const steps = Math.round(years * 12);
  let bal = principal, invested = principal;
  const monthlyRate = perYear === 365 ? (1 + ratePct / 100 / 365) ** (365 / 12) - 1 : (1 + ratePct / 100 / perYear) ** (perYear / 12) - 1;
  const yearly: { year: number; balance: number; invested: number }[] = [];
  const contribEvery = 12 / contributionsPerYear;
  for (let m = 1; m <= steps; m++) {
    bal *= 1 + monthlyRate;
    if (contribution && m % contribEvery === 0) { bal += contribution; invested += contribution; }
    if (m % 12 === 0 || m === steps) yearly.push({ year: Math.ceil(m / 12), balance: bal, invested });
  }
  return { balance: bal, invested, interest: bal - invested, yearly };
}

export interface Slab { upto: number | null; rate: number }
export function slabCost(units: number, slabs: Slab[]): { lines: { from: number; to: number; units: number; rate: number; cost: number }[]; total: number } {
  let left = units, prev = 0, total = 0;
  const lines = [];
  for (const s of slabs) {
    if (left <= 0) break;
    const cap = s.upto == null ? Infinity : s.upto - prev;
    const u = Math.min(left, cap);
    lines.push({ from: prev, to: prev + u, units: u, rate: s.rate, cost: u * s.rate });
    total += u * s.rate; left -= u;
    if (s.upto != null) prev = s.upto;
  }
  return { lines, total };
}
