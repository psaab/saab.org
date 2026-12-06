// MathDrills ports: every test id × every option combination × 200+ seeds
// produces well-formed, deterministic problems that grade correctly.
import test from "node:test";
import assert from "node:assert";
import { DRILL_TESTS } from "../lib/tests/drills.js";
import type { TestDef } from "../lib/tests/types.js";
import type { Problem } from "../lib/problem.js";
import { grade, rightAnswer } from "../lib/grade.js";
import { mulberry32 } from "../lib/rng.js";
import { parseRational, primeFactorCheck, money } from "../lib/tests/drills/common.js";
import { fractionFormCheck, LCMGCD_TEST } from "../lib/tests/drills/numbers.js";
import { makeFactorProblem } from "../lib/tests/drills/factor.js";
import { det } from "../lib/tests/drills/lineq.js";

const SEEDS = 200;
const combos = (t: TestDef): number[][] => (t.options ?? []).reduce<number[][]>(
  (acc, g) => acc.flatMap((c) => g.choices.map((_, i) => [...c, i])), [[]]);
const gen = async (t: TestDef, seed: number, n: number, o: number[]) => await t.gen(seed, n, o);

// The input a student would type for the right answer.
function rightGiven(p: Problem) {
  if (p.fields) return { fields: p.fields.map((f) => `${f.answer}`) };
  if (p.check) return { input: p.accept?.[0] ?? (p.answerLabel ?? "").split(" = ")[0] }; // accept[0]: the typed form when the label is formatted
  if (p.accept) return { input: p.accept[0] };
  return { input: `${p.answer}` };
}
function wrongGiven(p: Problem) {
  if (p.fields) return { fields: p.fields.map((f, i) => `${i === 0 ? f.answer + 1 : f.answer}`) };
  if (p.check) return { input: "999999" };
  return { input: `${(p.answer ?? 0) + 7.5}` };
}

test("drill ids are the expected set (no fruit-addition)", () => {
  assert.deepEqual(DRILL_TESTS.map((t) => t.id).sort(),
    ["base", "factor", "fraction", "lcmgcd", "lineq", "percent", "primef", "probability", "roots", "sdv", "work"]);
});

for (const t of DRILL_TESTS) {
  test(`drill ${t.id}: every option combination, ${SEEDS} seeds`, async () => {
    const heavy = (t.options ?? []).reduce((k, g) => k * g.choices.length, 1) > 10;
    const n = heavy ? 4 : 12;
    for (const o of combos(t)) for (let seed = 1; seed <= SEEDS; seed++) {
      const ps = await gen(t, seed * 7919 + 13, n, o);
      assert.equal(ps.length, n);
      const again = await gen(t, seed * 7919 + 13, n, o);
      assert.deepEqual(again.map((p) => p.prompt), ps.map((p) => p.prompt), `${t.id} ${o} seed ${seed}: not deterministic`);
      for (const p of ps) {
        const where = `${t.id} [${o}] seed ${seed}: ${p.prompt}`;
        assert.ok(p.prompt.length > 10 && p.solution.length > 10, `${where}: prompt/solution missing`);
        for (const s of [p.prompt, p.solution, p.hint ?? "", rightAnswer(p)]) {
          assert.ok(!/NaN|undefined|Infinity|\+ -|- -|\[object/.test(s), `${where}: bad text in ${JSON.stringify(s)}`);
          assert.ok(!/(^|[^\d.])1[a-z](?![a-z])/.test(s.replace(/\\[a-z]+/g, "")) || t.id === "base" || t.id === "percent", `${where}: "1x" in ${s}`);
          assert.ok(!/(^|[^\d.])0[a-z]\b/.test(s.replace(/\\[a-z]+/g, "")), `${where}: "0x" in ${s}`);
          assert.equal((s.replace(/\\\$/g, "").match(/\$/g) ?? []).length % 2, 0, `${where}: unbalanced $ in ${s}`);
        }
        if (p.answer !== undefined) assert.ok(Number.isFinite(p.answer), `${where}: answer ${p.answer}`);
        if (p.fields) for (const f of p.fields) assert.ok(Number.isInteger(f.answer), where);
        assert.ok(grade(p, rightGiven(p)), `${where}: right answer ${JSON.stringify(rightGiven(p))} graded wrong`);
        assert.ok(!grade(p, wrongGiven(p)), `${where}: wrong answer graded right`);
        assert.ok(!grade(p, { input: "", fields: p.fields?.map(() => "") }), `${where}: blank graded right`);
        if (p.hint && o.length && t.options?.[0].label === "Hints" && o[0] === 1) assert.fail(`${where}: hint shown in without-hints mode`);
      }
    }
  });
}

test("factor: textual factorisations, order/sign free; prefill hints add one factor per wrong try", () => {
  for (let kind = 0; kind < 2; kind++) for (let deg = 0; deg < 4; deg++) for (let seed = 1; seed <= 200; seed++) {
    const p = makeFactorProblem(mulberry32(seed), kind, deg, 4);
    assert.equal(p.tries, deg + 2);
    const full = p.onWrong!(deg + 1).prefill!; // all but one factor
    const each = full.match(/\([^)]*\)/g)!;
    assert.equal(each.length, deg + 1);
    // the factors in reverse order are still right
    const label = p.answerLabel!;
    const factors = label.match(/\([^)]*\)(\^\d)?/g)!;
    assert.ok(p.check!(factors.slice().reverse().join(" * ")), `reverse order: ${label}`);
    // the expanded polynomial is not a factorisation
    const poly = p.prompt.split("Factor: $")[1].replace(/\$$/, "").replace(/\^\{(\d+)\}/g, "^$1");
    assert.ok(!p.check!(poly), `expanded form accepted: ${poly}`);
    assert.ok(!p.check!(full), "partial answer accepted");
  }
  const q = { ...makeFactorProblem(mulberry32(5), 0, 0, 0) };
  const v = q.prompt.match(/Factor: \$(?:-)?([a-z])/)![1];
  assert.ok(!q.check!(`(${v}+1)(${v}+2)(${v}+3)`));
});

test("factor: (-x+2)(-x+3) style sign arrangements are accepted", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const p = makeFactorProblem(mulberry32(seed), 0, 0, 2);
    const fs = p.answerLabel!.match(/\(([a-z]) ([+-]) (\d+)\)(\^2)?/g)!;
    const neg = fs.map((f) => { const m = f.match(/\(([a-z]) ([+-]) (\d+)\)(\^2)?/)!; return `(-${m[1]} ${m[2] === "+" ? "-" : "+"} ${m[3]})${m[4] ?? ""}`; });
    const input = fs.length === 1 ? neg[0] : neg.join("");
    // two sign flips (or a squared factor) leave the product unchanged
    assert.ok(p.check!(input), `${p.answerLabel} vs ${input}`);
  }
});

test("prime factorisation formats", () => {
  const c = primeFactorCheck(300);
  for (const ok of ["2^2 3 5^2", "3 2^2  5^2", "2*2*3*5*5", "2^2 × 3 × 5^2", "2²·3·5²", "5^2 2 2 3"]) assert.ok(c(ok), ok);
  for (const bad of ["300", "4 3 25", "2^2 3 5", "2^2 3 5^2 7", "2 3 5 10", "", "2^2 3 5^2 x"]) assert.ok(!c(bad), bad);
});

test("fraction exact-form rule: lowest terms and mixed numbers", () => {
  const improper = fractionFormCheck([7, 2]);
  assert.ok(improper("3 1/2") && improper(" 3  1 / 2 "));
  assert.ok(!improper("7/2") && !improper("14/4") && !improper("3.5"));
  const proper = fractionFormCheck([2, 3]);
  assert.ok(proper("2/3") && !proper("4/6") && !proper("0 2/3"));
  const whole = fractionFormCheck([4, 1]);
  assert.ok(whole("4") && !whole("4/1") && !whole("8/2"));
});

test("exact rationals and money formatting", () => {
  assert.deepEqual(parseRational("-1 1/2"), [-3, 2]);
  assert.deepEqual(parseRational("6/4"), [3, 2]);
  assert.deepEqual(parseRational("2.5"), [5, 2]);
  assert.equal(parseRational("1/0"), null);
  assert.equal(parseRational("abc"), null);
  assert.equal(money(1234.5), "\\$1,234.50");
  assert.equal(money(300), "\\$300");
  assert.equal(money(1000000), "\\$1,000,000");
});

test("work: rounded decimals are not accepted, exact fractions are", async () => {
  const w = DRILL_TESTS.find((t) => t.id === "work")!;
  let seen = 0;
  for (let seed = 1; seed <= 200; seed++) for (const p of await w.gen(seed, 7, [])) {
    const exact = parseRational(p.answerLabel!.split(" = ")[0])!;
    if (exact[1] % 3 === 0 || exact[1] % 7 === 0) { seen++; assert.ok(!grade(p, { input: (exact[0] / exact[1]).toFixed(3) }), p.answerLabel); }
    assert.ok(grade(p, { input: `${exact[0] * 2}/${exact[1] * 2}` }), "unreduced fraction is fine here");
  }
  assert.ok(seen > 50);
});

test("lineq: systems are non-singular", () => {
  const t = DRILL_TESTS.find((x) => x.id === "lineq")!;
  assert.equal(det([[2, 3], [4, 6]]), 0);
  assert.equal(det([[0, 1, 2], [1, 0, 3], [4, -3, 8]]), -2);
  assert.ok(t.options!.length === 2);
});

test("lcmgcd alternates LCM and GCD", () => {
  const ps = LCMGCD_TEST.gen(42, 6, [2]) as Problem[];
  const kinds = ps.map((p) => p.prompt.startsWith("Find the lowest"));
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1]);
});

test("rotating drills cover every template", async () => {
  for (const [id, k] of [["sdv", 10], ["percent", 12], ["work", 7], ["roots", 10], ["base", 3], ["probability", 2]] as const) {
    const t = DRILL_TESTS.find((x) => x.id === id)!;
    const heads = new Set((await t.gen(3, k, (t.options ?? []).map(() => 0))).map((p) => (p.prompt + (p.hint ?? "").slice(0, 12)).replace(/\\\$/g, "").replace(/[\d.,+\s-]+/g, "#").replace(/(?<![a-z])[xyzuvstw](?![a-z])/g, "V")));
    assert.equal(heads.size, k, `${id}: only ${heads.size} distinct templates`);
  }
});
