// maths online (University of Vienna tests mirrored on saab.org): the 28
// original tests with their real items, extracted from the pages' data
// scripts by scripts/import-banks.py (data/banks/moe.json). Puzzles are
// boards (drag or click a tile onto its match; scored per pair);
// associations become two-way choices. ablerkennen (f ↔ f′) stays the
// original GIFs: its page has no formulas, only the 102 pictures.
import { mulberry32, shuffle, sampleIdx, pick, type Rng } from "../rng";
import type { Problem } from "../problem";
import type { TestDef } from "./types";
import { registerBank, loadBank } from "../legacy";

interface Opt { h: string; c: boolean }
interface MoeTest {
  id: string; title: string; format: "mc-single" | "mc-multi" | "categorize" | "match-pairs" | "coords";
  items?: ({ q: string; o: Opt[] } | { h: string; c: number })[];
  cats?: string[]; pairs?: { l: string; r: string }[]; n?: number;
}
registerBank("moe", () => import("../../data/banks/moe.json"));
// Why each answer is right: written for this site, one per item (data/moe-why.json).
registerBank("moe-why", () => import("../../data/moe-why.json"));
const load = async (id: string): Promise<MoeTest & { why: string[] }> => {
  const [bank, why] = await Promise.all([loadBank("moe"), loadBank("moe-why")]);
  return { ...(bank as unknown as MoeTest[]).find((t) => t.id === id)!, why: (why as unknown as Record<string, string[]>)[id] ?? [] };
};

// Static list so the home page and setup render without the data.
const LIST: [string, string, MoeTest["format"], number][] = [
  ["duv", "Intersection and union", "match-pairs", 6], ["mengendefs", "Definitions of sets", "match-pairs", 7],
  ["elementar", "Elementary properties of numbers", "mc-multi", 8], ["zahlenmengen", "Number sets", "mc-multi", 7],
  ["ablesen", "Reading off coordinates", "coords", 10], ["herausheben", "Pulling common factors out", "mc-single", 8],
  ["binomischeFormeln", "Binomial formulae", "mc-single", 7], ["termumformen", "The big puzzle on term manipulation", "match-pairs", 7],
  ["zeinsetzen", "Substituting numbers in terms", "match-pairs", 8], ["substituieren", "Substituting terms in terms", "mc-single", 7],
  ["polynome", "Polynomials and their order", "match-pairs", 7], ["kuerzen", "Simplifying quotients", "mc-single", 8],
  ["aequivalenz", "Equivalence of equations", "mc-single", 7], ["loesungsmenge", "Set of solutions", "mc-multi", 6],
  ["definitionsmenge", "Definition set", "mc-single", 7], ["erkennen", "The big function graph puzzle", "match-pairs", 6],
  ["grongr", "Graph or not graph", "mc-single", 10], ["eigensch", "Properties of functions", "mc-multi", 5],
  ["arigeo", "Arithmetic or geometric?", "categorize", 8], ["konvdiv", "Sequences — convergent or divergent?", "categorize", 8],
  ["defabl", "Definition of the derivative", "mc-single", 9], ["ablerkennen", "The big derivative puzzle", "match-pairs", 4],
  ["poldiff", "Differentiating polynomials", "mc-single", 9], ["stetigunstetig", "Continuous or discontinuous?", "categorize", 8],
  ["diffbar", "Functions with absolute value — differentiable?", "categorize", 8], ["wdiffbar", "Trig functions with absolute value — differentiable?", "categorize", 8],
  ["bestisin", "Definite integrals — sine", "mc-single", 8], ["besticos", "Definite integrals — cosine", "mc-single", 8],
];
const INTRO: Record<MoeTest["format"], string> = {
  "mc-single": "Multiple choice: one answer is right.",
  "mc-multi": "Multiple choice: tick every correct statement — there can be several.",
  "match-pairs": "Puzzle: pair every tile with its partner — drag it, or click one tile and then the other — then check. Each right pair scores.",
  "categorize": "Association: put each item in the right group.",
  "coords": "Read the coordinates of the marked point (halves allowed, e.g. 2.5).",
};
// The tests and their items are the work of maths online (data/PROVENANCE.md).
export const MOE_HOME = "https://www.univie.ac.at/future.media/moe/";
const CREDIT: TestDef["credit"] = {
  before: "From ", link: "maths online", href: MOE_HOME,
  after: " by Franz Embacher and Petra Oberhuemer, University of Vienna. saab.org mirrored these tests.",
};
const VARS = ["a", "b", "c", "h", "k", "m", "n", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z"];

function mcProblems(r: Rng, t: MoeTest & { why: string[] }, n: number): Problem[] {
  const items = t.items as { q: string; o: Opt[] }[];
  return sampleIdx(r, items.length, Math.min(n, items.length)).map((i) => {
    const it = items[i], o = shuffle(r, it.o), right = o.flatMap((x, j) => x.c ? [j] : []);
    const base = { prompt: it.q, html: true, choices: o.map((x) => x.h) };
    const sol = right.map((j) => o[j].h).join("<br>"), why = t.why[i];
    return t.format === "mc-multi"
      ? { ...base, answerIndices: right, solution: why ?? `Correct: <br>${sol}` }
      : { ...base, answerIndex: right[0], solution: why ?? `Correct: ${sol}` };
  });
}

// One Problem = one puzzle board, like the original page: t.n tiles drawn from
// the pool for the random-pool puzzles (no pair repeats across the boards of
// one test), all tiles for the fixed ones. Right tiles are shuffled.
// What each puzzle asks (the original pages said it above the board; mengendefs also defines its sets).
const TASK: Record<string, string> = {
  "moe-duv": "Match each set expression with the diagram that shades it.",
  "moe-mengendefs": "The sets are \\(A = \\{1, 2, 3, 4, 5\\}\\), \\(B = \\{3, 4, 5, 6, 7, 8, 9\\}\\) and \\(C = \\{2, 4, 6, 10\\}\\). Match each description with the set it describes.",
  "moe-polynome": "Match each term with what kind of polynomial it is.",
  "moe-termumformen": "Match terms that are equal: one turns into the other by multiplying out, factoring or collecting terms.",
  "moe-zeinsetzen": "Match terms that have the same value for \\(x = 1\\).",
  "moe-erkennen": "Match each graph with its function term.",
  "moe-ablerkennen": "Below each graph, place the graph of its derivative.",
};
const HOW = "Drag a tile onto its match, or click a tile and then its partner.";

function pairProblems(r: Rng, t: MoeTest & { why: string[] }, n: number): Problem[] {
  const pool = t.pairs!.map((p, i) => ({ ...p, i })), size = Math.min(t.n ?? pool.length, pool.length);
  const fixedSet = size === pool.length;
  const picks = fixedSet ? [] : sampleIdx(r, pool.length, n * size);
  return Array.from({ length: n }, (_, k) => {
    let board = fixedSet ? shuffle(r, pool) : picks.slice(k * size, (k + 1) * size).map((i) => pool[i]);
    let why = board.map((p) => t.why[p.i] ?? "");
    if (t.id === "moe-termumformen") { // the original picks a fresh variable letter for every board
      const v = pick(r, VARS), sub = (h: string) => h.replaceAll("<i>x</i>", `<i>${v}</i>`);
      // In the explanations, the letter x inside \(…\) math.
      const subTex = (h: string) => h.replace(/\\\((.*?)\\\)/g, (m) => m.replace(/(?<![a-zA-Z\\])x(?![a-zA-Z])/g, v));
      board = board.map((p) => ({ ...p, l: sub(p.l), r: sub(p.r) }));
      why = why.map(subTex);
    }
    const order = shuffle(r, board.map((_, i) => i)); // order[j] = pair shown as right tile j
    const match = board.map((_, i) => order.indexOf(i));
    return {
      prompt: `${TASK[t.id] ?? "Pair each tile on the left with its partner."} ${HOW}`,
      html: true, board: { left: board.map((p) => p.l), right: order.map((i) => board[i].r), match, ...(why.every(Boolean) ? { why } : {}) },
      solution: `The pairs:<br>${board.map((p) => `${p.l} ↔ ${p.r}`).join("<br>")}`,
    };
  });
}

function catProblems(r: Rng, t: MoeTest & { why: string[] }, n: number): Problem[] {
  const items = t.items as { h: string; c: number }[];
  return sampleIdx(r, items.length, Math.min(n, items.length)).map((i) => ({
    prompt: `Which group does this belong to?<br>${items[i].h}`, html: true, choices: t.cats!, answerIndex: items[i].c,
    solution: t.why[i] ?? `${items[i].h} — ${t.cats![items[i].c]}`,
  }));
}

function coordProblems(r: Rng, n: number): Problem[] {
  return Array.from({ length: n }, () => {
    const x = (Math.floor(r() * 20) - 10) / 2, y = (Math.floor(r() * 11) - 5) / 2;
    return { prompt: "What are the coordinates of the marked point?", graph: { fn: "none" as const, xMin: -6, xMax: 6, yMin: -3.5, yMax: 3.5, point: [x, y] as [number, number] },
      fields: [{ label: "x", answer: x, tolerance: 0 }, { label: "y", answer: y, tolerance: 0 }], answerLabel: `(${x}, ${y})`,
      solution: `Go ${x < 0 ? "left" : "right"} ${Math.abs(x)} along the x-axis and ${y < 0 ? "down" : "up"} ${Math.abs(y)}: the point is (${x}, ${y}).` };
  });
}

export const MOE_TESTS: TestDef[] = LIST.map(([key, title, format, size]): TestDef => {
  const id = "moe-" + key;
  return {
    id, title: `${title} — maths online`, intro: INTRO[format], credit: CREDIT, recall: true, // fixed quiz items
    // Puzzles: the count is the number of boards (several only for the random-pool ones).
    counts: format === "coords" ? [5, 10, 20] : key === "erkennen" || key === "termumformen" || key === "ablerkennen" ? [1, 2, 3, 5]
      : format === "match-pairs" ? [1] : [size],
    gen: async (seed, n) => {
      const r = mulberry32(seed);
      if (format === "coords") return coordProblems(r, n);
      const t = await load(id);
      if (t.format === "match-pairs") return pairProblems(r, t, n);
      if (t.format === "categorize") return catProblems(r, t, n);
      return mcProblems(r, t, n);
    },
  };
});
