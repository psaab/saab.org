// Place-the-point answers (Problem.plot, lib/grade.ts) and the Coordinate
// Plane test (lib/tests/coordinates.ts).
import test from "node:test";
import assert from "node:assert";
import "./helpers.js";
import { rightInput } from "./helpers.js";
import { grade, answered, givenAnswer, rightAnswer, score } from "../lib/grade.js";
import { graphValue } from "../lib/graph.js";
import { COORDINATE_TESTS, KINDS } from "../lib/tests/coordinates.js";
import type { Problem } from "../lib/problem.js";

const t = COORDINATE_TESTS[0];

test("plot grading: exact on the snapped grid, tolerance when set, blank is not an answer", () => {
  const p: Problem = { prompt: "", solution: "", plot: { spec: { fn: "none", xMin: -7, xMax: 7, yMin: -7, yMax: 7 }, target: [3, -2] } };
  assert.ok(grade(p, { point: [3, -2] }));
  assert.ok(!grade(p, { point: [-2, 3] }), "swapped coordinates");
  assert.ok(!grade(p, { point: [3, 2] }));
  assert.ok(!grade(p, {}) && !answered(p, {}) && !answered(p, { point: null }));
  assert.ok(answered(p, { point: [0, 0] }));
  assert.equal(score(p, { point: [3, -2] }), 1);
  assert.equal(rightAnswer(p), "$(3, -2)$");
  assert.equal(givenAnswer(p, { point: [-1, 4] }), "(−1, 4)");
  assert.equal(givenAnswer(p, {}), "(nothing)");
  const loose: Problem = { ...p, plot: { ...p.plot!, tol: 0.25 } };
  assert.ok(grade(loose, { point: [3.2, -2.2] }) && !grade(loose, { point: [3.5, -2] }));
});

test("coordinate-plot: every kind, deterministic, no repeats, right answers grade right, targets on the grid", async () => {
  assert.equal(t.options![0].choices.length, KINDS.length + 1);
  for (let k = 0; k <= KINDS.length; k++) for (let seed = 1; seed <= 60; seed++) {
    const ps = await t.gen(seed * 7919 + 3, 20, [k]);
    assert.equal(ps.length, 20);
    assert.deepEqual((await t.gen(seed * 7919 + 3, 20, [k])).map((p) => p.prompt), ps.map((p) => p.prompt), "deterministic");
    assert.equal(new Set(ps.map((p) => p.prompt)).size, 20, `kind ${k} seed ${seed}: repeated problem`);
    for (const p of ps) {
      const pl = p.plot!;
      assert.ok(pl, "every problem is a plot problem");
      assert.ok(k === KINDS.length ? KINDS.includes(p.skill as typeof KINDS[number]) : p.skill === KINDS[k], "skill = kind");
      const [x, y] = pl.target;
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= pl.spec.xMin && x <= pl.spec.xMax && y >= pl.spec.yMin && y <= pl.spec.yMax, "target on the grid");
      assert.ok(grade(p, rightInput(p)), `${p.prompt}: right answer graded wrong`);
      assert.ok(!grade(p, { point: [x + 1, y] }) && !grade(p, { point: [y === x ? x - 1 : y, x] }), "wrong graded right");
      if (pl.spec.fn === "line") assert.equal(graphValue(pl.spec, x), y, "the point is on the drawn line");
      if (pl.spec.point) {
        const [px, py] = pl.spec.point;
        assert.ok((x === px && y === -py) || (x === -px && y === py), "a reflection of the marked point");
      }
      assert.ok(!/\b-\s*-|\+ -/.test(p.prompt + p.solution), `sign typo: ${p.solution}`);
    }
  }
});
