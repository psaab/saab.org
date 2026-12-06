// Real generator invariants: every suite, across many seeds, must produce
// well-formed problems (finite answers, valid MC index, worked solutions).
import test from "node:test";
import assert from "node:assert";
import { SUITES } from "../lib/generators.js";
import { mulberry32, parseAnswer, fracStr } from "../lib/rng.js";

test("rng helpers", () => {
  assert.equal(parseAnswer("1 1/2"), 1.5);
  assert.equal(parseAnswer("3/4"), 0.75);
  assert.equal(parseAnswer("nope"), null);
  assert.equal(fracStr(6, 4), "1 1/2");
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
