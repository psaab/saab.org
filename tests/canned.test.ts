// Canned banks (data/canned/*.json, lib/canned.ts): every bank is valid, every item grades
// right in every answer mode it can be asked in, its math parses, its pictures exist, no prompt
// repeats another bank's, every live item is served by some test, and review finds canned
// problems by their permanent id.
import test from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import "./helpers.js";
import { rightInput } from "./helpers.js";
import { bankJson, canChoose, canType, cannedById, cannedProblem, checkEdit, loadCanned, newItem, tidyItem, validateBank, type CannedBank } from "../lib/canned.js";
import { grade } from "../lib/grade.js";
import { mulberry32 } from "../lib/rng.js";
import { plainText } from "../lib/legacy.js";
import { renderMath } from "../lib/mathrender.js";
import { TESTS } from "../lib/registry.js";
import { empty, recordRun } from "../lib/learning.js";
import { reviewProblems } from "../lib/review-gen.js";
import type { Problem } from "../lib/problem.js";

import { registerBank } from "../lib/legacy.js";
import { VOCAB_META, VOCAB_FILE, DMV_SOURCE } from "../lib/banks.js";
const fsLoad = (f: string) => async () => ({ default: JSON.parse(readFileSync(f, "utf8")) });
for (const [id, f] of Object.entries(VOCAB_FILE)) { VOCAB_META[id].load = fsLoad(`data/vocab-${f}.json`); VOCAB_META[id].why = fsLoad(`data/vocab-why-${f}.json`); }
DMV_SOURCE.load = fsLoad("data/dmv.json");
DMV_SOURCE.why = fsLoad("data/dmv-why.json");
for (const b of ["mathcounts", "mathcounts157", "moe"]) registerBank(b, fsLoad(`data/banks/${b}.json`), true);
registerBank("moe-why", fsLoad("data/moe-why.json"), true);
for (const s of ["calculus", "actuarial", "hsm", "elementary"]) for (const f of readdirSync(`data/banks/${s}`)) registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

const BANKS = readdirSync("data/canned").filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
const load = (b: string) => JSON.parse(readFileSync(`data/canned/${b}.json`, "utf8")) as CannedBank;
const norm = (s: string) => plainText(s).replace(/\$/g, "").replace(/\s+/g, " ").trim().toLowerCase();

test("canned banks: valid (ids, answers, choices, provenance, LaTeX hygiene)", () => {
  assert.ok(BANKS.length >= 1);
  for (const b of BANKS) {
    const { errors } = validateBank(b, load(b));
    assert.deepEqual(errors, [], `${b}: ${errors.slice(0, 5).join("; ")}`);
  }
  // The validator catches the mistakes it should.
  const bad = { bank: "x", title: "X", items: [
    { id: "a", status: "live", skill: "S", prompt: "p", answer: { choices: ["1", "1"], correct: 3 }, solution: "s", provenance: { author: "a", created: "d", origin: "original", basis: "b", license: "l" } },
    { id: "a", status: "live", skill: "S", prompt: "Costs $3.", answer: { number: 2 }, distractors: ["$2$"], solution: "", provenance: { author: "a", created: "d", origin: "licensed", basis: "b", license: "l" } },
  ] };
  const e = validateBank("x", bad).errors.join("\n");
  for (const want of ["two choices are the same", "correct must point", "the id is used twice", "unmatched $", "no solution", "attribution", "at least 2 distractors"]) assert.match(e, new RegExp(want.replace(/\$/g, "\\$")), want);
});

test("canned items: the right answer grades right in every mode; wrong choices grade wrong; pictures exist", () => {
  for (const b of BANKS) for (const it of load(b).items) {
    for (let k = 0; k <= (it.variants?.length ?? 0); k++) {
      const body = k ? { ...it, ...it.variants![k - 1] } : it;
      const modes: ("original" | "mc" | "typed")[] = ["original", ...(canChoose(body) ? ["mc" as const] : []), ...(canType(body) ? ["typed" as const] : [])];
      for (const mode of modes) for (const seed of [1, 2, 3]) {
        const p = cannedProblem(b, it, k, mode, mulberry32(seed));
        assert.ok(grade(p, rightInput(p)), `${b}/${it.id}#${k} ${mode}: the right answer doesn't grade right`);
        p.choices?.forEach((_, i) => {
          const right = p.answerIndices ? false : i === p.answerIndex;
          if (!p.answerIndices) assert.equal(grade(p, { picked: i }), right, `${b}/${it.id}#${k} ${mode}: choice ${i}`);
        });
        if (p.whyWrong) assert.equal(p.whyWrong.length, p.choices!.length);
        assert.equal(p.cid, `${b}/${it.id}#${k}`);
      }
      if (body.image) assert.ok(existsSync(`public${body.image}`), `${b}/${it.id}: missing ${body.image}`);
    }
  }
});

test("canned items: every formula parses in MathJax", async () => {
  const MathJax = await require("mathjax").init({ loader: { load: ["input/tex"] }, tex: { packages: { "[-]": ["noundefined"] }, formatError: (_: unknown, err: Error) => { throw err; } } });
  const SPAN = /<span class="mj" data-display="([01])">([\s\S]*?)<\/span>/g;
  const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const bad: string[] = [];
  for (const b of BANKS) for (const it of load(b).items) for (const body of [it, ...(it.variants ?? [])]) {
    const a = body.answer ?? it.answer;
    const texts = [body.prompt, body.solution, body.hint, ...(body.steps ?? []), ...(body.distractors ?? []), ...((body.whyWrong ?? []).filter(Boolean) as string[]),
      ...(a && "choices" in a ? a.choices : []), ...(a && "fields" in a ? a.fields.map((f) => f.label) : [])];
    for (const s of texts) if (s) for (const m of renderMath(s).matchAll(SPAN)) {
      try { await MathJax.tex2mmlPromise(unesc(m[2]), { display: m[1] === "1" }); } catch (e) { bad.push(`${b}/${it.id}: ${(e as Error).message} in ${unesc(m[2])}`); }
    }
  }
  assert.deepEqual(bad, []);
});

test("canned items: no prompt repeats another item's, in any canned or imported bank", () => {
  const seen = new Map<string, string>(), dups: string[] = [];
  for (const b of BANKS) for (const it of load(b).items) for (const [k, body] of [it, ...(it.variants ?? [])].entries()) {
    const key = norm(body.prompt ?? it.prompt);
    if (seen.has(key)) dups.push(`${b}/${it.id}#${k} = ${seen.get(key)}`); else seen.set(key, `${b}/${it.id}#${k}`);
  }
  const imported = new Set<string>();
  const walk = (dir: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isDirectory()) walk(`${dir}/${f.name}`);
    else if (f.name.endsWith(".json")) { const x = JSON.parse(readFileSync(`${dir}/${f.name}`, "utf8")); if (Array.isArray(x)) for (const it of x) for (const v of it?.v ?? []) if (typeof v?.q === "string") imported.add(norm(v.q)); }
  } };
  walk("data/banks");
  for (const [key, at] of seen) if (imported.has(key)) dups.push(`${at} repeats an imported problem`);
  assert.deepEqual(dups, []);
});

test("canned items: every live item is served by a test; drafts and retired items are not", async () => {
  const served = new Set<string>();
  for (const t of Object.values(TESTS)) {
    const insp = await t.inspect?.().catch(() => null);
    if (!insp) continue;
    for (const k of insp.kinds) for (const s of await k.sources()) if (s.bank?.startsWith("canned/")) served.add(`${s.bank.slice(7)}/${s.id}`);
  }
  for (const b of BANKS) for (const it of load(b).items)
    assert.equal(served.has(`${b}/${it.id}`), it.status === "live", `${b}/${it.id} (${it.status})`);
});

test("canned problems in review: found by permanent id; later steps ask another variant", async () => {
  const t = TESTS["word-problems"], ps: Problem[] = await t.gen(7, 10, [0, 2]);
  const i = ps.findIndex((p) => p.cid?.endsWith("#0")), p = ps[i];
  assert.ok(p, "a canned problem");
  assert.equal((await cannedById(p.cid!, "typed", mulberry32(1)))?.prompt, p.prompt);
  const ref = { t: "word-problems", s: 7, o: "0.2", n: 10, i, cid: p.cid };
  let st = recordRun(empty(), [{ ref, title: "W", label: p.skill ?? "", o: "0.2", score: 0 }], "test", 0).store;
  assert.equal(st.items[0].cid, p.cid, "the queue keeps the id");
  // Positions can shift (an item appended to the bank): review still asks the same problem.
  const moved = { ...st.items[0], i: (i + 1) % 10 };
  assert.equal((await reviewProblems([moved], TESTS))[0]?.prompt, p.prompt);
  const bank = await loadCanned(p.cid!.split("/")[0]);
  const it = bank.items.find((x) => x.id === p.cid!.split("/")[1].split("#")[0])!;
  if (it.variants?.length) {
    st = recordRun(st, [{ ref, title: "W", label: p.skill ?? "", o: "0.2", score: 1 }], "review", 86_400_000).store;
    const r = (await reviewProblems(st.items, TESTS))[0];
    assert.ok(r.fresh && r.prompt !== p.prompt, "step 1: another variant");
  }
});

test("canned editor rules: permanent ids and variants, tidy output, stable file format", () => {
  const prov = { author: "a", created: "2026-12-06", origin: "original" as const, basis: "b", license: "site" };
  const item = (id: string, status: "draft" | "live" | "retired", variants = 0) =>
    ({ id, status, skill: "S", prompt: "p", answer: { number: 1 }, solution: "s", provenance: prov, ...(variants ? { variants: Array.from({ length: variants }, () => ({ prompt: "q" })) } : {}) });
  const before: CannedBank = { bank: "x", title: "X", items: [item("a", "live", 2), item("b", "draft"), item("c", "retired")] };
  assert.deepEqual(checkEdit(before, { ...before, items: [item("a", "live", 3), item("c", "live"), item("d", "draft")] }), [], "drop a draft, append a variant, revive, add");
  assert.equal(checkEdit(before, { ...before, items: [item("a", "live", 2)] }).length, 1, "a retired id can't disappear");
  assert.equal(checkEdit(before, { ...before, items: [item("a2", "live", 2), item("c", "retired")] }).length, 1, "a live id can't be renamed");
  assert.equal(checkEdit(before, { ...before, items: [item("a", "draft", 2), item("c", "retired")] }).length, 1, "live can't go back to draft");
  assert.equal(checkEdit(before, { ...before, items: [item("a", "live", 1), item("c", "retired")] }).length, 1, "variants can't be removed");
  assert.deepEqual(checkEdit(null, before), []);
  const w = validateBank("x", { bank: "x", title: "X", items: [{ ...item("a", "live"), prompt: "Costs \\\\$2.", answer: { number: 2 }, distractors: ["$1$", "$3$"], hint: "h",
    variants: [{ prompt: "Costs \\$3.", answer: { number: 3 } , distractors: ["$1$", "$3$"] }] }] }).warnings.join("\n");
  assert.match(w, /doubled backslash/, "a form-typed \\\\$ is caught");
  assert.match(w, /variant 1: it has its own answer but the item's wrong answers/);
  const t = tidyItem({ ...newItem("n", "S", "2026-12-06"), prompt: "p", solution: "s", steps: ["one", " ", ""], distractors: [""], tags: [" "],
    variants: [{ prompt: "", solution: "", hint: "", answer: { text: ["x", ""] } }] });
  assert.deepEqual(t.steps, ["one"]);
  assert.equal("hint" in t || "distractors" in t || "tags" in t, false);
  assert.deepEqual(t.variants, [{ answer: { text: ["x"] } }], "a blank variant box inherits the item's");
  for (const f of readdirSync("data/canned").filter((x) => x.endsWith(".json"))) {
    const text = readFileSync(`data/canned/${f}`, "utf8"), b = JSON.parse(text) as CannedBank;
    assert.equal(bankJson(b), text, `${f} is formatted the way the editor writes it`);
    assert.deepEqual(b.items.map(tidyItem), b.items, `${f}: the editor's tidy-up changes nothing in it`);
  }
});

test("canned spreadsheets: every bank survives export → CSV → import unchanged", async () => {
  const { bankToRows, importRows, parseCsv, toCsv } = await import("../lib/canned-csv.js");
  for (const b of BANKS) {
    const bank = load(b), csv = toCsv(bankToRows(bank));
    assert.deepEqual(parseCsv(csv), bankToRows(bank), `${b}: CSV text round-trips`);
    const r = importRows(b, bank, parseCsv(csv));
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.rows.filter((x) => x.errors.length), [], `${b}: no row errors`);
    assert.deepEqual([r.added, r.changed], [[], []], `${b}: nothing added or changed`);
    // Into an empty bank: the same items, the same file.
    const fresh = importRows(b, null, parseCsv(csv), bank.title);
    assert.equal(bankJson(fresh.bank), bankJson(bank), `${b}: a fresh import writes the same file`);
  }
});

test("canned spreadsheets: merge rules, inference and row-numbered errors", async () => {
  const { importRows, parseCsv } = await import("../lib/canned-csv.js");
  const before = load("word-problems");
  const csv = [
    "ID,Variant,Skill,Prompt,Answer,Choices,Correct,Why wrong,Distractors,Solution,Author,Created,Origin,Basis,License",
    `new-one,,Money,"A pen costs \\$2, a pad \\$3. How much for both?",5,,,,"$4$\n$6$",$2 + 3 = 5$.,me,2026-12-06,original,written here,site`,
    `new-one,1,,"A pen costs \\$4, a pad \\$3. How much for both?",7,,,,"$6$\n$8$",$4 + 3 = 7$.,,,,,`,
    `pick,,Money,Which is a coin?,,"dime\nbill",A,B: Paper money,,A dime is a coin.,me,2026-12-06,original,x,site`,
    `half,,Fractions in stories,Half of a pie?,2-Jan,,,,,$\\frac{1}{2}$,me,2026-12-06,original,x,site`,
    `half,,,,1/2,,,,,,,,,,`,
  ].join("\n");
  const r = importRows("word-problems", before, parseCsv(csv));
  assert.deepEqual(r.added, ["new-one", "pick"].concat(r.added.includes("half") ? ["half"] : []));
  const one = r.bank.items.find((x) => x.id === "new-one")!;
  assert.equal(one.status, "draft", "a new item without a status is a draft");
  assert.deepEqual(one.answer, { number: 5 });
  assert.deepEqual(one.variants?.[0].answer, { number: 7 });
  const pick = r.bank.items.find((x) => x.id === "pick")!;
  assert.deepEqual(pick.answer, { choices: ["dime", "bill"], correct: 0 });
  assert.deepEqual(pick.whyWrong, [null, "Paper money"]);
  assert.equal(r.bank.items.length, before.items.length + r.added.length, "nothing in the bank is dropped");
  const half = r.rows.filter((x) => x.id === "half");
  assert.match(half[0].errors.join(), /date/, "a fraction the spreadsheet turned into a date is explained");
  assert.match(half[1].errors.join(), /twice|without gaps/);
  assert.equal(r.ok, false);
  assert.deepEqual(r.blocking, [], "errors only in drafts don't block a save");
  // Live items: replacing one with fewer variants is refused, on its row.
  const live = importRows("word-problems", before, parseCsv(`id,prompt,answer,solution\nbags-of-marbles,Mia has bags.,55,$3 \\times 24 = 72$.`));
  assert.ok(live.blocking.some((e) => /row 2 \(bags-of-marbles\).*variants/.test(e)), live.blocking.join("\n"));
  assert.match(importRows("x", null, parseCsv("id,question\na,b")).errors.join(), /unknown columns: question/);
});

test("canned pictures: plain SVG and PNG only, at most 200 KB; every picture in public/canned passes", async () => {
  const { checkImage, imageName } = await import("../lib/canned.js");
  const svg = (body: string) => new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="10" height="10">${body}</svg>`);
  assert.deepEqual(checkImage("a.svg", svg(`<rect width="5" height="5" fill="#2452d6"/><use href="#r"/>`)), []);
  for (const [bad, why] of [
    [`<script>alert(1)</script>`, /script/], [`<rect onload="alert(1)"/>`, /event handler/], [`<a href="javascript:alert(1)"><text>x</text></a>`, /<a>/],
    [`<image href="https://evil.example/x.png"/>`, /isn't #id/], [`<foreignObject><div/></foreignObject>`, /foreignObject/], [`<style>@import url(//evil.example/x.css)</style>`, /@rule/],
  ] as [string, RegExp][]) assert.match(checkImage("a.svg", svg(bad)).join(), why, bad);
  // Ways round a list of bad patterns (security audit, 2026): namespaces, character references,
  // CSS escapes, unquoted links, DOCTYPE / PIs / CDATA, other elements. All must be refused.
  for (const bad of [
    `<h:script xmlns:h="http://www.w3.org/1999/xhtml">alert(1)</h:script>`, `<s:script xmlns:s="http://www.w3.org/2000/svg">alert(1)</s:script>`,
    `<h:iframe xmlns:h="http://www.w3.org/1999/xhtml" src="/progress"/>`, `<a href="&#106;avascript:alert(1)"><rect/></a>`,
    `<set attributeName="href" to="javascript:alert(1)"/>`, `<style>&#64;import "//evil/x.css";</style>`, `<style>@\\69mport "//evil/x.css";</style>`,
    `<style>rect{fill:url(https://evil/a)}</style>`, `<rect style="fill:url(//evil/a)"/>`, `<use href="https://evil/x.svg#a"/>`, `<image href=//evil/x.png />`,
    `<xi:include xmlns:xi="http://www.w3.org/2001/XInclude" href="/x"/>`, `<![CDATA[x]]>`, `<rect width="1"\nonload="alert(1)"/>`,
    `<inkscape:x xmlns:inkscape="http://www.w3.org/1999/xhtml"/>`, `<foreignObject/>`,
  ]) assert.ok(checkImage("a.svg", svg(bad)).length, bad);
  for (const bad of [`<!DOCTYPE svg SYSTEM "http://evil/x.dtd">`, `<?xml-stylesheet href="/x.xsl"?>`]) assert.ok(checkImage("a.svg", new TextEncoder().encode(bad + new TextDecoder().decode(svg("")))).length, bad);
  const utf16 = new Uint8Array([0xff, 0xfe, ...Array.from(new TextDecoder().decode(svg("<script>alert(1)</script>"))).flatMap((c) => [c.charCodeAt(0), 0])]);
  assert.match(checkImage("a.svg", utf16).join(), /UTF-8/);
  // What drawing programs write still passes (Inkscape's own namespaces, gradients, #id links, entities).
  assert.deepEqual(checkImage("a.svg", new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n<!-- Inkscape -->\n<svg width="9" height="9" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"><sodipodi:namedview inkscape:zoom="1"/><defs><linearGradient id="g"><stop offset="0" style="stop-color:#000"/></linearGradient></defs><g inkscape:label="L"><rect style="fill:url(#g)" width="1" height="1"/><use xlink:href="#g"/><text>A &amp; B</text></g></svg>`)), []);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  assert.deepEqual(checkImage("a.png", png), []);
  assert.match(checkImage("a.png", svg("")).join(), /not a PNG/);
  assert.match(checkImage("a.svg", new Uint8Array(201 * 1024).fill(32)).join(), /limit is 200 KB/);
  assert.match(checkImage("a.gif", png).join(), /\.svg or \.png/);
  assert.equal(imageName("My Picture (2).SVG"), "my-picture-2.svg");
  const { sizeSvg } = await import("../lib/canned.js");
  const bare = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect width="5" height="5"/></svg>');
  assert.match(checkImage("b.svg", bare).join(), /needs width and height/);
  const sized = new TextDecoder().decode(sizeSvg(bare));
  assert.match(sized, /^<svg width="120" height="60" xmlns=/);
  assert.deepEqual(checkImage("b.svg", new TextEncoder().encode(sized)), []);
  assert.equal(new TextDecoder().decode(sizeSvg(svg(""))), new TextDecoder().decode(svg("")), "a sized SVG is left alone");
  assert.equal(imageName("x.jpg"), null);
  const { existsSync: ex, readdirSync: rd } = await import("node:fs");
  if (ex("public/canned")) for (const b of rd("public/canned")) for (const f of rd(`public/canned/${b}`))
    assert.deepEqual(checkImage(f, new Uint8Array(readFileSync(`public/canned/${b}/${f}`))), [], `public/canned/${b}/${f}`);
});
