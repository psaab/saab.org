// act.cgi — Roots of polynomials (10 templates, in rotation): Vieta's
// sum/product, substituting a root, and a hidden coefficient.
import { ri, pick, term, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { def } from "../util";
import { rotating, VARS, nz, sumTex, powSym, Qr, exactCheck, qTex, qLabel, type Q, type Template } from "./common";

const PRODUCT = (v: string) => `Remember that the product of the two roots of $a${v}^2 + b${v} + c = 0$ is $\\dfrac{c}{a}$.`;
const SUM = (v: string) => `Remember that the sum of the two roots of $a${v}^2 + b${v} + c = 0$ is $-\\dfrac{b}{a}$.`;
const FRAC = " You can give the answer as a fraction m/n.";
const mk = (prompt: string, ans: Q, hint: string, solution: string): Problem =>
  ({ prompt, check: exactCheck(ans), answerLabel: qLabel(ans), hint, solution: `${solution}`, placeholder: "e.g. -3 or 7/2" });
// Mixed numeric / letter coefficients: [3, "x^2"], ["b", "x"], [-12, ""].
const eq = (parts: [number | string, string][]) => {
  const out: string[] = [];
  for (const [c, s] of parts) {
    if (typeof c === "string") out.push(`${out.length ? "+ " : ""}${c}${s}`);
    else if (c !== 0) out.push(term(c, s, out.length === 0));
  }
  return out.join(" ") + " = 0";
};
const r5 = (r: Rng) => nz(r, 1, 5);

const T: Template[] = [
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), r2 = r5(r), c = a * r1 * r2;
    return mk(`If one root of $${eq([[a, `${v}^2`], ["b", v], [c, ""]])}$ is $${r1}$, what is the other root?`, Qr(r2, 1), PRODUCT(v),
      `The product of the roots is $\\dfrac{c}{a} = \\dfrac{${c}}{${a}} = ${r1 * r2}$, so the other root is $${r1 * r2} \\div (${r1}) = ${r2}$.`); },
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), r2 = r5(r), c = a * r1 * r2;
    return mk(`If the roots of $${eq([["a", `${v}^2`], ["b", v], [c, ""]])}$ are $${r1}$ and $${r2}$, what is $a$?`, Qr(a, 1), PRODUCT(v),
      `The product of the roots is $\\dfrac{c}{a}$: $(${r1})(${r2}) = \\dfrac{${c}}{a}$, so $a = \\dfrac{${c}}{${r1 * r2}} = ${a}$.`); },
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), r2 = r5(r), c = a * r1 * r2;
    return mk(`If the roots of $${eq([[a, `${v}^2`], ["b", v], ["c", ""]])}$ are $${r1}$ and $${r2}$, what is $c$?`, Qr(c, 1), PRODUCT(v),
      `The product of the roots is $\\dfrac{c}{a}$, so $c = ${a} \\cdot (${r1})(${r2}) = ${c}$.`); },
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), m = ri(r, 1, 5), b = a * m, r2 = -m - r1;
    return mk(`If one of the roots of $${eq([[a, `${v}^2`], [b, v], ["c", ""]])}$ is $${r1}$, what is the other root?`, Qr(r2, 1), SUM(v),
      `The sum of the roots is $-\\dfrac{b}{a} = -\\dfrac{${b}}{${a}} = ${-m}$, so the other root is $${-m} - (${r1}) = ${r2}$.`); },
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), m = ri(r, 1, 5), b = a * m, r2 = -m - r1;
    return mk(`If the two roots of $${eq([[a, `${v}^2`], ["b", v], ["c", ""]])}$ are $${r1}$ and $${r2}$, what is $b$?`, Qr(b, 1), SUM(v),
      `The sum of the roots is $-\\dfrac{b}{a}$: $${r1} + (${r2}) = ${-m} = -\\dfrac{b}{${a}}$, so $b = ${b}$.`); },
  (r) => { const v = pick(r, VARS), a = ri(r, 1, 5), r1 = r5(r), m = ri(r, 1, 5), b = a * m, r2 = -m - r1;
    return mk(`If the two roots of $${eq([["a", `${v}^2`], [b, v], ["c", ""]])}$ are $${r1}$ and $${r2}$, what is $a$?`, Qr(a, 1), SUM(v),
      `The sum of the roots is $-\\dfrac{b}{a}$: $${r1} + (${r2}) = ${-m} = -\\dfrac{${b}}{a}$, so $a = \\dfrac{${b}}{${m}} = ${a}$.`); },
  (r) => { const v = pick(r, VARS), a = r5(r), b = r5(r), x = r5(r), m = ri(r, 1, 5), val = a * x * x + b * x, ans = Qr(-val, m);
    return mk(`If one of the roots of $${eq([[a, `${v}^2`], [b, v], [m, "c"]])}$ is $${x}$, what is $c$?${FRAC}`, ans,
      `Replace $${v}$ by $${x}$ and solve for $c$.`,
      `$(${a})(${x})^2 + (${b})(${x}) + ${m === 1 ? "" : m}c = 0$, so $${sumTex([[val, ""], [m, "c"]])} = 0$ and $c = ${qTex(ans)}$.`); },
  (r) => { const v = pick(r, VARS), a = r5(r), c = r5(r), x = r5(r), ans = Qr(-(a * x * x + c), x);
    return mk(`If one of the roots of $${eq([[a, `${v}^2`], ["b", v], [c, ""]])}$ is $${x}$, what is $b$?${FRAC}`, ans,
      `Replace $${v}$ by $${x}$ and solve for $b$.`,
      `$(${a})(${x})^2 + b(${x}) + (${c}) = 0$, so $${term(x, "b", true)} = ${-(a * x * x + c)}$ and $b = ${qTex(ans)}$.`); },
  (r) => { let v = "x", b = 0, c = 0, x = 0, ans: Q = [0, 1];
    do { v = pick(r, VARS); b = r5(r); c = r5(r); x = r5(r); ans = Qr(-(b * x + c), x * x); } while (ans[0] === 0); // a = 0 is not a quadratic
    return mk(`If one of the roots of $${eq([["a", `${v}^2`], [b, v], [c, ""]])}$ is $${x}$, what is $a$?${FRAC}`, ans,
      `Replace $${v}$ by $${x}$ and solve for $a$.`,
      `$a(${x})^2 + (${b})(${x}) + (${c}) = 0$, so $${term(x * x, "a", true)} = ${-(b * x + c)}$ and $a = ${qTex(ans)}$.`); },
  (r) => { const v = pick(r, VARS), n = r() < 0.5 ? 3 : 4, ind = ri(r, 1, n), A = Array.from({ length: n + 1 }, () => nz(r, 1, 3)), x = nz(r, 1, 3);
    const P = A.reduce((s, c, k) => s + c * x ** k, 0), known = P - A[ind] * x ** ind;
    const parts: [number | string, string][] = [];
    for (let k = n; k >= 0; k--) parts.push(k === ind ? ["b", powSym(v, k)] : [A[k], powSym(v, k)]);
    const poly = eq(parts).replace(/ = 0$/, "");
    return mk(`The value of $${poly}$ at $${v} = ${x}$ is $${P}$. Find $b$.`, Qr(A[ind], 1),
      `Replace $${v}$ by $${x}$ to get an expression in $b$. Solve that expression $= ${P}$ for $b$.`,
      `At $${v} = ${x}$ the other terms add up to $${known}$ and the $b$ term is $b \\cdot (${x})^{${ind}} = ${term(x ** ind, "b", true)}$. So $${sumTex([[known, ""], [x ** ind, "b"]])} = ${P}$ and $b = \\dfrac{${P - known}}{${x ** ind}} = ${A[ind]}$.`); },
];

export const ROOTS_TEST = def({
  id: "roots",
  title: "Roots of Polynomials",
  intro: "Use the sum and product of the roots, or substitute a root, to find a missing root or coefficient.",
  gen: rotating(T),
});
