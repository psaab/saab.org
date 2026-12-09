// "Practice your own problem set" (lib/customset.ts): spreadsheets and canned JSON load, bad rows
// are skipped with a reason, every problem grades right, runs are seeded, and share links
// round-trip and reject damaged or hostile input.
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";
import { rightInput } from "./helpers.js";
import { grade } from "../lib/grade.js";
import { mulberry32 } from "../lib/rng.js";
import { SAMPLE_CSV, SET_OPTIONS, decodeSet, encodeSet, loadSet, setProblems, type Loaded } from "../lib/customset.js";

const ok = (x: Loaded | { error: string }): Loaded => { assert.ok(!("error" in x), "error" in x ? x.error : ""); return x as Loaded; };

test("custom sets: the sample spreadsheet loads whole, and every problem grades right in every setup", () => {
  const s = ok(loadSet(SAMPLE_CSV, "Sample"));
  assert.deepEqual(s.skipped, []);
  assert.equal(s.set.items.length, 6);
  for (let a = 0; a < 3; a++) for (let v = 0; v < 2; v++) for (const order of [0, 1]) for (const seed of [1, 2, 3]) {
    const ps = setProblems(s.set, mulberry32(seed), 10, [order, a, v]);
    assert.equal(ps.length, 6);
    for (const p of ps) assert.ok(grade(p, rightInput(p)), `${p.prompt} (${order}.${a}.${v})`);
    assert.deepEqual(setProblems(s.set, mulberry32(seed), 10, [order, a, v]).map((p) => p.prompt), ps.map((p) => p.prompt), "seeded");
  }
  assert.deepEqual(setProblems(s.set, mulberry32(5), 3, [1, 0, 0]).map((p) => p.prompt), s.set.items.slice(0, 3).map((it) => it.prompt), "in file order");
  assert.equal(SET_OPTIONS.length, 3);
});

test("custom sets: pasted tab-separated rows, skipped rows explained, canned JSON", () => {
  const pasted = ok(loadSet("id\tprompt\tanswer\tsolution\nq1\tWhat is $6 \\times 7$?\t42\t$42$\nq2\tHalf of $10$?\tfive-ish\tIt is $5$.\nq3\tBroken $math\t3\tx\n\tno id\t1\t1"));
  assert.deepEqual(pasted.set.items.map((x) => x.id), ["q1", "q2"], "words are a text answer; the bad rows are skipped");
  assert.deepEqual(pasted.skipped.map((s) => s.where), ["row 4", "row 5"]);
  assert.match(pasted.skipped[0].why, /unmatched \$/);
  const bank = ok(loadSet(readFileSync("data/canned/word-problems.json", "utf8")));
  assert.equal(bank.set.items.length, 13);
  assert.match((loadSet("id,question\na,b") as { error: string }).error, /unknown columns/);
  assert.match((loadSet("") as { error: string }).error, /empty/);
  assert.match((loadSet('{"items": 3}') as { error: string }).error, /canned bank/);
});

test("custom sets: share links round-trip, and damaged or hostile links are refused", async () => {
  const s = ok(loadSet(SAMPLE_CSV, "Sample set"));
  const code = await encodeSet(s.set);
  assert.equal(code[0], "z");
  assert.ok(code.length < SAMPLE_CSV.length, `compressed (${code.length} < ${SAMPLE_CSV.length})`);
  const back = ok(await decodeSet(code));
  assert.equal(back.set.title, "Sample set");
  assert.deepEqual(back.set.items.map((x) => [x.id, x.prompt, x.answer, x.variants]), s.set.items.map((x) => [x.id, x.prompt, x.answer, x.variants]));
  assert.ok("error" in await decodeSet(code.slice(0, code.length / 2)), "cut off");
  assert.ok("error" in await decodeSet("zAAAA"));
  const json = (o: unknown) => "j" + Buffer.from(JSON.stringify(o)).toString("base64url");
  assert.ok("error" in await decodeSet(json({ v: 2, i: [] })));
  // HTML and outside pictures never get through: the validator skips those problems.
  const hostile = await decodeSet(json({ v: 1, t: "x", i: [
    { id: "a", skill: "S", prompt: "<img src=x onerror=alert(1)>", answer: { number: 1 }, solution: "s" },
    { id: "b", skill: "S", prompt: "ok", image: "https://evil.example/x.png", answer: { number: 1 }, solution: "s" },
    { id: "c", skill: "S", prompt: "fine", answer: { number: 1 }, solution: "s" },
  ] }));
  assert.deepEqual(ok(hostile).set.items.map((x) => x.id), ["c"]);
});

test("custom sets: every problem from a link is checked on its own (security audit, 2026)", async () => {
  const good = { skill: "S", prompt: "What is $2 + 2$?", answer: { number: 4 }, solution: "$2 + 2 = 4$." };
  const json = (items: unknown[]) => JSON.stringify({ title: "T", items: items.map((it) => ({ status: "live", provenance: { author: "x", created: "-", origin: "original", basis: "-", license: "-" }, ...(it as object) })) });
  // An id the error messages can't name used to let a problem through with all its errors.
  for (const bad of [
    { ...good, id: "a b", solution: "" }, { ...good, solution: "" }, { ...good, id: "x:y", answer: { choices: ["x"], correct: 7 } },
    { ...good, id: "pic", image: "data:image/svg+xml,<svg/>", imageAlt: "x" }, { ...good, id: "obj", prompt: { a: 1 } },
    { ...good, id: "long", prompt: "x".repeat(5000) },
  ]) {
    const r = loadSet(json([{ ...good, id: "good" }, bad]));
    assert.ok(!("error" in r), JSON.stringify(bad).slice(0, 80));
    if (!("error" in r)) assert.deepEqual(r.set.items.map((i) => i.id), ["good"], JSON.stringify(bad).slice(0, 80));
  }
  // A long run of spaces in a formula can't freeze the page (the "ends in a dot" checks were quadratic).
  const { renderMath } = await import("../lib/mathrender.js");
  const t0 = Date.now(); renderMath("$$." + " ".repeat(200_000) + "x$$"); assert.ok(Date.now() - t0 < 500, "renderMath is linear");
});
