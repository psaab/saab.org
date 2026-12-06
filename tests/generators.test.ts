// Real generator invariants: every suite, across many seeds, must produce
// well-formed problems (finite answers, valid MC index, worked solutions).
import test from "node:test";
import assert from "node:assert";
import { SUITES, CALC_KINDS, makeCalcProblem } from "../lib/generators.js";
import { MOE_TESTS } from "../lib/moe.js";
import { mulberry32, parseAnswer, fracStr } from "../lib/rng.js";
import { readFileSync } from "node:fs";

test("imported banks have expected sizes", () => {
  const dmv = JSON.parse(readFileSync("data/dmv.json", "utf8"));
  assert.equal(dmv.length, 607);
  for (const [f, n] of [["vocab-satshuffled.json", 3457], ["vocab-tofelshuffled.json", 872], ["vocab-french.json", 2256], ["vocab-spanish.json", 2256], ["vocab-german.json", 2256]] as const)
    assert.equal(JSON.parse(readFileSync("data/" + f, "utf8")).length, n, f);
  for (const q of dmv) { assert.ok(q.q && q.correct && q.wrong.length >= 2); }
});

test("rng helpers", () => {
  assert.equal(parseAnswer("1 1/2"), 1.5);
  assert.equal(parseAnswer("3/4"), 0.75);
  assert.equal(parseAnswer("nope"), null);
  assert.equal(fracStr(6, 4), "1 1/2");
});

test("maths-online tests produce valid problems", () => {
  assert.equal(MOE_TESTS.length, 28);
  for (const m of MOE_TESTS) for (let seed = 1; seed <= 120; seed++) {
    const p = m.gen(mulberry32(seed * 31 + 7));
    assert.ok(p.prompt.length > 3 && p.solution.length > 3, `${m.id} seed ${seed}`);
    if (p.choices) { assert.ok(p.answerIndex! >= 0 && p.answerIndex! < p.choices.length, m.id); assert.equal(new Set(p.choices).size, p.choices.length, `${m.id}: dup choices`); }
    else assert.ok(Number.isFinite(p.answer), `${m.id} seed ${seed}`);
  }
});

test("calculus: every one of the 13 kinds produces valid problems (incl. graphs)", () => {
  assert.equal(CALC_KINDS.length, 13);
  let graphed = 0;
  for (let kind = 0; kind < 13; kind++) for (let seed = 1; seed <= 200; seed++) {
    const p = makeCalcProblem(mulberry32(seed * 131 + kind), kind);
    assert.ok(p.prompt.includes(CALC_KINDS[kind]), `kind ${kind} tag`);
    if (p.graph) graphed++;
    if (p.choices) { assert.ok(p.answerIndex! >= 0 && p.answerIndex! < p.choices.length); assert.equal(new Set(p.choices).size, p.choices.length, `kind ${kind} dup`); }
    else assert.ok(Number.isFinite(p.answer), `kind ${kind} seed ${seed}`);
  }
  assert.ok(graphed > 200, `expected many graph problems, got ${graphed}`);
});

for (const [id, suite] of Object.entries(SUITES)) {
  test(`suite ${id} produces valid problems`, () => {
    for (let seed = 1; seed <= 300; seed++) {
      const p = suite.gen(mulberry32(seed * 7919));
      assert.ok(p.prompt.length > 3, `${id} seed ${seed}: empty prompt`);
      assert.ok(p.solution.length > 3, `${id} seed ${seed}: no solution`);
      if (p.choices) {
        assert.ok(p.choices.length >= 3 && p.choices.length <= 5, `${id}: choice count`);
        assert.ok(p.answerIndex! >= 0 && p.answerIndex! < p.choices.length, `${id}: bad index`);
        assert.equal(new Set(p.choices).size, p.choices.length, `${id} seed ${seed}: duplicate choices`);
      } else {
        assert.ok(Number.isFinite(p.answer), `${id} seed ${seed}: non-finite answer ${p.answer}`);
      }
    }
  });
}
