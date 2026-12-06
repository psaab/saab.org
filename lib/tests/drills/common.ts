// Shared helpers for the MathDrills ports (saab/mathdrills/*.cgi).
import { mulberry32, shuffle, gcd, term, type Rng } from "../../rng";
import type { Problem } from "../../problem";

export type Template = (r: Rng, opts: number[]) => Problem;

// The originals serve their templates in a fixed rotation (1, 2, …, N, 1, …)
// with random parameters. We keep "every template comes round in turn" but
// start from a seeded shuffled order so a short test isn't always #1-#5.
export const rotating = (templates: Template[]) =>
  (seed: number, n: number, opts: number[]): Problem[] => {
    const r = mulberry32(seed), order = shuffle(r, templates.map((_, i) => i)), out: Problem[] = [];
    for (let i = 0; i < n; i++) out.push(templates[order[i % order.length]](r, opts));
    return out;
  };

// "Hints" option shared by sdv/percent ("Without Hints" button in the original).
export const HINT_OPTION = { label: "Hints", choices: ["With hints", "Without hints"], default: 0 };
export const withHint = (p: Problem, opts: number[], idx: number): Problem =>
  opts[idx] === 1 ? { ...p, hint: undefined } : p;

export const VARS = ["x", "y", "z", "u", "v", "s", "t", "w"] as const;
export const nz = (r: Rng, lo: number, hi: number) => { // ±[lo..hi], random sign
  const v = lo + Math.floor(r() * (hi - lo + 1));
  return r() < 0.5 ? -v : v;
};

// ---------- money / numbers ----------
export const round = (x: number, dp: number) => { const m = 10 ** dp; return Math.round((x + Math.sign(x) * 1e-9) * m) / m; };
const commas = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
// Currency for prompts: must be written \$ so MathText doesn't take it as math.
export const money = (x: number, cents = !Number.isInteger(x)) => {
  const s = cents ? x.toFixed(2) : `${Math.round(x)}`;
  const [i, f] = s.split(".");
  return `\\$${commas(i)}${f ? "." + f : ""}`;
};
export const fmtNum = (x: number, dp = 2) => `${round(x, dp)}`;

// ---------- exact rationals ----------
export type Q = [number, number]; // reduced, denominator > 0
export const Qr = (n: number, d: number): Q => {
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return [n / g + 0, d / g];
};
export const qEq = (a: Q, b: Q) => a[0] * b[1] === b[0] * a[1];
// "3", "-3/4", "1 1/2", "-1 1/2", "2.5", "x = 3/4". null if not a number.
export function parseRational(input: string): Q | null {
  const s = input.trim().replace(/−/g, "-").replace(/^[a-z]\s*=\s*/i, "").replace(/,/g, "").trim();
  let m = s.match(/^([+-]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) { const d = +m[4]; if (!d) return null; const v = Qr(+m[2] * d + +m[3], d); return m[1] === "-" ? [-v[0], v[1]] : v; }
  m = s.match(/^([+-]?)(\d+)\s*\/\s*([+-]?)(\d+)$/);
  if (m) { const d = +m[4]; if (!d) return null; const neg = (m[1] === "-") !== (m[3] === "-"); return Qr(neg ? -+m[2] : +m[2], d); }
  m = s.match(/^([+-]?)(\d*)\.?(\d*)$/);
  if (m && (m[2] || m[3]) && s.length < 16) {
    const d = 10 ** m[3].length, v = Qr(+(m[2] || "0") * d + +(m[3] || "0"), d);
    return m[1] === "-" ? [-v[0], v[1]] : v;
  }
  return null;
}
// Exact value check (the originals graded with eval to 1e-6, so a fraction
// like 24/7 had to be typed exactly; a rounded decimal was wrong).
export const exactCheck = (target: Q) => (input: string) => { const v = parseRational(input); return !!v && qEq(v, target); };
// Plain text forms.
export const qStr = (q: Q) => (q[1] === 1 ? `${q[0]}` : `${q[0]}/${q[1]}`);
export const qMixed = (q: Q) => {
  const [n, d] = q;
  if (d === 1) return `${n}`;
  const w = Math.trunc(n / d), rem = Math.abs(n % d);
  return w !== 0 ? `${w} ${rem}/${d}` : `${n}/${d}`;
};
export const qTex = (q: Q) => (q[1] === 1 ? `${q[0]}` : `${q[0] < 0 ? "-" : ""}\\frac{${Math.abs(q[0])}}{${q[1]}}`);
// "24/7 (= 3 3/7)" style answer label.
export const qLabel = (q: Q) => (q[1] === 1 || Math.abs(q[0]) < q[1] ? qStr(q) : `${qStr(q)} = ${qMixed(q)}`);

// ---------- display of sums / polynomials ----------
// parts: [coefficient, symbol]; zero coefficients are skipped, ±1 elided
// before a symbol. Never prints "+ -3", "1x" or "0x".
export function sumTex(parts: [number, string][]): string {
  const live = parts.filter(([c]) => c !== 0);
  if (!live.length) return "0";
  return live.map(([c, v], i) => term(c, v, i === 0)).join(" ");
}
export const powSym = (v: string, k: number) => (k === 0 ? "" : k === 1 ? v : `${v}^{${k}}`);
// coefficients highest degree first
export const polyTex = (coefs: number[], v: string) =>
  sumTex(coefs.map((c, i) => [c, powSym(v, coefs.length - 1 - i)] as [number, string]));
// Plain-text linear factor "(2x - 3)", "(x + 4)", "(-x + 2)".
export const linFactor = (a: number, b: number, v: string) =>
  `(${a === 1 ? "" : a === -1 ? "-" : a}${v} ${b < 0 ? "-" : "+"} ${Math.abs(b)})`;

// ---------- primes ----------
export const isPrime = (n: number) => { if (n < 2) return false; for (let p = 2; p * p <= n; p++) if (n % p === 0) return false; return true; };
export function primeFactors(n: number): Map<number, number> {
  const m = new Map<number, number>();
  for (let p = 2; p * p <= n; p++) while (n % p === 0) { m.set(p, (m.get(p) ?? 0) + 1); n /= p; }
  if (n > 1) m.set(n, (m.get(n) ?? 0) + 1);
  return m;
}
export const pfText = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]).map(([p, e]) => (e > 1 ? `${p}^${e}` : `${p}`)).join(" ");
export const pfTex = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]).map(([p, e]) => (e > 1 ? `${p}^{${e}}` : `${p}`)).join(" \\cdot ");
// Accepts "2^2 3 5^2", "3 2^2 5^2", "2*2*3*5*5", "2^2 × 3 × 5^2", "2²·3·5²".
export function primeFactorCheck(n: number) {
  const want = primeFactors(n);
  return (input: string) => {
    const s = input.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => "^" + [...m].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""))
      .replace(/\s*\^\s*/g, "^").replace(/(\d)\s*x\s*(?=\d)/gi, "$1 ").replace(/[×*·,]/g, " ").trim();
    if (!s) return false;
    const got = new Map<number, number>();
    for (const tok of s.split(/\s+/)) {
      const m = tok.match(/^(\d{1,7})(?:\^(\d{1,2}))?$/);
      if (!m || !isPrime(+m[1])) return false;
      const e = m[2] === undefined ? 1 : +m[2];
      if (e < 1) return false;
      got.set(+m[1], (got.get(+m[1]) ?? 0) + e);
    }
    return got.size === want.size && [...want].every(([p, e]) => got.get(p) === e);
  };
}
