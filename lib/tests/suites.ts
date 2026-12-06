// Batch suites: problems from the original saab.org template banks.
import type { TestDef } from "./types";
import { mulberry32 } from "../rng";
import { loadBank, fromBank, toProblem, type BankItem } from "../legacy";

const ANSWER_MODE = { label: "Answer by", choices: ["Multiple choice (A–E)", "Typing the answer"] };
// mc.cgi kinds: topic (from the template header) or competition round.
const MC_KINDS: [string, keyof BankItem | "", string][] = [
  ["Any kind", "", ""], ["Probability", "topic", "Probability"], ["Geometry", "topic", "Geometry"], ["Algebra", "topic", "Algebra"],
  ["Counting", "topic", "Counting"], ["Sprint", "round", "Sprint"], ["Target", "round", "Target"], ["Team", "round", "Team"], ["Countdown", "round", "Countdown"],
];
// The original batch suites (calculus.cgi, hsm.cgi, actuarial.cgi) — same
// kinds and template banks, run offline by scripts/import-banks.py.
const CALCULUS: [string, string][] = [
  ["calc1part1", "Calculus I (Review of functions)"], ["calc1part2", "Calculus I (Limits and Continuity)"],
  ["calc1part3", "Calculus I (Derivatives I)"], ["calc1part4", "Calculus I (Derivatives II)"], ["calc1part5", "Calculus I (Derivatives III)"],
  ["calc2part1", "Calculus II Part 1"], ["calc2part2", "Calculus II Part 2"], ["calc2part3", "Calculus II Part 3"],
  ["calc3part1", "Calculus III (Vectors, Lines, Planes and Sphere)"], ["calc3part2", "Calculus III (Vector Functions)"],
  ["calc3part3", "Calculus III (Partial Derivatives)"], ["calc3part4", "Calculus III (Multiple Integrals)"], ["calc3part5", "Calculus III (Vector Calculus)"],
];
const HSM: [string, string][] = [["algebra", "Algebra"], ["geometry", "Geometry"], ["trig", "Trigonometry"], ["calcready", "Calculus Prep"]];
const ACTUARIAL: [string, string][] = [["examp", "Exam P"], ["examfm", "Exam FM"], ["exammfe", "Exam MFE"], ["examm", "Exam MLC"], ["examc", "Exam C"]];
const ELEMENTARY: [string, string][] = [
  ["multiplication", "Multiplication"], ["division", "Division"], ["fractions", "Fractions"], ["geometry", "Shapes, area & perimeter"],
  ["measurement", "Measurement"], ["time", "Time"], ["placevalue", "Place value"], ["multfact", "Multiples & factors"],
  ["modelling", "Word problems"], ["money", "Money"], ["graphs", "Graphs"],
];
const COUNTS = [5, 10, 15, 20, 25, 30];
const engine = (id: string, suite: string, title: string, intro: string, kinds: [string, string][]): TestDef => ({
  id, title, intro, counts: COUNTS,
  options: [{ label: "What kind of problems?", choices: kinds.map((k) => k[1]) }, ANSWER_MODE],
  gen: async (seed, n, [k, m]) => fromBank(mulberry32(seed), await loadBank(`${suite}/${kinds[k][0]}`), n, m === 0 ? "mc" : "typed"),
});

export const SUITE_TESTS: TestDef[] = [
  engine("calculus", "calculus", "Calculus", "The original saab.org calculus bank: about 1,160 problem templates in 13 topics, from functions and limits to vector calculus, with graphs and worked solutions.", CALCULUS),
  engine("hsm", "hsm", "High School & Middle School Math", "The original saab.org bank: algebra, geometry, trigonometry and calculus prep — about 1,800 templates with diagrams and worked solutions.", HSM),
  engine("elementary", "elementary", "Elementary School Math", "The newest saab.org series (2021–23), written for a grandchild: multiplication, division, fractions, time, money, measurement and shapes — about 380 templates with pictures and worked solutions.", ELEMENTARY),
  engine("actuarial", "actuarial", "Actuarial Exams — P, FM, MFE, MLC, C", "SOA-style problems from the original saab.org actuarial bank: about 1,600 templates with fresh numbers and worked solutions.", ACTUARIAL),
  { id: "mathcounts", title: "MATHCOUNTS", counts: [5, 10, 15, 20, 25, 30],
    intro: "The original saab.org MATHCOUNTS bank: 551 problems in the style of the Sprint, Target, Team and Countdown rounds, each with fresh numbers and a worked solution.",
    options: [{ label: "What kind of problems?", choices: MC_KINDS.map((k) => k[0]) }, ANSWER_MODE],
    gen: async (seed, n, [k, m]) => {
      const [, field, value] = MC_KINDS[k];
      const items = (await loadBank("mathcounts")).filter((i) => !field || i[field] === value);
      return fromBank(mulberry32(seed), items, n, m === 0 ? "mc" : "typed");
    } },
  { id: "mathcounts-bank", title: "MATHCOUNTS — 157 Problems in Order", counts: [5, 10, 20, 40],
    intro: "The original one-by-one set of 157 MATHCOUNTS problems, worked through in order. Type each answer (fractions in lowest terms); every problem has fresh numbers.",
    options: [{ label: "Start at problem", choices: Array.from({ length: 157 }, (_, i) => `Problem ${i + 1}`) }, { label: "Answer by", choices: ["Typing the answer", "Multiple choice"] }],
    gen: async (seed, n, [start, m]) => {
      const items = await loadBank("mathcounts157"), r = mulberry32(seed);
      return Array.from({ length: n }, (_, j) => { const i = (start + j) % items.length;
        return toProblem(r, items[i], m === 0 ? "typed" : "mc", `<b>Problem ${i + 1} of ${items.length}.</b> `); });
    } },
];
