// lineq.cgi — Systems of linear equations: 2/3/4 variables × Level 1-5.
import { ri, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { def, distinct } from "../util";
import { sumTex } from "./common";

const NAMES = ["x", "y", "z", "u"];

// Exact integer determinant (Bareiss fraction-free elimination).
export function det(m: number[][]): number {
  const a = m.map((row) => [...row]), n = a.length;
  let sign = 1, prev = 1;
  for (let k = 0; k < n - 1; k++) {
    if (a[k][k] === 0) {
      const s = a.findIndex((row, i) => i > k && row[k] !== 0);
      if (s < 0) return 0;
      [a[k], a[s]] = [a[s], a[k]]; sign = -sign;
    }
    for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) a[i][j] = (a[i][j] * a[k][k] - a[i][k] * a[k][j]) / prev;
    prev = a[k][k];
  }
  return sign * a[n - 1][n - 1];
}

export function makeLineqProblem(r: Rng, varIdx: number, levIdx: number): Problem {
  const n = varIdx + 2, L = levIdx + 1, lev = 4 * L + 2, vars = NAMES.slice(0, n);
  const coef = () => { const c = ri(r, -(lev - 1), lev - 1); return c === 0 && r() < 0.5 ? ri(r, 1, lev) : c; };
  let A: number[][], D: number;
  do { A = Array.from({ length: n }, () => Array.from({ length: n }, coef)); D = det(A); } while (D === 0);
  const sol = Array.from({ length: n }, () => ri(r, -(lev - 1), lev - 1));
  const rhs = A.map((row) => row.reduce((s, c, j) => s + c * sol[j], 0));
  const lhs = (row: number[]) => sumTex(row.map((c, j) => [c, vars[j]] as [number, string]));
  const system = `$$\\begin{aligned} ${A.map((row, i) => `${lhs(row)} &= ${rhs[i]}`).join(" \\\\ ")} \\end{aligned}$$`;
  // Cramer's rule as the worked solution
  const cramer = vars.map((v, j) => {
    const Dj = det(A.map((row, i) => row.map((c, k) => (k === j ? rhs[i] : c))));
    return `$${v} = \\dfrac{D_{${v}}}{D} = \\dfrac{${Dj}}{${D}} = ${sol[j]}$`;
  }).join(", ");
  const check = A.map((row, i) => `$${sumTex(row.map((c, j) => [c, `(${sol[j]})`] as [number, string]))} = ${rhs[i]}$`).join("; ");
  return {
    prompt: `Level ${L}, ${n} variables. Solve the system:\n${system}`,
    fields: vars.map((v, j) => ({ label: v, answer: sol[j], tolerance: 0 })),
    answerLabel: vars.map((v, j) => `${v} = ${sol[j]}`).join(", "),
    hint: n === 2
      ? "Multiply the equations so one variable has opposite coefficients, add them to eliminate it, solve for the other variable and substitute back."
      : "Eliminate one variable at a time: use one equation to remove the same variable from the others until a single equation in one variable is left, then substitute back.",
    solution: `The determinant of the coefficients is $D = ${D} \\neq 0$, so the solution is unique. By Cramer's rule (replace column ${"$"}${vars[0]}${"$"}, … by the right-hand sides): ${cramer}.\nCheck: ${check}.`,
  };
}

export const LINEQ_TEST = def({
  id: "lineq",
  title: "Linear Equations",
  intro: "Solve systems of linear equations with integer solutions. Enter a value for every variable.",
  options: [
    { label: "Variables", choices: ["2 Variables", "3 Variables", "4 Variables"], default: 0 },
    { label: "Level", choices: ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"], default: 0 },
  ],
  gen: distinct((r, o) => makeLineqProblem(r, o[0] ?? 0, o[1] ?? 0)),
});
