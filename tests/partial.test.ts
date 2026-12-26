// Partial credit: match-pairs boards (maths online puzzles) score the
// fraction of pairs right; the factor drill scores per factor.
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { grade, score, boardMarks, answered, fmtScore } from "../lib/grade.js";
import { registerBank } from "../lib/legacy.js";
import { mulberry32 } from "../lib/rng.js";
import { makeFactorProblem } from "../lib/tests/drills/factor.js";
import type { Problem } from "../lib/problem.js";

registerBank("moe", async () => ({ default: JSON.parse(readFileSync("data/banks/moe.json", "utf8")) }), true);
registerBank("moe-why", async () => ({ default: JSON.parse(readFileSync("data/moe-why.json", "utf8")) }), true);
const PUZZLES = ["duv", "mengendefs", "termumformen", "zeinsetzen", "polynome", "erkennen", "ablerkennen"].map((k) => "moe-" + k);
const POOL: Record<string, number> = { "moe-termumformen": 7, "moe-erkennen": 6, "moe-ablerkennen": 4 };

test("puzzles are boards: right sizes, deterministic, no pair repeated across boards", async () => {
  const { MOE_TESTS } = await import("../lib/tests/moe.js");
  const bank = JSON.parse(readFileSync("data/banks/moe.json", "utf8")) as { id: string; pairs?: unknown[] }[];
  for (const id of PUZZLES) {
    const t = MOE_TESTS.find((x) => x.id === id)!;
    const poolSize = bank.find((b) => b.id === id)!.pairs!.length;
    for (const n of t.counts!) for (let seed = 1; seed <= 30; seed++) {
      const a = await t.gen(seed, n, []), b = await t.gen(seed, n, []);
      assert.equal(a.length, n, id);
      assert.deepEqual(a.map((p) => p.board), b.map((p) => p.board), `${id} not deterministic`);
      const lefts: string[] = [];
      for (const p of a) {
        const bd = p.board!;
        assert.ok(bd, `${id}: not a board`);
        assert.equal(bd.left.length, POOL[id] ?? poolSize, id);
        assert.equal(bd.right.length, bd.left.length);
        assert.deepEqual([...bd.match].sort((x, y) => x - y), bd.left.map((_, i) => i), `${id}: match is not a permutation`);
        assert.equal(score(p, { pairs: bd.match }), 1);
        assert.ok(grade(p, { pairs: bd.match }));
        lefts.push(...bd.left);
      }
      if (POOL[id] && id !== "moe-termumformen") assert.equal(new Set(lefts).size, lefts.length, `${id}: a pair repeats across boards`);
    }
    if (!POOL[id]) assert.deepEqual(t.counts, [1], id);
  }
  // termumformen: the variable letter is drawn per board
  const tt = MOE_TESTS.find((x) => x.id === "moe-termumformen")!;
  const letter = async (s: number) => (await tt.gen(s, 1, []))[0].board!.left.join().replace(/\\text\{[^}]*\}|\\[a-zA-Z]+/g, "").match(/[a-z]/)?.[0];
  const letters = new Set(await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(letter)));
  assert.ok(letters.size > 1, "variable letter never changes");
});

test("board scoring: fraction of pairs, half right = 0.5, blanks not answered", () => {
  const p: Problem = { prompt: "p", solution: "s", board: { left: ["a", "b", "c", "d"], right: ["D", "B", "A", "C"], match: [2, 1, 3, 0] } };
  assert.equal(score(p, { pairs: [2, 1, 3, 0] }), 1);
  assert.equal(score(p, { pairs: [2, 1, 0, 3] }), 0.5); // c and d swapped
  assert.ok(!grade(p, { pairs: [2, 1, 0, 3] }));
  assert.deepEqual(boardMarks(p, { pairs: [2, 1, 0, 3] }), [true, true, false, false]);
  assert.equal(score(p, { pairs: [0, 2, 1, 3] }), 0);
  assert.ok(!answered(p, { pairs: [2, 1, null, 0] }));
  assert.ok(answered(p, { pairs: [2, 1, 3, 0] }));
  // identical tiles are interchangeable
  const dup: Problem = { prompt: "p", solution: "s", board: { left: ["a", "b"], right: ["X", "X "], match: [0, 1] } };
  assert.equal(score(dup, { pairs: [1, 0] }), 1);
});

test("a real puzzle board scores 0.5 when half the pairs are swapped", async () => {
  const { MOE_TESTS } = await import("../lib/tests/moe.js");
  const [p] = await MOE_TESTS.find((x) => x.id === "moe-ablerkennen")!.gen(42, 1, []);
  const m = p.board!.match, half = [m[1], m[0], m[2], m[3]];
  assert.equal(score(p, { pairs: half }), 0.5);
});

test("factor drill: per-factor credit, as the original (n − hints) / n", () => {
  for (let seed = 1; seed <= 40; seed++) for (let deg = 0; deg < 4; deg++) {
    const p = makeFactorProblem(mulberry32(seed), seed % 2, deg, 2), n = deg + 2;
    assert.ok(p.creditByTries && p.tries === n);
    const right = { input: p.answerLabel! };
    assert.equal(score(p, right, 1), 1);
    for (let k = 1; k < n; k++) assert.equal(score(p, right, k + 1), (n - k) / n);
    assert.equal(score(p, { input: "999" }, n), 0);
  }
  // degree 2, right after one hint: 0.5
  const p = makeFactorProblem(mulberry32(9), 0, 0, 0);
  assert.equal(score(p, { input: p.answerLabel! }, 2), 0.5);
});

test("other problems keep 0/1 scoring; scores format for display", () => {
  const mc: Problem = { prompt: "p", solution: "s", choices: ["a", "b"], answerIndex: 1, tries: 3 };
  assert.equal(score(mc, { picked: 1 }, 2), 1);
  assert.equal(score(mc, { picked: 0 }), 0);
  assert.equal(fmtScore(7.5), "7.5"); assert.equal(fmtScore(2 / 3), "0.67"); assert.equal(fmtScore(10), "10");
  assert.equal(fmtScore(0.1 + 0.2), "0.3");
});
