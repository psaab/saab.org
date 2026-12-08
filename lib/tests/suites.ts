// Batch suites: problems from the original saab.org template banks.
import type { TestDef } from "./types";
import type { BankItem } from "../legacy";
import { suite, kind, mixedKind, bank, refs, type Kind } from "../suite";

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
// Each suite is configuration for the generic framework (lib/suite.ts).
// Reasons for the few templates whose original solution only states the answer (bank's `why`).
const WHY: Record<string, Record<string, string>> = {
  "calculus/calc3part1": { p5: "A sphere is every point at distance \\(r\\) from its center \\((a, b, c)\\). By the distance formula that is \\((x - a)^2 + (y - b)^2 + (z - c)^2 = r^2\\): subtract each coordinate of the center, and square the radius." },
};
const banks = (suite: string, kinds: [string, string][]) => kinds.map(([k, label]) => kind(label, bank(`${suite}/${k}`, { why: WHY[`${suite}/${k}`] })));
// Every topic mixed (interleaved practice), each problem tagged with its topic.
// Last in the list, so older links keep their kind.
const withMixed = (ks: Kind[]) => [...ks, mixedKind("Any kind (all topics mixed)", ks)];
const sizeOf = (n: number) => ({ size: n });

export const SUITE_TESTS: TestDef[] = [
  suite({ id: "calculus", title: "Calculus", kinds: withMixed(banks("calculus", CALCULUS)), inOrder: sizeOf(220),
    intro: "The original saab.org calculus bank: about 1,170 problem templates in 13 topics, from functions and limits to vector calculus, with graphs and worked solutions." }),
  suite({ id: "hsm", title: "High School & Middle School Math", kinds: withMixed(banks("hsm", HSM)), inOrder: sizeOf(923),
    intro: "The original saab.org bank: algebra, geometry, trigonometry and calculus prep — about 1,800 templates with diagrams and worked solutions." }),
  // forab.cgi (2021–23): the engine's elementary edition. Same kinds as the
  // original (Decimals, Any Kind and Test1 last so older links keep their
  // meaning); "Any Kind" and "Test1" are the original's ordered copies of the
  // topic templates (data/banks/elementary/forabindex.json); it offered a
  // typed "single answer" test and problems by number ("Problems 1 to 10").
  suite({ id: "elementary", title: "Elementary School Math", inOrder: sizeOf(386),
    answers: ["mc", "typed", "original"],
    kinds: [...banks("elementary", ELEMENTARY), kind("Decimals", bank("elementary/decimals")),
      kind("Any kind (all topics, the original's numbering)", refs("elementary/forabindex", "anykind", "elementary/")),
      kind("Test1 (the original's practice test)", refs("elementary/forabindex", "test1", "elementary/"))],
    intro: "Elementary school math practice: multiplication, division, fractions, decimals, time, money, measurement and shapes — about 380 templates with pictures and worked solutions. Pick a topic, or work through the whole collection in order." }),
  suite({ id: "actuarial", title: "Actuarial Exams — P, FM, MFE, MLC, C", kinds: banks("actuarial", ACTUARIAL), inOrder: sizeOf(433),
    intro: "SOA-style problems from the original saab.org actuarial bank: about 1,600 templates with fresh numbers and worked solutions.",
    scoreNote: "Practice scores here are not calibrated to the SOA exams and don't predict a pass.",
    // Current SOA formats: P is 30 questions in 3 hours; FM 30 in 2.5 hours (since Oct 2022).
    // MFE, MLC and C were retired in 2018, so they get no simulation.
    presets: [
      { label: "Exam P simulation", desc: "30 problems, 3 hours, answers at the end", n: 30, exam: true, kind: "Exam P", minutes: 180 },
      { label: "Exam FM simulation", desc: "30 problems, 2½ hours, answers at the end", n: 30, exam: true, kind: "Exam FM", minutes: 150 },
    ],
    orderChoice: true }),
  suite({ id: "mathcounts", title: "MATHCOUNTS", inOrder: sizeOf(551),
    intro: "The original saab.org MATHCOUNTS bank: 551 problems in the style of the Sprint, Target, Team and Countdown rounds, each with fresh numbers and a worked solution.",
    // Round lengths as in the competition: Sprint 30 problems in 40 minutes; Target 8 problems
    // in pairs of 6 minutes each (24 minutes here, in one go).
    presets: [
      { label: "Sprint round", desc: "30 problems, 40 minutes, answers at the end", n: 30, exam: true, kind: "Sprint", minutes: 40 },
      { label: "Target round", desc: "8 harder problems, 24 minutes, answers at the end", n: 8, exam: true, kind: "Target", minutes: 24 },
    ],
    kinds: MC_KINDS.map(([label, field, value]) => kind(label, bank("mathcounts", { filter: (i) => !field || i[field] === value }))) }),
  suite({ id: "mathcounts-bank", title: "MATHCOUNTS — 157 Problems in Order", counts: [5, 10, 20, 40],
    intro: "The original one-by-one set of 157 MATHCOUNTS problems, worked through in order. Type each answer (fractions in lowest terms); every problem has fresh numbers.",
    kinds: [kind("All", bank("mathcounts157"))], answers: ["typed", "mc"], inOrder: { size: 157, block: 1, only: true } }),
];
