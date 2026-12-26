// Math is LaTeX (AGENTS.md): no power, root, integral, pi or Greek letter reaches the page as
// plain text or as <sup>/<sub>/<math>. Reads every stored version of the imported problems and a
// sample of every test. (How to type an answer, "2 5^2", is plain text, and so is a unit beside a
// box, "cm²". Imported text is converted by scripts/plainmath.py.)
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import "./helpers.js";
import { TESTS } from "../lib/registry.js";
import { textsOf } from "../scripts/i18n-extract.js";

const HTML_MATH = /\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/g, MATH = /\\\$|\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\\$|[^$\n])+?\$/g;
const TYPED = /<su[bp]>(?!\s*(?:th|st|nd|rd)\s*<)|<math\b|[∫√πθλσ]|\bsqrt\b|\bPi\b|\\(?:frac|sqrt|int|pi|alpha|beta|theta|lambda|mu|sigma|cdot|times|leq?|geq?)\b|\w\^[\w({]/i;
// An index in brackets, "h[n]" or "s[12]" for h_n and s_12. (Lower case: "E[X]" is an expected value.)
const INDEXED = /(?<![A-Za-z])[a-z]\[(?:[a-z]|\d+)(?:[+-]\d+)?\]/;
/** The first piece of math typed as text, with what is around it. */
export const typedMath = (s: string, html: boolean): string | null => {
  const t = s.replace(html ? HTML_MATH : MATH, "⟦⟧").replace(/\((?:typed|entered as) [^)]*\)|(?:any order:|entered as) [\d^ ]+/g, ""), m = TYPED.exec(t) ?? INDEXED.exec(t);
  return m && t.slice(Math.max(0, m.index - 40), m.index + 50);
};

test("math typed as text is recognised", () => {
  for (const s of ["2 Pi R", "x<sup>2</sup>", "∫ sin(x)", "sqrt(3)", "x^2", "\\mu=8", "Let h[n] be", "find s[1647]."]) assert.ok(typedMath(s, true), s);
  for (const s of ["\\(\\pi r^{2}\\)", "the n<sup>th</sup> tree", "The Pie shop", "option theta is", "E[X]=1800", "\\(h_{n}\\)", "on [0, 5]"]) assert.equal(typedMath(s, true), null, s);
});

test("imported problems: no math typed as text in any stored version", () => {
  const files = ["elementary", "calculus", "actuarial", "hsm"].flatMap((d) => readdirSync(`data/banks/${d}`).filter((f) => !f.includes("index")).map((f) => `${d}/${f}`)).concat("mathcounts.json", "mathcounts157.json");
  const bad: string[] = [];
  for (const f of files) {
    const items = JSON.parse(readFileSync(`data/banks/${f}`, "utf8")) as { id: string; v: { q: string; a: string; s: string; d: string[] }[] }[];
    if (Array.isArray(items)) for (const it of items) for (const v of it.v) { const m = [v.q, v.a, v.s, ...v.d].map((s) => typedMath(s, true)).find(Boolean); if (m) { bad.push(`${f} ${it.id}: ${m}`); break; } }
  }
  assert.deepEqual(bad, []);
});

test("every test: no math typed as text", async () => {
  const bad: string[] = [];
  for (const t of Object.values(TESTS)) {
    if (/^(?:vocab-|dmv)/.test(t.id)) continue;
    const groups = t.options ?? [], base = groups.map((g) => g.default ?? 0), n = Math.max(...(t.counts ?? [30])), seen = new Set<string>();
    for (const opts of [base, ...groups.flatMap((g, gi) => g.choices.map((_, ci) => base.map((b, k) => (k === gi ? ci : b))))]) {
      let ps; try { ps = await t.gen(4242, n, opts); } catch { continue; }
      // (What is typed, and how to type it, is plain text: accepted answers and placeholders.)
      for (const p of ps) for (const [s, html] of textsOf({ ...p, accept: undefined, placeholder: undefined })) {
        const m = typedMath(s, html), k = m?.replace(/\d+/g, "#") ?? "";
        if (m && !seen.has(k)) { seen.add(k); if (seen.size < 6) bad.push(`${t.id}: ${m}`); }
      }
    }
  }
  assert.deepEqual(bad, []);
});
