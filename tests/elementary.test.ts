// The elementary one-topic drills (lib/tests/elementary): every option
// combination × many seeds gives well-formed, deterministic problems with no
// repeats, and the right answer is graded right.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { ELEMENTARY_DRILLS } from "../lib/tests/elementary/index.js";
import { BANKED_TESTS } from "../lib/tests/elementary/banked.js";
import { longDivisionWork } from "../lib/tests/elementary/division.js";
import type { TestDef } from "../lib/tests/types.js";
import type { Problem } from "../lib/problem.js";
import { grade, rightAnswer } from "../lib/grade.js";
import { registerBank, plainText } from "../lib/legacy.js";

for (const f of readdirSync("data/banks/elementary"))
  registerBank(`elementary/${f.replace(/\.json$/, "")}`, async () => ({ default: JSON.parse(readFileSync(`data/banks/elementary/${f}`, "utf8")) }), true);

const combos = (t: TestDef): number[][] => (t.options ?? []).reduce<number[][]>((acc, g) => acc.flatMap((c) => g.choices.map((_, i) => [...c, i])), [[]]);
function rightInput(p: Problem) {
  if (p.choices) return { picked: p.answerIndex };
  if (p.check) return { input: plainText(p.answerLabel ?? p.accept?.[0] ?? "").replace(/^\$|\$$/g, "").replace(/\^\{(\d+)\}/g, "^$1").replace(/\\times/g, " ") };
  return { input: String(p.answer) };
}
const GENERATED = new Set(ELEMENTARY_DRILLS.filter((t) => !BANKED_TESTS.includes(t)).map((t) => t.id));

test("16 drills, distinct ids", () => {
  assert.equal(ELEMENTARY_DRILLS.length, 16);
  assert.equal(new Set(ELEMENTARY_DRILLS.map((t) => t.id)).size, 16);
});

for (const t of ELEMENTARY_DRILLS) {
  test(`elementary drill ${t.id}: every option, many seeds`, async () => {
    const seeds = GENERATED.has(t.id) ? 150 : 25;
    for (const o of combos(t)) for (let seed = 1; seed <= seeds; seed++) {
      const n = 15, ps = await t.gen(seed * 7919 + 3, n, o), again = await t.gen(seed * 7919 + 3, n, o);
      assert.equal(ps.length, n);
      assert.deepEqual(again.map((p) => p.prompt + p.image + p.choices), ps.map((p) => p.prompt + p.image + p.choices), `${t.id} [${o}] seed ${seed}: not deterministic`);
      if (GENERATED.has(t.id)) assert.equal(new Set(ps.map((p) => p.prompt + p.image)).size, n, `${t.id} [${o}] seed ${seed}: repeated question`);
      for (const p of ps) {
        const where = `${t.id} [${o}] seed ${seed}: ${p.prompt.slice(0, 90)}`;
        assert.ok(p.prompt && p.solution.length > 10, `${where}: empty`);
        for (const s of [p.prompt, p.solution, p.hint ?? "", rightAnswer(p), ...(p.choices ?? [])])
          assert.ok(!/NaN|undefined|Infinity|\[object|-\d+ \\text\{ h/.test(s), `${where}: bad text ${s}`);
        if (!p.html) for (const s of [p.prompt, p.solution, p.hint ?? "", ...(p.choices ?? [])])
          assert.equal((s.replace(/\\\$/g, "").match(/\$/g) ?? []).length % 2, 0, `${where}: unbalanced $ in ${s}`);
        if (p.choices) {
          assert.ok(p.choices.length >= 3, `${where}: ${p.choices.length} choices`);
          assert.equal(new Set(p.choices).size, p.choices.length, `${where}: duplicate choices ${p.choices}`);
        }
        if (p.image) assert.ok(p.image.startsWith("data:image/svg+xml,") && decodeURIComponent(p.image).includes("</svg>"), where);
        assert.ok(grade(p, rightInput(p)), `${where}: right answer graded wrong (${JSON.stringify(rightInput(p))})`);
        if (!p.choices) assert.ok(!grade(p, { input: "98765" }), `${where}: wrong answer graded right`);
      }
    }
  });
}

test("long division layout", () => {
  const { steps, layout } = longDivisionWork(637, 6);
  assert.equal(steps.length, 3);
  assert.ok(steps[0].startsWith("Divide $6$ by $6$: it goes $1$ time,") && steps[1].includes("Divide $3$ by $6$: it goes $0$ times") && steps[2].includes("Divide $37$ by $6$: it goes $6$ times"), steps.join("\n"));
  assert.ok(layout.includes("106") && layout.includes("\\overline{)\\,637}"));
  assert.equal(longDivisionWork(851, 10).steps.length, 2); // 85 then 51
});
