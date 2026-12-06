// factor.cgi — Factoring Polynomials (Monic/General × Degree 2-5 × Level 1-5).
import { gcd, pick, type Rng } from "../../rng";
import { isLinearFactorization } from "../../poly";
import type { Problem } from "../../problem";
import { def, distinct } from "../util";
import { VARS, polyTex, linFactor, Qr, qTex } from "./common";

const KINDS = ["Monic Polynomials", "General Polynomials"];

// Product of (a_i v + b_i), coefficients highest degree first.
function expandFactors(fs: [number, number][]): number[] {
  let c = [1];
  for (const [a, b] of fs) {
    const next = new Array(c.length + 1).fill(0);
    c.forEach((k, i) => { next[i] += k * a; next[i + 1] += k * b; });
    c = next;
  }
  return c;
}

export function makeFactorProblem(r: Rng, kindIdx: number, degIdx: number, levIdx: number): Problem {
  const n = degIdx + 2, lev = levIdx + 1, bound = 3 * lev + 2, monic = kindIdx === 0;
  const v = pick(r, VARS);
  const mag = () => 1 + Math.floor(r() * bound);
  const fs: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (monic) { const b = mag(); fs.push([1, r() < 0.5 ? -b : b]); continue; }
    let a = mag(), b = mag();
    if (r() < 0.5) b = -b;
    if (r() < 0.5) a = -a;
    const g = gcd(Math.abs(a), Math.abs(b));
    a /= g; b /= g;
    if (a < 0 && b < 0) { a = -a; b = -b; } // (-2x - 3) is written (2x + 3)
    fs.push([a, b]);
  }
  const coefs = expandFactors(fs);
  const poly = polyTex(coefs, v);
  const each = fs.map(([a, b]) => linFactor(a, b, v));
  // Grouped for display: (x + 2)^2 (x - 3)
  const counts = new Map<string, number>();
  for (const f of each) counts.set(f, (counts.get(f) ?? 0) + 1);
  const grouped = [...counts].map(([f, k]) => (k > 1 ? `${f}^${k}` : f)).join("");
  const target = each.join("");
  const roots = [...new Set(fs.map(([a, b]) => qTex(Qr(-b, a))))];
  const groupedTex = [...counts].map(([f, k]) => (k > 1 ? `${f}^{${k}}` : f)).join("");
  return {
    prompt: `Level ${lev}, ${KINDS[kindIdx]}, Degree ${n}. Write your answer in the form $(a${v} + b)(c${v} + d)\\cdots(e${v} + f)$.\n\nFactor: $${poly}$`,
    check: (input) => isLinearFactorization(input, target),
    answerLabel: grouped,
    placeholder: `e.g. (${v} + 2)(${v} - 3)`,
    tries: n,
    creditByTries: true, // as the original: n factors offered, minus one per factor handed over as a hint
    onWrong: (attempt) => ({
      hint: `You are not right. Here is a hint: ${attempt === 1 ? "the first factor is" : `the first ${attempt} factors are`} filled in for you — find the rest.`,
      prefill: each.slice(0, attempt).join(""),
    }),
    hint: `Each factor $(a${v} + b)$ gives a root $${v} = -b/a$. Try values $-b/a$ where $b$ divides the constant term and $a$ divides the leading coefficient.`,
    solution: `$${poly} = ${groupedTex}$. The roots are $${v} = ${roots.join(", ")}$; each root $${v} = -b/a$ gives the factor $(a${v} + b)$. Expanding the product gives back the polynomial.`,
  };
}

export const FACTOR_TEST = def({
  id: "factor",
  title: "Factoring Polynomials",
  intro: "Factor the polynomial into linear factors. After a wrong try you get one more correct factor filled in. Scored per factor: each factor handed to you as a hint costs its share of the problem.",
  options: [
    { label: "Kind", choices: KINDS, default: 0 },
    { label: "Degree", choices: ["Degree 2", "Degree 3", "Degree 4", "Degree 5"], default: 0 },
    { label: "Level", choices: ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"], default: 0 },
  ],
  gen: distinct((r, o) => makeFactorProblem(r, o[0] ?? 0, o[1] ?? 0, o[2] ?? 0)),
});
