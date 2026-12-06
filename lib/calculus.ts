// Calculus problems by kind, mirroring calculus.cgi's 13 selectable kinds
// (calc1part1..calc3part5) — including graph problems of the kind the
// original rendered as Mathematica GIFs (now SVG via FunctionGraph).
import { Rng, ri, pick, shuffle } from "./rng";
import type { Problem } from "./generators";
const num = (answer: number, prompt: string, solution: string, tolerance = 0.01): Problem => ({ prompt, solution, answer, tolerance });
const mc = (r: Rng, prompt: string, correct: string, wrong: string[], solution: string): Problem => {
  const all = shuffle(r, [correct, ...wrong.slice(0, 4)]);
  return { prompt, solution, choices: all, answerIndex: all.indexOf(correct) };
};
export const CALC_KINDS = [
  "Calculus I (Review of functions)", "Calculus I (Limits and Continuity)", "Calculus I (Derivatives I)",
  "Calculus I (Derivatives II)", "Calculus I (Derivatives III)", "Calculus II Part 1", "Calculus II Part 2",
  "Calculus II Part 3", "Calculus III (Vectors, Lines, Planes and Sphere)", "Calculus III (Vector Functions)",
  "Calculus III (Partial Derivatives)", "Calculus III (Multiple Integrals)", "Calculus III (Vector Calculus)",
] as const;
const R6 = { xMin: -6, xMax: 6, yMin: -6, yMax: 6 };

export function makeCalcProblem(r: Rng, kind: number): Problem {
  const K = CALC_KINDS[kind] ?? CALC_KINDS[0];
  const p = raw(r, kind);
  return { ...p, prompt: `[${K}] ${p.prompt}` };
}
function raw(r: Rng, kind: number): Problem {
  switch (kind) {
    case 0: { // Review of functions — graph reading (original calc1part1 GIF problems)
      const mode = ri(r, 0, 2);
      if (mode === 0) { const x0 = ri(r, -3, 3), a = pick(r, [1, 2]); const val = a * x0 * x0 - 2;
        return { prompt: `The graph of $y = f(x)$ is shown. Find $f(${x0})$.`, graph: { fn: "x2", a, b: -2, ...R6, markX: x0 },
          answer: val, tolerance: 0, solution: `Read the height of the curve at the marked $x = ${x0}$: $f(${x0}) = ${val}$ (here $f(x) = ${a}x^2 - 2$).` }; }
      if (mode === 1) { const fn = pick(r, ["sin", "cos", "tan", "sec", "csc"] as const);
        const names: Record<string, string> = { sin: "$\\sin x$", cos: "$\\cos x$", tan: "$\\tan x$", sec: "$\\sec x$", csc: "$\\csc x$" };
        return { ...mc(r, `Which function is graphed on $[0, 2\\pi]$?`, names[fn], Object.values(names).filter((n) => n !== names[fn]),
          `Compare zeros, maxima and vertical asymptotes: this is ${names[fn]}.`),
          graph: { fn, xMin: 0, xMax: 6.29, yMin: -3, yMax: 3 } }; }
      const a = ri(r, 2, 8); return mc(r, `What is the domain of $f(x) = \\dfrac{1}{x - ${a}}$?`, `All real $x \\ne ${a}$`,
        [`All real $x \\ne 0$`, `$x > ${a}$ only`, "All real numbers"], `The denominator is zero at $x = ${a}$, which is the only excluded value.`);
    }
    case 1: { // Limits and Continuity — limits from a graph (jump) + symbolic
      if (r() < 0.5) { const jx = pick(r, [-1, 0, 1]), left = 1, right = 3;
        return { ...mc(r, `The graph is shown. What is $\\lim_{x \\to ${jx}} f(x)$?`, "The limit does not exist",
          [`${left}`, `${right}`, `${(left + right) / 2}`],
          `Left-hand limit is ${left} and right-hand limit is ${right}; they differ, so the (two-sided) limit does not exist.`),
          graph: { fn: "piece", a: jx, b: left, ...R6, markX: jx } }; }
      const a = ri(r, 2, 9); return num(a + 1, `Evaluate $\\lim_{x \\to ${a}} \\dfrac{x^2-1}{x-1}$.`,
        `$\\dfrac{x^2-1}{x-1} = x + 1$ for $x \\ne 1$, so the limit is $${a} + 1 = ${a + 1}$.`, 0);
    }
    case 2: { // Derivatives I — slope from graph + power rule
      if (r() < 0.5) { const m = pick(r, [2, 1, -1, -2]), x0 = ri(r, -2, 2);
        return { ...mc(r, `The graph is a line. What is $f'(${x0})$?`, `${m}`, ["0", `${-m}`, `${m * 2}`].filter((v, i, xs) => xs.indexOf(v) === i && v !== `${m}`),
          `A line has constant slope: $f'(x) = ${m}$ everywhere.`),
          graph: { fn: "line", a: m, b: 1, ...R6, markX: x0 } }; }
      const n = ri(r, 2, 6), x = ri(r, 1, 5); return num(n * Math.pow(x, n - 1), `If $f(x) = x^{${n}}$, find $f'(${x})$.`,
        `$f'(x) = ${n}x^{${n - 1}}$, so $f'(${x}) = ${n * Math.pow(x, n - 1)}$.`, 0);
    }
    case 3: { // Derivatives II
      const a = ri(r, 2, 8), x = ri(r, 1, 4); return num(2 * a * x, `If $f(x) = ${a}x^2$, find $f'(${x})$.`,
        `$f'(x) = ${2 * a}x$, so $f'(${x}) = ${2 * a * x}$.`, 0); }
    case 4: { // Derivatives III
      const x = ri(r, 1, 3), v = Math.round(Math.exp(x) * 100) / 100; return num(v, `If $f(x) = e^x$, find $f'(${x})$ (2 decimal places).`,
        `$f'(x) = e^x$, so $f'(${x}) = e^{${x}} \\approx ${v}$.`, 0.02); }
    case 5: { // Calculus II Part 1 — integral as area under the graph + power rule integral
      if (r() < 0.5) { const A = pick(r, [2, 3, 4]); const area = A * A;
        return { prompt: `The graph of $y = 2x$ on $[0, ${A}]$ is shown. Evaluate $\\int_0^{${A}} 2x \\, dx$ (area under the curve).`,
          graph: { fn: "line", a: 2, b: 0, xMin: 0, xMax: A + 1, yMin: 0, yMax: 2 * A + 2 },
          answer: area, tolerance: 0, solution: `Area of the triangle: $\\tfrac12 \\times ${A} \\times ${2 * A} = ${area}$; also $\\int_0^{${A}} 2x\\,dx = [x^2]_0^{${A}} = ${area}$.` }; }
      const n = ri(r, 1, 4); return num(1 / (n + 1), `Evaluate $\\int_0^1 x^{${n}} \\, dx$ (as a decimal).`,
        `$\\int_0^1 x^{${n}} dx = \\left[\\dfrac{x^{${n + 1}}}{${n + 1}}\\right]_0^1 = \\dfrac{1}{${n + 1}}$.`, 0.002); }
    case 6: { const a = ri(r, 2, 9); return num(a * a, `Evaluate $\\int_0^{${a}} 2x \\, dx$.`, `$\\int 2x\\,dx = x^2$, so the value is $${a}^2 = ${a * a}$.`, 0); }
    case 7: { const n = ri(r, 2, 6), v = 2 * (1 - Math.pow(0.5, n)); return num(v, `Find the sum of the first ${n} terms of $1 + \\tfrac12 + \\tfrac14 + \\tfrac18 + \\cdots$`,
        `Geometric series: $S = \\dfrac{1 - (1/2)^{${n}}}{1 - 1/2} = ${v}$.`, 0.001); }
    case 8: { const a = ri(r, 1, 6), b = ri(r, 1, 6), c = ri(r, 1, 6), d = ri(r, 1, 6);
      return num(a * c + b * d, `Find $( ${a}, ${b} ) \\cdot ( ${c}, ${d} )$.`, `$(${a})(${c}) + (${b})(${d}) = ${a * c + b * d}$.`, 0); }
    case 9: { const t = ri(r, 1, 5); return num(2 * t, `$\\mathbf{r}(t) = \\langle t^2, 2t \\rangle$. Give the first component of $\\mathbf{r}'(t)$ at $t = ${t}$.`,
        `$\\mathbf{r}'(t) = \\langle 2t, 2 \\rangle$; first component at $t=${t}$ is $${2 * t}$.`, 0); }
    case 10: { const x = ri(r, 1, 5), y = ri(r, 1, 5); return num(2 * x * y, `$f(x, y) = x^2 y$. Find $\\dfrac{\\partial f}{\\partial x}$ at $(${x}, ${y})$.`,
        `$\\dfrac{\\partial f}{\\partial x} = 2xy = 2(${x})(${y}) = ${2 * x * y}$ (treat $y$ as constant).`, 0); }
    case 11: { const a = ri(r, 1, 4), b = ri(r, 1, 4); return num(a * b, `Evaluate $\\int_0^{${a}} \\int_0^{${b}} 1 \\, dy \\, dx$.`,
        `Inner integral is ${b}; outer is $${b} \\times ${a} = ${a * b}$.`, 0); }
    default: { const a = ri(r, 1, 6); return num(2 * a, `$\\mathbf{F}(x, y) = \\langle x^2, y^2 \\rangle$. Give $\\dfrac{\\partial P}{\\partial x}$ at $x = ${a}$.`,
        `$\\dfrac{\\partial P}{\\partial x} = 2x = ${2 * a}$ at $x = ${a}$.`, 0); }
  }
}
