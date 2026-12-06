// Pure logic for the tools page (fraction calculator, loan amortization) and
// the worksheet generator. Kept out of the UI so it is unit-tested
// (tests/timed.test.ts). Ports of saab/fc1.cgi (+ mylib.cgi), saab/amortization.cgi
// and saab/worksheet.cgi without their defects (no eval, no temp files,
// bounded inputs, 0% loans, negative mixed numbers parsed correctly).
import { gcd, lcm, mulberry32, ri } from "./rng";

// ---------- fractions ----------
export interface Frac { n: number; d: number } // d > 0 after normalisation

export const norm = (n: number, d: number): Frac => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g + 0, d: d / g }; // "+ 0" turns -0 into 0
};

// TeX for a (possibly improper) fraction n/d as given (not reduced).
export const texFrac = (n: number, d: number) =>
  d === 1 ? `${n}` : `${n < 0 ? "-" : ""}\\frac{${Math.abs(n)}}{${d}}`;

// TeX of a value in lowest terms as a mixed number: -7/4 -> -1\frac{3}{4}.
export function texMixed(f: Frac): string {
  const { n, d } = norm(f.n, f.d);
  if (d === 1) return `${n}`;
  const w = Math.trunc(Math.abs(n) / d), r = Math.abs(n) % d, s = n < 0 ? "-" : "";
  return w ? `${s}${w}\\frac{${r}}{${d}}` : `${s}\\frac{${r}}{${d}}`;
}
// Plain text of the same: "-1 3/4", "3/4", "2".
export function textMixed(f: Frac): string {
  const { n, d } = norm(f.n, f.d);
  if (d === 1) return `${n}`;
  const w = Math.trunc(Math.abs(n) / d), r = Math.abs(n) % d, s = n < 0 ? "-" : "";
  return w ? `${s}${w} ${r}/${d}` : `${s}${r}/${d}`;
}
// "1 3/4 = 7/4" style label showing both forms when they differ.
export function texBoth(f: Frac): string {
  const r = norm(f.n, f.d), imp = texFrac(r.n, r.d), mix = texMixed(r);
  return imp === mix ? imp : `${imp} = ${mix}`;
}

// A mixed number as typed: "3", "-3", "3/4", "-3/4", "1 1/2", "-1 1/2".
// The sign applies to the whole number ("-1 1/2" is -3/2, not -1/2).
export interface Mixed { neg: boolean; w: number; n: number; d: number } // value = ±(w + n/d)
export const MAX_PART = 999;
export function parseMixed(s: string): Mixed | string {
  const t = s.trim().replace(/−/g, "-").replace(/\s+/g, " ");
  const m = t.match(/^([+-]?)\s*(?:(\d+)(?: (\d+)\s*\/\s*(\d+))?|(\d+)\s*\/\s*(\d+))$/);
  if (!m) return `"${s.trim() || "(empty)"}" is not a number. Use forms like 3, 3/4, 1 1/2 or -1 1/2.`;
  const neg = m[1] === "-";
  const [w, n, d] = m[5] !== undefined ? [0, +m[5], +m[6]] : m[3] !== undefined ? [+m[2], +m[3], +m[4]] : [+m[2], 0, 1];
  if (d === 0) return "A denominator cannot be zero.";
  if (w > MAX_PART || n > MAX_PART || d > MAX_PART) return `Please keep each whole number, numerator and denominator at most ${MAX_PART}.`;
  return { neg, w, n, d };
}
export const mixedValue = (x: Mixed): Frac => ({ n: (x.neg ? -1 : 1) * (x.w * x.d + x.n), d: x.d });
const texInput = (x: Mixed) => {
  const s = x.neg ? "-" : "";
  if (x.n === 0) return `${s}${x.w}`;
  if (x.d === 1) return `${s}${x.w + x.n}`;
  return `${s}${x.w || ""}\\frac{${x.n}}{${x.d}}`;
};
const paren = (t: string) => (t.startsWith("-") ? `\\left(${t}\\right)` : t);

export type FracOp = "+" | "-" | "×" | "÷";
const opTex: Record<FracOp, string> = { "+": "+", "-": "-", "×": "\\times", "÷": "\\div" };
export interface FracResult { ok: true; result: Frac; text: string; tex: string; steps: string[] } // tex: "expr = answer"
export interface FracError { ok: false; error: string }

// Step-by-step solution in the style of fc1.cgi/mylib.cgi. Steps are text
// with $...$ TeX for MathText.
export function fractionSteps(a: string, op: FracOp, b: string): FracResult | FracError {
  const x = parseMixed(a), y = parseMixed(b);
  if (typeof x === "string") return { ok: false, error: `First number: ${x}` };
  if (typeof y === "string") return { ok: false, error: `Second number: ${y}` };
  const fx = mixedValue(x), fy = mixedValue(y);
  if (op === "÷" && fy.n === 0) return { ok: false, error: "You cannot divide by zero." };
  const steps: string[] = [`Consider the entered expression $${texInput(x)} ${opTex[op]} ${paren(texInput(y))}$.`];
  const hasWhole = (m: Mixed) => m.w !== 0 && m.n !== 0 && m.d !== 1;
  // 1. improper fractions, 2. reduce each
  let p = fx, q = fy;
  if (hasWhole(x) || hasWhole(y))
    steps.push(`Write each mixed number as an improper fraction: $${texFrac(p.n, p.d)} ${opTex[op]} ${paren(texFrac(q.n, q.d))}$.`);
  const rp = norm(p.n, p.d), rq = norm(q.n, q.d);
  if (rp.d !== p.d || rq.d !== q.d) {
    p = rp; q = rq;
    steps.push(`This can be simplified to obtain $${texFrac(p.n, p.d)} ${opTex[op]} ${paren(texFrac(q.n, q.d))}$.`);
  }
  let res: Frac;
  if (op === "+" || op === "-") {
    const L = lcm(p.d, q.d), a1 = p.n * (L / p.d), b1 = q.n * (L / q.d), top = op === "+" ? a1 + b1 : a1 - b1;
    const how = p.d === q.d ? `Notice that $${L}$ is a common denominator, so ${op === "+" ? "add" : "subtract"} the numerators`
      : `Take $${L}$, the LCM of $${p.d}$ and $${q.d}$, as a common denominator`;
    steps.push(`${how}: $${texFrac(a1, L)} ${op} ${paren(texFrac(b1, L))} = \\frac{${a1} ${op} ${b1 < 0 ? `(${b1})` : b1}}{${L}} = ${texFrac(top, L)}$.`);
    res = { n: top, d: L };
  } else {
    let [n1, d1, n2, d2] = [p.n, p.d, q.n, q.d];
    if (op === "÷") {
      [n2, d2] = q.n < 0 ? [-q.d, -q.n] : [q.d, q.n];
      steps.push(`Multiply the first fraction by the second reversed: $${texFrac(n1, d1)} \\times ${paren(texFrac(n2, d2))}$.`);
    }
    const g1 = gcd(n1, d2) || 1, g2 = gcd(n2, d1) || 1;
    if (g1 > 1 || g2 > 1) {
      [n1, d2, n2, d1] = [n1 / g1, d2 / g1, n2 / g2, d1 / g2];
      steps.push(`Cancel common factors across the numerators and denominators: $${texFrac(n1, d1)} \\times ${paren(texFrac(n2, d2))}$.`);
    }
    steps.push(`Multiply the numerators and the denominators: $\\frac{${n1} \\times ${n2 < 0 ? `(${n2})` : n2}}{${d1} \\times ${d2}} = ${texFrac(n1 * n2, d1 * d2)}$.`);
    res = { n: n1 * n2, d: d1 * d2 };
  }
  const r = norm(res.n, res.d);
  if (r.d !== res.d && res.n !== 0) steps.push(`Reduce to lowest terms (divide by $${gcd(res.n, res.d)}$): $${texFrac(r.n, r.d)}$.`);
  if (r.d !== 1 && Math.abs(r.n) > r.d) steps.push(`As a mixed number: $${texFrac(r.n, r.d)} = ${texMixed(r)}$.`);
  const tex = `${texInput(x)} ${opTex[op]} ${paren(texInput(y))} = ${texMixed(r)}`;
  steps.push(`Answer: $${tex}$`);
  return { ok: true, result: r, text: textMixed(r), tex, steps };
}

// ---------- loan amortization (amortization.cgi) ----------
export interface AmortRow { month: number; payment: number; interest: number; principal: number; balance: number } // dollars, 2 dp
export interface AmortYear { year: number; payments: number; interest: number; principal: number; balance: number }
export interface Amort { payment: number; rows: AmortRow[]; years: AmortYear[]; totalInterest: number; totalPaid: number }
export const AMORT_MAX_AMOUNT = 100_000_000, AMORT_MAX_RATE = 50, AMORT_MAX_YEARS = 50;
export function amortValidate(amount: number, ratePct: number, years: number): string | null {
  if (!Number.isFinite(amount) || amount <= 0 || amount > AMORT_MAX_AMOUNT) return `Enter a loan amount between $0.01 and $${AMORT_MAX_AMOUNT.toLocaleString("en-US")}.`;
  if (!Number.isFinite(ratePct) || ratePct < 0 || ratePct > AMORT_MAX_RATE) return `Enter a yearly interest rate between 0 and ${AMORT_MAX_RATE} percent.`;
  if (!Number.isInteger(years) || years < 1 || years > AMORT_MAX_YEARS) return `Choose between 1 and ${AMORT_MAX_YEARS} years.`;
  return null;
}
// Monthly schedule at nominal annual rate compounded monthly. Works in
// whole cents; the payment is rounded to the cent as in the original
// (P = L / a_N) and the last payment absorbs the rounding so the balance
// ends at exactly zero.
export function amortize(amount: number, ratePct: number, years: number): Amort {
  const err = amortValidate(amount, ratePct, years);
  if (err) throw new Error(err);
  const N = years * 12, i = ratePct / 1200, L = Math.round(amount * 100);
  const aN = i === 0 ? N : (1 - Math.pow(1 + i, -N)) / i;
  const P = Math.round(L / aN);
  const rows: AmortRow[] = [];
  let bal = L, totI = 0, totP = 0;
  for (let k = 1; k <= N; k++) {
    const int = Math.round(bal * i);
    let prin = P - int;
    if (k === N || prin > bal) prin = bal;
    const pay = prin + int;
    bal -= prin; totI += int; totP += pay;
    rows.push({ month: k, payment: pay / 100, interest: int / 100, principal: prin / 100, balance: bal / 100 });
    if (bal === 0 && k < N) break; // only with tiny loans
  }
  const yrs: AmortYear[] = [];
  for (let y = 0; y * 12 < rows.length; y++) {
    const rs = rows.slice(y * 12, y * 12 + 12), sum = (f: (r: AmortRow) => number) => Math.round(rs.reduce((s, r) => s + f(r) * 100, 0)) / 100;
    yrs.push({ year: y + 1, payments: sum((r) => r.payment), interest: sum((r) => r.interest), principal: sum((r) => r.principal), balance: rs[rs.length - 1].balance });
  }
  return { payment: P / 100, rows, years: yrs, totalInterest: totI / 100, totalPaid: totP / 100 };
}
export const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- worksheet (worksheet.cgi) ----------
export type WsOp = "+" | "-" | "×" | "÷";
export const WS_OPS: { op: WsOp; name: string }[] = [
  { op: "+", name: "Addition" }, { op: "-", name: "Subtraction" }, { op: "×", name: "Multiplication" }, { op: "÷", name: "Division" }];
export interface WsProblem { a: number; b: number; op: WsOp; answer: number }
const digitsRange = (k: number): [number, number] => [k === 1 ? 1 : 10 ** (k - 1), 10 ** k - 1];
// d1/d2: digits in the first/second number (1-4). Subtraction and
// multiplication put the larger number first (never negative). Division:
// the first number is a multiple of the second with d1 digits when that is
// possible (otherwise a small multiple), so every quotient is a whole number.
export function makeWorksheet(seed: number, d1: number, d2: number, op: WsOp, count: number): WsProblem[] {
  const r = mulberry32(seed), out: WsProblem[] = [], seen = new Set<string>();
  const [lo1, hi1] = digitsRange(d1), [lo2, hi2] = digitsRange(d2);
  for (let tries = 0; out.length < count; tries++) {
    let a: number, b: number;
    if (op === "÷") {
      b = ri(r, Math.max(2, lo2), hi2);
      const qlo = Math.max(2, Math.ceil(lo1 / b)), qhi = Math.floor(hi1 / b);
      const q = qhi >= qlo ? ri(r, qlo, qhi) : ri(r, 2, 9);
      a = q * b;
    } else {
      const m = op === "×" ? 2 : 1; // no "× 1" busywork
      a = ri(r, Math.max(m, lo1), hi1); b = ri(r, Math.max(m, lo2), hi2);
      if ((op === "-" || op === "×") && b > a) [a, b] = [b, a];
    }
    const key = `${a}${op}${b}`;
    if (seen.has(key) && tries < count * 20) continue;
    seen.add(key);
    out.push({ a, b, op, answer: op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a / b });
  }
  return out;
}
