// Attacks: Fraction Attack (mathdrills/fraction_a.cgi + fraction_aMathjax.html),
// ArithmAttack (mathdrills/attack.html, 2 minutes) and the original
// ArithmAttack (mathdrills/orig_aatack.html, 60 seconds).
import type { Problem } from "../problem";
import { mulberry32, ri, gcd, type Rng } from "../rng";
import { fractionSteps, norm, texFrac, texBoth, textMixed, type Frac, type FracOp } from "../tools";
import type { TestDef } from "./types";

const OPS = ["Add", "Subtract", "Multiply", "Divide", "Random operator"];
type Op = "+" | "-" | "×" | "÷";
const opOf = (r: Rng, k: number): Op => (["+", "-", "×", "÷"] as const)[k === 4 ? ri(r, 0, 3) : k];
const opTex: Record<Op, string> = { "+": "+", "-": "-", "×": "\\times", "÷": "\\div" };

// No consecutive repeats of the same prompt when another one is possible.
function run(seed: number, n: number, one: (r: Rng) => Problem): Problem[] {
  const r = mulberry32(seed), out: Problem[] = [];
  while (out.length < n) {
    let p = one(r);
    for (let k = 0; k < 10 && out.length && p.prompt === out[out.length - 1].prompt; k++) p = one(r);
    out.push(p);
  }
  return out;
}

// ---- Fraction Attack ----
// Lowest-terms grader: "7/4", "1 3/4" and (for whole results) "2" are right;
// "14/8", "1 6/8", "8/4" and "0/5" are not. Equal value is compared exactly.
export function lowestTermsCheck(ans: Frac) {
  const a = norm(ans.n, ans.d);
  return (input: string): boolean => {
    const s = input.trim().replace(/\u2212/g, "-").replace(/\s+/g, " ");
    let m: RegExpMatchArray | null;
    let f: Frac;
    if ((m = s.match(/^(-?)(\d+)$/))) f = { n: (m[1] ? -1 : 1) * +m[2], d: 1 };
    else if ((m = s.match(/^(-?)(\d+) ?\/ ?(\d+)$/))) {
      const n = +m[2], d = +m[3];
      if (d < 2 || gcd(n, d) !== 1) return false;
      f = { n: (m[1] ? -1 : 1) * n, d };
    } else if ((m = s.match(/^(-?)(\d+) (\d+) ?\/ ?(\d+)$/))) {
      const w = +m[2], n = +m[3], d = +m[4];
      if (w === 0 || n === 0 || n >= d || gcd(n, d) !== 1) return false;
      f = { n: (m[1] ? -1 : 1) * (w * d + n), d };
    } else return false;
    return f.n * a.d === a.n * f.d;
  };
}

// Numerators and denominators 1..H, the larger fraction first so a
// subtraction is never negative (fraction_a.cgi). As in the MathJax
// version, neither fraction is a whole number (so H >= 2 always works).
const FA_MAX = [5, 10, 15, 20, 30, 40, 50, 100];
function fractionAttack(r: Rng, opts: number[]): Problem {
  const H = FA_MAX[opts[1] ?? 1] ?? 10, op = opOf(r, opts[0] ?? 0);
  let n1: number, d1: number, n2: number, d2: number;
  do { n1 = ri(r, 1, H); d1 = ri(r, 1, H); n2 = ri(r, 1, H); d2 = ri(r, 1, H); } while (n1 % d1 === 0 || n2 % d2 === 0);
  if (n1 * d2 < n2 * d1) [n1, d1, n2, d2] = [n2, d2, n1, d1];
  const res = fractionSteps(`${n1}/${d1}`, op as FracOp, `${n2}/${d2}`);
  if (!res.ok) throw new Error(res.error); // cannot happen: n2 >= 1, parts <= 100
  const ans = res.result, plain = textMixed(ans), imp = ans.d === 1 ? `${ans.n}` : `${ans.n}/${ans.d}`;
  return {
    prompt: `$${texFrac(n1, d1)} ${opTex[op]} ${texFrac(n2, d2)} = \\;?$\n\nGive the answer in lowest terms (a whole number, a fraction like 7/4, or a mixed number like 1 3/4).`,
    solution: res.steps.join("\n"),
    answer: ans.n / ans.d,
    accept: [...new Set([plain, imp])],
    check: lowestTermsCheck(ans),
    answerLabel: `$${texBoth(ans)}$`,
    placeholder: "e.g. 7/4 or 1 3/4",
  };
}

// ---- ArithmAttack ----
// Subtraction never negative; division is shown as (A·B) ÷ B with whole
// quotient A, and never divides by zero.
function arith(r: Rng, opIdx: number, lo: number, hi: number): Problem {
  const op = opOf(r, opIdx);
  let a = ri(r, lo, hi), b = ri(r, lo, hi);
  let q: string, ans: number;
  if (op === "+") { ans = a + b; q = `${a} + ${b}`; }
  else if (op === "-") { if (b > a) [a, b] = [b, a]; ans = a - b; q = `${a} - ${b}`; }
  else if (op === "×") { ans = a * b; q = `${a} \\times ${b}`; }
  else {
    if (b === 0) [a, b] = [b, a];
    if (b === 0) b = ri(r, Math.max(1, lo), Math.max(1, hi));
    ans = a; q = `${a * b} \\div ${b}`;
  }
  return {
    prompt: `$${q} = \\;?$`,
    solution: `$${q} = ${ans}$`,
    answer: ans, tolerance: 0,
    placeholder: "Your answer",
  };
}
const AA_MAX = [5, 10, 15, 20, 30, 40, 50, 100, 200, 300, 1000];
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => `${lo + i}`);

export const TIMED_TESTS: TestDef[] = [
  {
    id: "fraction-attack", title: "Fraction Attack",
    // Untimed, like the original: fraction_a.cgi declares t=121 but never
    // starts a countdown; you play until you press Stop.
    intro: "Add, subtract, multiply or divide two fractions and give the answer in lowest terms. The larger fraction always comes first, so subtraction answers are never negative. A worked solution follows every answer.",
    options: [
      { label: "Operation", choices: OPS, default: 4 },
      { label: "Highest number", choices: FA_MAX.map(String), default: 1 },
    ],
    counts: [5, 10, 15, 20, 30],
    gen: (seed, n, opts) => run(seed, n, (r) => fractionAttack(r, opts)),
  },
  {
    id: "arithmattack", title: "ArithmAttack", timed: 120,
    intro: "How many computer-generated arithmetic problems can you answer in 2 minutes? Numbers run from 1 to the highest number you choose. Subtraction answers are never negative and division always comes out even.",
    options: [
      { label: "Operation", choices: OPS, default: 4 },
      { label: "Highest number", choices: AA_MAX.map(String), default: 4 },
    ],
    gen: (seed, n, opts) => run(seed, n, (r) => arith(r, opts[0] ?? 4, 1, AA_MAX[opts[1] ?? 4] ?? 30)),
  },
  {
    id: "arithmattack-original", title: "ArithmAttack (Original, 60 seconds)", timed: 60,
    intro: "The original ArithmAttack: how many arithmetic problems can you answer in 60 seconds? Both numbers come from your low number to your high number (0 to 12).",
    options: [
      { label: "Operation", choices: OPS, default: 4 },
      { label: "High number", choices: range(1, 12), default: 11 },
      { label: "Low number", choices: range(0, 11), default: 0 },
    ],
    gen: (seed, n, opts) => {
      const hi = (opts[1] ?? 11) + 1, lo = opts[2] ?? 0;
      return run(seed, n, (r) => arith(r, opts[0] ?? 4, Math.min(lo, hi), Math.max(lo, hi)));
    },
  },
];
