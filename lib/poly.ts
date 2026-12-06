// Tiny polynomial algebra for grading typed answers such as "(2x-3)(x+4)^2".
// Parses + - * ^ ( ), implicit multiplication ("2x", "(x+1)(x-1)", "3(x+2)"),
// single-letter variables, unicode minus/×/superscripts; expands to a
// canonical sparse polynomial so answers are compared by value, never by
// string (factor order, spacing and sign arrangement don't matter).

export type Poly = Map<string, number>; // monomial key ("" | "x^2" | "x*y^3") -> coefficient
type Node =
  | { t: "num"; v: number }
  | { t: "var"; v: string }
  | { t: "neg"; a: Node }
  | { t: "add"; a: Node; b: Node; sub: boolean }
  | { t: "mul"; a: Node; b: Node }
  | { t: "pow"; a: Node; k: number };

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
export function normalizeExpr(s: string): string {
  return s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => "^" + [...m].map((c) => SUP[c]).join(""))
    .replace(/[−–]/g, "-").replace(/[×·]/g, "*").replace(/\*\*/g, "^").replace(/[\[{]/g, "(").replace(/[\]}]/g, ")")
    .replace(/\s+/g, "");
}

export function parseExpr(input: string): Node | null {
  const s = normalizeExpr(input);
  let i = 0;
  const peek = () => s[i];
  const expr = (): Node => {
    let n = unary();
    while (peek() === "+" || peek() === "-") { const sub = s[i++] === "-"; n = { t: "add", a: n, b: unary(), sub }; }
    return n;
  };
  // unary binds looser than implicit products: "-2x" = -(2*x), "-(x+1)^2" = -((x+1)^2)
  const unary = (): Node => {
    if (peek() === "-") { i++; return { t: "neg", a: unary() }; }
    if (peek() === "+") { i++; return unary(); }
    return term();
  };
  const startsAtom = (c: string | undefined) => !!c && (/[0-9.(a-zA-Z]/.test(c));
  const term = (): Node => {
    let n = power();
    for (;;) {
      if (peek() === "*") { i++; n = { t: "mul", a: n, b: power() }; }
      else if (peek() === "/") throw new Error("division");
      else if (startsAtom(peek())) n = { t: "mul", a: n, b: power() };
      else return n;
    }
  };
  const power = (): Node => {
    const a = atom();
    if (peek() === "^") {
      i++; const m = s.slice(i).match(/^\(?(\d{1,2})\)?/);
      if (!m || +m[1] > 10) throw new Error("exponent");
      i += m[0].length; return { t: "pow", a, k: +m[1] };
    }
    return a;
  };
  const atom = (): Node => {
    const c = peek();
    if (c === "(") { i++; const n = expr(); if (s[i++] !== ")") throw new Error(")"); return n; }
    const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/);
    if (num) { i += num[0].length; return { t: "num", v: +num[0] }; }
    if (c && /[a-zA-Z]/.test(c)) { i++; return { t: "var", v: c.toLowerCase() }; }
    throw new Error("unexpected " + c);
  };
  try { const n = expr(); return i === s.length && s.length > 0 ? n : null; } catch { return null; }
}

const key = (m: Record<string, number>) => Object.keys(m).sort().filter((v) => m[v]).map((v) => m[v] === 1 ? v : `${v}^${m[v]}`).join("*");
const unkey = (k: string): Record<string, number> => {
  const m: Record<string, number> = {};
  if (k) for (const f of k.split("*")) { const [v, e] = f.split("^"); m[v] = e ? +e : 1; }
  return m;
};
function add(a: Poly, b: Poly, sign = 1): Poly {
  const out = new Map(a);
  for (const [k, c] of b) { const v = (out.get(k) ?? 0) + sign * c; if (Math.abs(v) < 1e-9) out.delete(k); else out.set(k, v); }
  return out;
}
const MAX_TERMS = 256;
function mul(a: Poly, b: Poly): Poly {
  let out: Poly = new Map();
  for (const [ka, ca] of a) for (const [kb, cb] of b) {
    const m = unkey(ka), n = unkey(kb);
    for (const v in n) m[v] = (m[v] ?? 0) + n[v];
    out = add(out, new Map([[key(m), ca * cb]]));
    if (out.size > MAX_TERMS) throw new Error("too large");
  }
  return out;
}
export function expand(n: Node): Poly {
  switch (n.t) {
    case "num": return n.v ? new Map([["", n.v]]) : new Map();
    case "var": return new Map([[n.v, 1]]);
    case "neg": return add(new Map(), expand(n.a), -1);
    case "add": return add(expand(n.a), expand(n.b), n.sub ? -1 : 1);
    case "mul": return mul(expand(n.a), expand(n.b));
    case "pow": { let r: Poly = new Map([["", 1]]); const b = expand(n.a); for (let j = 0; j < n.k; j++) r = mul(r, b); return r; }
  }
}
export const polyEqual = (a: Poly, b: Poly) => a.size === b.size && [...a].every(([k, c]) => Math.abs((b.get(k) ?? NaN) - c) < 1e-9);
export const degree = (p: Poly) => Math.max(0, ...[...p.keys()].map((k) => Object.values(unkey(k)).reduce((s, e) => s + e, 0)));

// Top-level factors of a product: "-(x+1)^2(2x-3)" -> [-1, (x+1)^2, (2x-3)]
function factors(n: Node): Node[] {
  if (n.t === "mul") return [...factors(n.a), ...factors(n.b)];
  if (n.t === "neg") return [{ t: "num", v: -1 }, ...factors(n.a)];
  return [n];
}

// True when `input` is written as a product of linear (degree ≤ 1) factors,
// optionally with powers and a constant, and expands to `target`.
export function isLinearFactorization(input: string, target: string): boolean {
  const a = parseExpr(input), b = parseExpr(target);
  if (!a || !b) return false;
  try {
    if (!polyEqual(expand(a), expand(b))) return false;
    return factors(a).every((f) => degree(expand(f.t === "pow" ? f.a : f)) <= 1);
  } catch { return false; }
}
// True when `input` expands to the same polynomial as `target` (any form).
export function sameExpression(input: string, target: string): boolean {
  const a = parseExpr(input), b = parseExpr(target);
  if (!a || !b) return false;
  try { return polyEqual(expand(a), expand(b)); } catch { return false; }
}
