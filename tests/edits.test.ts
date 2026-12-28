// Corrections to the imported problems (data/edits, lib/edits.ts) and their checks.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import "./helpers.js";
import { SUITES, applyEdits, editsJson, sameChange, setHidden, setText, suiteOf, noEdits, type EditFile } from "../lib/edits.js";
import { bookWith, fileErrors, htmlErrors, keysOfText, lineError, linesToAdd, neededLines, variantErrors, type Books } from "../lib/edits-check.js";
import { loadBank, loadRawBank, type BankItem } from "../lib/legacy.js";
import { keysOf } from "../lib/i18n.js";
import { TESTS } from "../lib/registry.js";
import "../scripts/i18n-extract.js"; // (reads the banks from disk)

const fileOf = (suite: string) => JSON.parse(readFileSync(`data/edits/${suite}.json`, "utf8")) as EditFile;

test("edits: every imported bank belongs to an edit file", () => {
  const onDisk = ["", "calculus/", "hsm/", "actuarial/", "elementary/"].flatMap((d) => readdirSync(`data/banks/${d}`).filter((f) => f.endsWith(".json")).map((f) => d + f.replace(/\.json$/, "")))
    .filter((b) => b !== "moe" && b !== "elementary/forabindex").sort();
  assert.deepEqual(Object.values(SUITES).flatMap((s) => s.banks).sort(), onDisk);
  assert.deepEqual(readdirSync("data/edits").sort(), Object.keys(SUITES).map((s) => `${s}.json`).sort());
  assert.equal(suiteOf("moe"), null); assert.equal(suiteOf("hsm/algebra"), "hsm");
});

test("edits: every correction still applies and passes the editor's checks", async () => {
  for (const [suite, { banks }] of Object.entries(SUITES)) {
    const file = fileOf(suite);
    assert.equal(readFileSync(`data/edits/${suite}.json`, "utf8"), editsJson(file), `data/edits/${suite}.json is written as the editor writes it`);
    assert.deepEqual(fileErrors(file, (b) => banks.includes(b)), []);
    for (const b of banks) {
      const stale: string[] = [], items = applyEdits(b, await loadRawBank(b), file, false, (e) => stale.push(`${b}/${e.id}${"v" in e ? ` version ${e.v + 1} ${e.f}` : ""}`));
      assert.deepEqual(stale, [], "the imported text under these edits has changed: open them in /cms and make them again, or drop them");
      for (const it of items) it.v.forEach((v, k) => {
        const changed = file.texts.filter((e) => e.bank === b && e.id === it.id && e.v === k).map((e) => e.f);
        if (changed.length) assert.deepEqual(variantErrors(v, changed), [], `${b}/${it.id} version ${k + 1}`);
      });
      assert.ok((await loadBank(b)).length >= 1, `${b} still has problems`);
    }
  }
});

test("edits: the checks accept every imported text as it is", async () => {
  const bad: string[] = [];
  for (const { banks } of Object.values(SUITES)) for (const b of banks) for (const it of await loadRawBank(b)) for (const v of it.v)
    for (const s of [v.q, v.a, v.s, ...v.d]) { const e = htmlErrors(s); if (e.length) bad.push(`${b}/${it.id}: ${e[0]}`); }
  // (One original has a stray \\]; data/edits/hsm.json takes it out.)
  assert.deepEqual([...new Set(bad)].filter((x) => !/^hsm\/(?:algebra|calcready)\/p106: a formula/.test(x)).slice(0, 20), []);
});

test("edits: unsafe or broken HTML is refused", () => {
  for (const s of ["<script>x</script>", "<img src=\"/banks/a.gif\" onerror=\"x\">", "<img src=\"https://x/a.gif\">", "<img src=\"/banks/../a.gif\">", "<a href=\"x\">x</a>", "<div>x", "x</div>", "<b><i>x</b></i>", "a < b", "\\(x", "A & B", "<span onclick=\"x\">x</span>", "<svg>"])
    assert.ok(htmlErrors(s).length, s);
  assert.deepEqual(htmlErrors("<span class=\"hl\">3</span> &lt; 4<br>\\(x &lt; y\\) <img src=\"/banks/a/b_1.gif\" alt=\"figure\">"), []);
});

const items: BankItem[] = [{ id: "p1", v: [{ q: "Find the area of 3 sqaures.", a: "9", d: ["8", "7"], s: "It is 9." }, { q: "Find the area of 4 sqaures.", a: "16", d: ["8", "7"], s: "It is 16." }] }, { id: "p2", v: [{ q: "Two?", a: "2", d: ["1", "3"], s: "2" }] }];

test("edits: set, put back, hide, and an original that has changed", () => {
  let f = setText(noEdits(), "mathcounts", "p1", 0, items[0].v[0], "q", "Find the area of 3 squares.");
  f = setText(f, "mathcounts", "p1", 1, items[0].v[1], "d1", "6");
  const out = applyEdits("mathcounts", items, f);
  assert.equal(out[0].v[0].q, "Find the area of 3 squares."); assert.deepEqual(out[0].v[1].d, ["8", "6"]);
  assert.equal(items[0].v[0].q, "Find the area of 3 sqaures.", "the import is untouched"); assert.equal(out[1], items[1]);
  assert.equal(setText(f, "mathcounts", "p1", 1, items[0].v[1], "d1", "7").texts.length, 1);
  const h = setHidden(f, "mathcounts", "p2", "wrong");
  assert.deepEqual(applyEdits("mathcounts", items, h).map((i) => i.id), ["p1"]);
  assert.equal(applyEdits("mathcounts", items, h, false).length, 2);
  assert.equal(setHidden(h, "mathcounts", "p2", null).hidden.length, 0);
  const stale: unknown[] = [], moved = structuredClone(items); moved[0].v[0].q = "New text of 3 squares.";
  assert.equal(applyEdits("mathcounts", moved, f, true, (e) => stale.push(e))[0].v[0].q, "New text of 3 squares."); assert.equal(stale.length, 1);
  assert.ok(fileErrors({ texts: [], hidden: [{ bank: "mathcounts157", id: "x", why: "y" }] }, () => true).length);
});

test("edits: the same change in the other versions", () => {
  assert.equal(sameChange(items[0].v[0].q, "Find the area of 3 squares.", items[0].v[1].q), "Find the area of 4 squares.");
  assert.equal(sameChange("C = 1^2/4 x 191", "C = a^2/4 x 191", "C = 1^2/4 x 55"), "C = a^2/4 x 55");
  assert.equal(sameChange("It is 9.", "It is 10.", "Nothing alike"), null);
  assert.equal(sameChange("a a", "b a", "a a a"), null, "not when the place is ambiguous");
});

test("edits: a version that can't be graded or repeats a choice is refused", () => {
  assert.deepEqual(variantErrors(items[0].v[0], []), []);
  assert.match(variantErrors({ ...items[0].v[0], d: ["9", "7"] }, ["d0"])[0], /same/);
  assert.match(variantErrors({ ...items[0].v[0], a: " " }, ["a"])[0], /empty/);
});

test("edits: which sentences need a translation, and the lines for them", () => {
  const books: Books = { fr: {}, es: { "Find the area of ⟦1⟧ squares.": "x ⟦1⟧" }, ar: {} };
  const change = { f: "q" as const, from: "Find the area of 3 sqaures.", to: "Find the area of 3 squares." };
  const need = neededLines([change], books);
  assert.deepEqual(need.map((n) => [n.key, n.was, n.langs]), [["Find the area of ⟦1⟧ squares.", "Find the area of ⟦1⟧ sqaures.", ["fr", "ar"]]]);
  assert.ok(lineError(need[0].key, "Trouvez l'aire")); assert.equal(lineError(need[0].key, "Trouvez l'aire de ⟦1⟧ carrés."), null);
  const add = linesToAdd([change], { [need[0].key]: "Trouvez l'aire de ⟦1⟧ carrés." }, {}, "fr");
  assert.equal(add["<b>Problem ⟦1⟧ of ⟦2⟧.</b> Find the area of ⟦3⟧ squares."], "<b>Problème ⟦1⟧ sur ⟦2⟧.</b> Trouvez l'aire de ⟦3⟧ carrés.");
  assert.deepEqual(keysOf("<b>Problem 1 of 9.</b> Find the area of 3 squares.", true), ["<b>Problem ⟦1⟧ of ⟦2⟧.</b> Find the area of ⟦3⟧ squares."]);
  assert.deepEqual(keysOfText("\\(x\\)"), []);
});

test("edits: a phrase book is written back exactly, with its new lines in place", () => {
  for (const f of ["fr/mathcounts", "ar/core", "es/hsm"]) {
    const raw = readFileSync(`data/i18n/${f}.json`, "utf8");
    assert.ok(bookWith(raw, {}) === raw, f);
    const more = bookWith(raw, { "Mmm ⟦1⟧": "x" });
    assert.equal(more.split("\n").length, raw.split("\n").length + 1);
  }
});

test("edits: a served problem says which stored version it is", async () => {
  const p = (await TESTS.mathcounts.gen(5, 5, TESTS.mathcounts.options!.map((g) => g.default ?? 0)))[0];
  assert.equal(p.at?.bank, "mathcounts");
  const v = (await loadBank("mathcounts")).find((i) => i.id === p.at!.id)!.v[p.at!.v];
  assert.ok([v.a, ...v.d].length >= 2 && p.choices!.length === v.d.length + 1);
});
