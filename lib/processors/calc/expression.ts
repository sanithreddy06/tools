/**
 * Safe arithmetic expression evaluator (no eval / Function).
 * Supports + - * / % ^ (right-assoc), unary minus, factorial (!), parentheses,
 * implicit multiplication (2π, 3(4)), constants π e, and common functions.
 */
export type AngleMode = "deg" | "rad";

const FUNCS: Record<string, (x: number, mode: AngleMode) => number> = {
  sin: (x, m) => Math.sin(m === "deg" ? (x * Math.PI) / 180 : x),
  cos: (x, m) => Math.cos(m === "deg" ? (x * Math.PI) / 180 : x),
  tan: (x, m) => {
    if (m === "deg" && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-12) return NaN;
    return Math.tan(m === "deg" ? (x * Math.PI) / 180 : x);
  },
  asin: (x, m) => (m === "deg" ? (Math.asin(x) * 180) / Math.PI : Math.asin(x)),
  acos: (x, m) => (m === "deg" ? (Math.acos(x) * 180) / Math.PI : Math.acos(x)),
  atan: (x, m) => (m === "deg" ? (Math.atan(x) * 180) / Math.PI : Math.atan(x)),
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
  ln: Math.log, log: Math.log10, log2: Math.log2,
  floor: Math.floor, ceil: Math.ceil, round: Math.round,
};
const CONSTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E, tau: 2 * Math.PI };

type Tok = { t: "num"; v: number } | { t: "op"; v: string } | { t: "fn"; v: string } | { t: "(" } | { t: ")" };

function tokenize(src: string): Tok[] {
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/√/g, "sqrt").replace(/,/g, "");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
    if (num) { out.push({ t: "num", v: parseFloat(num[0]) }); i += num[0].length; continue; }
    const id = s.slice(i).match(/^[a-zπ][a-z0-9]*/i);
    if (id) {
      const w = id[0].toLowerCase();
      if (w in CONSTS) out.push({ t: "num", v: CONSTS[w] });
      else if (w in FUNCS) out.push({ t: "fn", v: w });
      else throw new Error(`Unknown name “${id[0]}”`);
      i += id[0].length;
      continue;
    }
    if ("+-*/%^!".includes(c)) { out.push({ t: "op", v: c }); i++; continue; }
    if (c === "(") { out.push({ t: "(" }); i++; continue; }
    if (c === ")") { out.push({ t: ")" }); i++; continue; }
    throw new Error(`Unexpected “${c}”`);
  }
  // Insert implicit multiplication: 2π, 2(3), )(, )2, 2sin(…)
  const res: Tok[] = [];
  for (const tk of out) {
    const prev = res[res.length - 1];
    const prevEnds = prev && (prev.t === "num" || prev.t === ")" || (prev.t === "op" && prev.v === "!"));
    if (prevEnds && (tk.t === "num" || tk.t === "(" || tk.t === "fn")) res.push({ t: "op", v: "*" });
    res.push(tk);
  }
  return res;
}

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

/** Recursive-descent parser. */
export function evaluate(src: string, mode: AngleMode = "deg"): number {
  const toks = tokenize(src);
  if (!toks.length) throw new Error("Empty expression");
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => peek()?.t === "op" && (peek() as { v: string }).v === v;

  function expr(): number {
    let v = term();
    while (isOp("+") || isOp("-")) {
      const op = (toks[p++] as { v: string }).v;
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    while (isOp("*") || isOp("/") || isOp("%")) {
      const op = (toks[p++] as { v: string }).v;
      const r = unary();
      if (op === "*") v *= r;
      else if (op === "/") {
        if (r === 0) throw new Error("Division by zero");
        v /= r;
      } else v = v % r;
    }
    return v;
  }
  function unary(): number {
    if (isOp("-")) { p++; return -unary(); }
    if (isOp("+")) { p++; return unary(); }
    return power();
  }
  function power(): number {
    const base = postfix();
    if (isOp("^")) { p++; return base ** unary(); }
    return base;
  }
  function postfix(): number {
    let v = primary();
    while (isOp("!")) { p++; v = factorial(v); }
    return v;
  }
  function primary(): number {
    const t = toks[p++];
    if (!t) throw new Error("Unexpected end of expression");
    if (t.t === "num") return t.v;
    if (t.t === "fn") {
      if (peek()?.t !== "(") {
        // allow "sin 30"
        return FUNCS[t.v](postfix(), mode);
      }
      p++;
      const v = expr();
      if (toks[p++]?.t !== ")") throw new Error("Missing )");
      return FUNCS[t.v](v, mode);
    }
    if (t.t === "(") {
      const v = expr();
      if (toks[p]?.t === ")") p++;
      else if (p < toks.length) throw new Error("Missing )");
      return v;
    }
    throw new Error("Unexpected operator");
  }
  const v = expr();
  if (p < toks.length) throw new Error("Unexpected input after expression");
  return v;
}

/** Formats a result without floating-point noise (0.1+0.2 → 0.3). */
export function formatResult(v: number, locale = "en-IN"): string {
  if (Number.isNaN(v)) return "Not a number";
  if (!Number.isFinite(v)) return v > 0 ? "∞" : "−∞";
  const r = parseFloat(v.toPrecision(14));
  if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0)) return r.toExponential(8).replace(/\.?0+e/, "e");
  return r.toLocaleString(locale, { maximumFractionDigits: 12 });
}
