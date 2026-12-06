// Long Division (saab/longdivision.cgi: division/p52–53; saab/ndivision.cgi:
// division/p37). The templates are ported here rather than served from the
// imported bank: the originals drew the working with a script that does not
// survive the import, and p53's solution boxed the divisor instead of the
// quotient. Same number ranges and questions; the solution writes the long
// division out.
import { ri, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { TestDef } from "../types";
import { unique, kindOf } from "./common";

// The long division of n by q (n >= q), as a right-aligned array, plus its steps in words.
export function longDivisionWork(n: number, q: number): { layout: string; steps: string[] } {
  const ds = String(n).split("").map(Number), Q = Math.floor(n / q);
  const ph = (k: number) => (k > 0 ? `\\phantom{${"0".repeat(k)}}` : "");
  const rows = [`${Q}`, `${q}\\,\\overline{)\\,${n}}`], steps: string[] = [];
  let i = 0, cur = ds[0];
  while (cur < q && i < ds.length - 1) cur = cur * 10 + ds[++i];
  for (;;) {
    const qd = Math.floor(cur / q), prod = qd * q, rem = cur - prod, after = ds.length - 1 - i;
    rows.push(`\\underline{${prod}}${ph(after)}`);
    steps.push(`Divide $${cur}$ by $${q}$: it goes $${qd}$ time${qd === 1 ? "" : "s"}, $${qd} \\times ${q} = ${prod}$ and $${cur} - ${prod} = ${rem}$.`);
    if (!after) { rows.push(`${rem}`); break; }
    cur = rem * 10 + ds[++i];
    rows.push(`${cur}${ph(after - 1)}`);
    steps[steps.length - 1] += ` Bring down the $${ds[i]}$ to get $${cur}$.`;
  }
  return { layout: `$$\\begin{array}{r}${rows.join(" \\\\ ")}\\end{array}$$`, steps };
}

// kind 1: p53 quotient, kind 2: p52 remainder, kind 3: p37 remainder.
function longDivision(r: Rng, kind: number): Problem {
  const [lo, hi, dlo, dhi] = kind === 3 ? [5, 12, 23, 100] : [2, 9, 20, 200];
  const q = ri(r, lo, hi), d = ri(r, dlo, dhi), rem = ri(r, 0, q - 1), n = d * q + rem, ans = kind === 1 ? d : rem;
  const { layout, steps } = longDivisionWork(n, q);
  return {
    prompt: `Do long division$$${n} \\div ${q}$$What is the ${kind === 1 ? "quotient" : "remainder"}?`,
    answer: ans, tolerance: 0, placeholder: kind === 1 ? "The quotient" : "The remainder",
    hint: "Perform long division.",
    solution: `Perform the long division:${layout}${steps.join("\n")}\nThis shows that$$${n} = ${q} \\times ${d} + ${rem}$$Hence$$${n} \\div ${q} = ${d} \\text{ R } ${rem}$$The quotient is $${d}$ and the remainder is $${rem}$. The answer is $${ans}$.`,
  };
}

export const LONG_DIVISION_TEST: TestDef = {
  id: "long-division", title: "Long Division",
  intro: "Divide a three- or four-digit number by a one- or two-digit number and give the quotient or the remainder. The solution writes out the long division.",
  options: [{ label: "Kind", choices: ["All three kinds", "Quotient (dividing by 2–9)", "Remainder (dividing by 2–9)", "Remainder (dividing by 5–12)"] }],
  gen: unique((r, [k]) => longDivision(r, kindOf(r, k, [1, 2, 3]))),
};
