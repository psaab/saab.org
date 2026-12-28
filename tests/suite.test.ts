// The generic bank-test framework (lib/suite.ts) and the suites built on it.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import { registerBank } from "../lib/legacy.js";
import { suite, kind, fixed, generator, serveRandom, serveInOrder, refs } from "../lib/suite.js";
import { mulberry32 } from "../lib/rng.js";
import { grade } from "../lib/grade.js";
import { rightInput } from "./helpers.js";

const fsLoad = (f: string) => async () => ({ default: JSON.parse(readFileSync(f, "utf8")) });
for (const b of ["mathcounts", "mathcounts157"]) registerBank(b, fsLoad(`data/banks/${b}.json`), true);
for (const s of ["calculus", "actuarial", "hsm", "elementary"])
  for (const f of readdirSync(`data/banks/${s}`)) registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

const counter = (n: number) => Array.from({ length: n }, (_, i) => generator(3, (_r, k, mode) => ({ prompt: `q${i}.${k} ${mode}`, solution: "s", answer: i, tolerance: 0 })));

test("random serving: every source once before any repeats, deterministic", () => {
  const a = serveRandom(mulberry32(5), 10, "mc", counter(10)), b = serveRandom(mulberry32(5), 10, "mc", counter(10));
  assert.deepEqual(a.map((p) => p.prompt), b.map((p) => p.prompt));
  assert.equal(new Set(a.map((p) => p.prompt.split(".")[0])).size, 10);
  const long = serveRandom(mulberry32(5), 30, "mc", counter(10));  // 3 variants each: 30 distinct
  assert.equal(new Set(long.map((p) => p.prompt)).size, 30);
});

test("in-order serving: numbered, from the chosen start, wrapping", () => {
  const p = serveInOrder(mulberry32(1), 4, "typed", counter(10), 8);
  assert.deepEqual(p.map((x) => x.prompt.split(" ").slice(0, 4).join(" ")), ["Problem 9 of 10.", "Problem 10 of 10.", "Problem 1 of 10.", "Problem 2 of 10."].map((s) => s));
  assert.ok(p[0].prompt.includes("q8."));
});

test("suite options: kind, answer, which problems — and their order", async () => {
  const t = suite({ id: "x", title: "X", kinds: [kind("A", fixed(counter(25)), "Objective A"), kind("B", fixed(counter(5)))], inOrder: { size: 25 } });
  assert.deepEqual(t.options!.map((o) => o.label), ["What kind of problems?", "Answer by", "Which problems?"]);
  assert.deepEqual(t.options![0].notes, ["Objective A", undefined]);
  assert.deepEqual(t.options![2].choices, ["Random selection", "Problems 1–10 in order", "Problems 11–20 in order", "Problems 21–25 in order"]);
  const ordered = await t.gen(3, 3, [0, 1, 2]);
  assert.ok(ordered[0].prompt.startsWith("Problem 11 of 25.") && ordered[0].prompt.includes("typed"));
  const one = suite({ id: "y", title: "Y", kinds: [kind("A", fixed(counter(5)))], answers: ["typed", "mc"], inOrder: { size: 5, block: 1, only: true } });
  assert.deepEqual(one.options!.map((o) => o.label), ["Start at problem", "Answer by"]);
});

test("forab.cgi: Any Kind and Test1 resolve to the original's 386 and 282 templates", async () => {
  // (Less the problems hidden in the web editor: data/edits/elementary.json.)
  const index = JSON.parse(readFileSync("data/banks/elementary/forabindex.json", "utf8")) as Record<string, [string, string][]>;
  const hidden = new Set((JSON.parse(readFileSync("data/edits/elementary.json", "utf8")) as { hidden: { bank: string; id: string }[] }).hidden.map((h) => `${h.bank}/${h.id}`));
  for (const [key, n] of [["anykind", 386], ["test1", 282]] as const)
    assert.equal((await refs("elementary/forabindex", key, "elementary/")()).length, n - index[key].filter(([b, id]) => hidden.has(`elementary/${b}/${id}`)).length);
});

test("elementary suite (forab): every kind in order and at random, typed and multiple choice", async () => {
  const { SUITE_TESTS } = await import("../lib/tests/suites.js");
  const t = SUITE_TESTS.find((x) => x.id === "elementary")!;
  const [kinds, answers, which] = t.options!;
  assert.equal(kinds.choices.length, 14);
  for (let k = 0; k < kinds.choices.length; k++) for (let a = 0; a < answers.choices.length; a++) for (const w of [0, 1, 2, which.choices.length - 1]) {
    const ps = await t.gen(7, 10, [k, a, w]);
    assert.equal(ps.length, 10);
    for (const p of ps) assert.ok(grade(p, rightInput(p)), `elementary ${k}.${a}.${w}: ${p.prompt.slice(0, 80)}`);
    if (w > 0) assert.ok(/^<b>Problem \d+ of \d+\.<\/b>/.test(ps[0].prompt), ps[0].prompt.slice(0, 60));
  }
  const any = await t.gen(1, 10, [12, 1, 2]);  // Any Kind, typed, problems 11–20
  assert.ok(any[0].prompt.startsWith(`<b>Problem 11 of ${(await refs("elementary/forabindex", "anykind", "elementary/")()).length}.</b>`));
  assert.ok(any.every((p) => !p.choices));
});
