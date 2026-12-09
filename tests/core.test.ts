// Framework + imported-bank tests: grading, polynomial answers, math
// rendering, vocabulary/DMV/legacy banks and every bank-backed test.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { mulberry32, parseAnswer, fracStr, sampleIdx } from "../lib/rng.js";
import { isLinearFactorization, sameExpression } from "../lib/poly.js";
import { grade, rightAnswer, repeatsAnswer } from "../lib/grade.js";
import { renderMath, renderHtmlMath } from "../lib/mathrender.js";
import { vocabTest, dmvTest, VOCAB_META, VOCAB_FILE, VOCAB_LANG, DMV_SOURCE, type DmvQ } from "../lib/banks.js";
import { toProblem, fromBank, plainText, registerBank, type BankItem } from "../lib/legacy.js";
import type { Problem } from "../lib/problem.js";
import { rightInput } from "./helpers.js";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const fsLoad = (f: string) => async () => ({ default: json(f) });
// Node can't dynamic-import JSON without attributes; serve banks from disk.
for (const [id, f] of Object.entries(VOCAB_FILE))
  { VOCAB_META[id].load = fsLoad(`data/vocab-${f}.json`); VOCAB_META[id].why = fsLoad(`data/vocab-why-${f}.json`); }
DMV_SOURCE.load = fsLoad("data/dmv.json");
DMV_SOURCE.why = fsLoad("data/dmv-why.json");
for (const b of ["mathcounts", "mathcounts157", "moe"]) registerBank(b, fsLoad(`data/banks/${b}.json`), true);
registerBank("moe-why", fsLoad("data/moe-why.json"), true);
const ENGINE_BANKS = ["calculus", "actuarial", "hsm", "elementary"].flatMap((s) => readdirSync(`data/banks/${s}`).map((f) => `${s}/${f.replace(/\.json$/, "")}`));
for (const b of ENGINE_BANKS) registerBank(b, fsLoad(`data/banks/${b}.json`), true);

test("parseAnswer", () => {
  assert.equal(parseAnswer("1 1/2"), 1.5); assert.equal(parseAnswer("-1 1/2"), -1.5);
  assert.equal(parseAnswer("x = 5"), 5); assert.equal(parseAnswer("$12"), 12); assert.equal(parseAnswer("25%"), 25);
  assert.equal(parseAnswer("−3"), -3); assert.equal(parseAnswer("nope"), null); assert.equal(fracStr(6, 4), "1 1/2");
});

test("polynomial answers", () => {
  assert.ok(isLinearFactorization("(x-2)(x-3)", "x^2-5x+6"));
  assert.ok(isLinearFactorization("(x - 3)(x − 2)", "x^2-5x+6"));
  assert.ok(isLinearFactorization("(-x+2)(-x+3)", "x^2-5x+6"));
  assert.ok(isLinearFactorization("(2x-3)(x+4)^2", "(2x-3)(x^2+8x+16)"));
  assert.ok(isLinearFactorization("(x+1)²(x-1)", "(x+1)(x+1)(x-1)"));
  assert.ok(!isLinearFactorization("x^2-5x+6", "x^2-5x+6"), "expanded form is not factored");
  assert.ok(!isLinearFactorization("(x-2)(x+3)", "x^2-5x+6"));
  assert.ok(!isLinearFactorization("(x-2)(x-3", "x^2-5x+6"));
  assert.ok(sameExpression("2(a+b)", "2a+2b"));
  assert.ok(!isLinearFactorization("(x+1)^99", "x^2-5x+6"));
  assert.ok(!sameExpression("(x+y+z+1)^10", "x+1"));
});

test("grading", () => {
  const num: Problem = { prompt: "p", solution: "s", answer: 0.75, tolerance: 0 };
  assert.ok(grade(num, { input: "3/4" })); assert.ok(grade(num, { input: ".75" })); assert.ok(!grade(num, { input: "0.7" }));
  const zero: Problem = { prompt: "p", solution: "s", answer: 0, tolerance: 0 };
  assert.ok(grade(zero, { input: "0" })); assert.ok(!grade(zero, { input: "" }));
  const multi: Problem = { prompt: "p", solution: "s", choices: ["a", "b", "c"], answerIndices: [0, 2] };
  assert.ok(grade(multi, { checked: [2, 0] })); assert.ok(!grade(multi, { checked: [0] }));
  const f: Problem = { prompt: "p", solution: "s", fields: [{ label: "x", answer: 2 }, { label: "y", answer: -1 }] };
  assert.ok(grade(f, { fields: ["2", "-1"] })); assert.ok(!grade(f, { fields: ["2", "1"] }));
});

test("math rendering: currency stays text, math becomes MathJax placeholders, HTML is escaped", () => {
  const a = renderMath("A price rises from \\$50 to \\$60.");
  assert.ok(a.includes("$50 to $60") && !a.includes("class=\"mj\""), a);
  assert.equal(renderMath("$x^2$"), '<span class="mj" data-display="0">x^2</span>');
  assert.equal(renderMath("\\(\\frac{1}{2}\\) and \\[\\int_0^1 x\\,dx\\]"),
    '<span class="mj" data-display="0">\\frac{1}{2}</span> and <span class="mj" data-display="1">\\int_0^1 x\\,dx</span>');
  assert.equal(renderMath("$a<b$"), '<span class="mj" data-display="0">a&lt;b</span>');
  assert.equal(renderMath("Pay $\\$3.45 + \\$1$ now"), 'Pay <span class="mj" data-display="0">\\$3.45 + \\$1</span> now');
  assert.ok(!renderMath("<img src=x onerror=alert(1)>").includes("<img"));
  const h = renderHtmlMath("<b>Find</b> \\(x &lt; 3\\)");
  assert.equal(h, '<b>Find</b> <span class="mj" data-display="0">x &lt; 3</span>');
});

test("sampleIdx never repeats until the bank is used up", () => {
  const s = sampleIdx(mulberry32(1), 50, 50); assert.equal(new Set(s).size, 50);
  assert.equal(sampleIdx(mulberry32(1), 3, 7).length, 7);
});

test("vocabulary: 5 distinct choices, no repeated words, tiny blocks work", () => {
  for (const id of Object.keys(VOCAB_META)) {
    const rows = json(`data/vocab-${({ "vocab-sat": "satshuffled", "vocab-toefl": "tofelshuffled" } as Record<string, string>)[id] ?? id.slice(6)}.json`);
    for (let seed = 1; seed <= 20; seed++) {
      const ps = vocabTest(mulberry32(seed), rows, 50, undefined, rows);
      assert.equal(new Set(ps.map((p) => p.prompt)).size, 50, id);
      for (const p of ps) { assert.equal(p.choices!.length, 5); assert.equal(new Set(p.choices).size, 5, `${id} dup choice`); assert.ok(grade(p, rightInput(p))); }
    }
    // last block may hold only 2 words (TOEFL 871–872): distractors come from the whole list
    const tail = rows.slice(-2), ps = vocabTest(mulberry32(3), tail, 30, undefined, rows);
    assert.equal(ps.length, 30); assert.equal(ps[0].choices!.length, 5);
    assert.ok(!JSON.stringify(rows).includes("�"), `${id}: encoding damage`);
  }
});

test("DMV: no repeats in a 40-question test, 3 choices, sign pictures exist", () => {
  const bank = json("data/dmv.json") as DmvQ[];
  assert.ok(bank.length >= 570);
  for (const q of bank) { assert.ok(!/<|myhost/.test(q.q), q.q); if (q.image) readFileSync("public" + q.image); }
  for (let seed = 1; seed <= 50; seed++) {
    const ps = dmvTest(mulberry32(seed), bank, 40);
    assert.equal(new Set(ps.map((p) => p.prompt + p.image)).size, 40);
    for (const p of ps) { assert.equal(new Set(p.choices).size, p.choices!.length); assert.ok(grade(p, rightInput(p))); }
  }
});

test("legacy banks: every stored variant is a valid problem in both modes", () => {
  assert.ok(ENGINE_BANKS.length >= 30);
  // forabindex is a list of references (tests/suite.test.ts checks it); decimals has one template.
  for (const b of ["mathcounts", "mathcounts157", ...ENGINE_BANKS.filter((x) => !x.endsWith("/forabindex"))]) {
    const items = json(`data/banks/${b}.json`) as BankItem[];
    assert.ok(items.length >= (b === "elementary/decimals" ? 1 : 4), b);
    for (const it of items) for (let k = 0; k < it.v.length; k++) {
      const one = { ...it, v: [it.v[k]] };
      for (const mode of ["mc", "typed"] as const) {
        const p = toProblem(mulberry32(k + 1), one, mode);
        assert.ok(p.prompt.length > 5 && !/<script|onerror|javascript:/i.test(p.prompt + p.solution), `${b} ${it.id}`);
        if (p.choices) assert.equal(new Set(p.choices).size, p.choices.length, `${b} ${it.id}: duplicate choices`);
        assert.ok(grade(p, rightInput(p)), `${b} ${it.id} v${k} ${mode}: right answer graded wrong`);
      }
      for (const m of it.v[k].q.matchAll(/src="([^"]+)"/g)) readFileSync("public" + m[1]);
    }
    assert.equal(fromBank(mulberry32(1), items, 10, "mc").length, 10);  // repeats when the bank is smaller
  }
});

test("every maths online question explains its answer (data/moe-why.json)", async () => {
  const bank = json("data/banks/moe.json") as { id: string; format: string; items?: unknown[]; pairs?: unknown[] }[], why = json("data/moe-why.json") as Record<string, string[]>;
  const { MOE_TESTS } = await import("../lib/tests/moe.js");
  for (const t of bank) {
    if (t.pairs) {
      assert.equal(why[t.id]?.length, t.pairs.length, `${t.id}: ${why[t.id]?.length} explanations for ${t.pairs.length} pairs`);
      for (const p of await MOE_TESTS.find((x) => x.id === t.id)!.gen(3, t.id === "moe-termumformen" ? 3 : 1, []))
        assert.equal(p.board?.why?.length, p.board?.left.length, `${t.id}: a board without explanations`);
      continue;
    }
    if (!t.items) { assert.ok(!why[t.id], `${t.id} has no items to explain`); continue; }
    assert.equal(why[t.id]?.length, t.items.length, `${t.id}: ${why[t.id]?.length} explanations for ${t.items.length} items`);
    for (const [i, w] of why[t.id].entries()) assert.ok(w.trim().length > 20 && !/<script|on\w+=/i.test(w), `${t.id}[${i}]`);
    for (const p of await MOE_TESTS.find((x) => x.id === t.id)!.gen(1, 20, []))
      assert.ok(!repeatsAnswer(p.solution, rightAnswer(p)), `${t.id}: the solution only restates the answer: ${p.solution}`);
  }
  for (const id of Object.keys(why)) assert.ok(id === "_about" || bank.some((t) => t.id === id), `moe-why: unknown test ${id}`);
});

test("every DMV question explains its answer (data/dmv-why.json)", async () => {
  const bank = json("data/dmv.json") as DmvQ[], why = (json("data/dmv-why.json") as { why: string[] }).why;
  assert.equal(why.length, bank.length, "one explanation per question, in the same order");
  for (const [i, w] of why.entries()) assert.ok(w.trim().length > 30 && !/[<$]/.test(w), `dmv-why[${i}]`);
  const { loadDmv } = await import("../lib/banks.js");
  for (const p of dmvTest(mulberry32(7), await loadDmv(), 40)) assert.ok(!repeatsAnswer(p.solution, rightAnswer(p)), p.solution);
});

test("every vocabulary row explains its meaning (data/vocab-why-*.json)", async () => {
  const { loadVocab } = await import("../lib/banks.js");
  for (const [id, f] of Object.entries(VOCAB_FILE)) {
    const rows = json(`data/vocab-${f}.json`) as string[][], why = (json(`data/vocab-why-${f}.json`) as { why: string[] }).why;
    assert.equal(why.length, rows.length, `${id}: one explanation per row, in the same order`);
    assert.equal(new Set(rows.map((r) => r.join("\t"))).size, rows.length, `${id}: duplicate rows`);
    for (const [i, w] of why.entries()) assert.ok(w.trim().length >= 15 && w.length <= 300 && !/[<>$\\\n]/.test(w), `${id} why[${i}]`);
    const loaded = await loadVocab(id);
    for (const p of vocabTest(mulberry32(5), loaded, 40, VOCAB_LANG[id], loaded)) assert.ok(!repeatsAnswer(p.solution, rightAnswer(p)), p.solution);
  }
});

test("bank-backed tests generate valid, deterministic problems", async () => {
  const { BANK_TESTS } = await import("../lib/tests/banks.js");
  const { SUITE_TESTS } = await import("../lib/tests/suites.js");
  const { MOE_TESTS } = await import("../lib/tests/moe.js");
  assert.equal(MOE_TESTS.length, 28);
  for (const t of [...BANK_TESTS, ...SUITE_TESTS, ...MOE_TESTS]) {
    const combos: number[][] = [[]];
    for (const g of t.options ?? []) combos.splice(0, combos.length, ...combos.flatMap((c) => g.choices.slice(0, 12).map((_, i) => [...c, i])));
    for (const o of combos.slice(0, 40)) for (const seed of [1, 2, 3]) {
      const n = t.counts?.[0] ?? 10;
      const a = await t.gen(seed, n, o), b = await t.gen(seed, n, o);
      assert.deepEqual(a.map((p) => p.prompt), b.map((p) => p.prompt), `${t.id} not deterministic`);
      for (const p of a) {
        assert.ok(p.prompt && p.solution, `${t.id}: empty`);
        assert.ok(!/undefined|NaN/.test(p.prompt), `${t.id}: ${p.prompt}`);
        if (p.choices) assert.equal(new Set(p.choices).size, p.choices.length, `${t.id} dup choices: ${p.choices}`);
        assert.ok(grade(p, rightInput(p)), `${t.id} ${o}: right answer graded wrong: ${p.prompt.slice(0, 80)}`);
      }
    }
  }
});

test("every home-page entry has a runnable test, and vice versa", async () => {
  const { CATALOG } = await import("../lib/catalog.js");
  const { TESTS } = await import("../lib/registry.js");
  const special = new Set(["custom-vocab", "custom-set", "addition-table", "multiplication-table"]);
  const ids = CATALOG.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate catalog id");
  for (const id of ids) assert.ok(TESTS[id] || special.has(id), `catalog entry ${id} has no test`);
  for (const id of Object.keys(TESTS)) assert.ok(ids.includes(id), `test ${id} is not on the home page`);
});

// Every formula a test shows goes through the same path as the page
// (renderMath / renderHtmlMath -> <span class="mj">) and must parse in
// MathJax 4. Undefined macros are errors here (the page would draw them red).
// Uses TeX -> MathML (same TeX parser & error handling, ~10x faster than SVG).
test("every test's math is valid LaTeX for MathJax", async () => {
  const MathJax = await require("mathjax").init({
    loader: { load: ["input/tex"] },
    tex: { packages: { "[-]": ["noundefined"] }, formatError: (_: unknown, err: Error) => { throw err; } },
  });
  const { TESTS } = await import("../lib/registry.js");
  const SPAN = /<span class="mj" data-display="([01])">([\s\S]*?)<\/span>/g;
  const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const seen = new Map<string, string | null>(), bad: string[] = [];
  let formulas = 0;
  for (const t of Object.values(TESTS)) {
    const combos: number[][] = [[]];
    for (const g of t.options ?? []) combos.splice(0, combos.length, ...combos.flatMap((c) => g.choices.slice(0, 12).map((_, i) => [...c, i])));
    for (const o of combos.slice(0, 40)) for (const seed of [1, 2]) {
      for (const p of await t.gen(seed, Math.max(...(t.counts ?? [10])), o)) {
        const texts = [p.prompt, p.solution, p.hint, p.answerLabel, ...(p.choices ?? []), ...(p.fields ?? []).map((f) => f.label)];
        for (const s of texts) {
          if (!s) continue;
          for (const m of (p.html ? renderHtmlMath(s) : renderMath(s)).matchAll(SPAN)) {
            const key = m[1] + unesc(m[2]);
            if (!seen.has(key)) {
              formulas++;
              try { await MathJax.tex2mmlPromise(unesc(m[2]), { display: m[1] === "1" }); seen.set(key, null); }
              catch (e) { seen.set(key, (e as Error).message); bad.push(`${t.id}: ${(e as Error).message} in ${unesc(m[2]).slice(0, 100)}`); }
            }
          }
        }
      }
    }
  }
  assert.ok(formulas > 1000, `only ${formulas} formulas checked`);
  assert.deepEqual([...new Set(bad)].slice(0, 20), []);
});
