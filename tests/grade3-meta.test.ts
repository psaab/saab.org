// lib/tests/grade3/meta.json must describe the real Grade 3 tests exactly,
// and the lazy registry entries must generate the same problems.
import test from "node:test";
import assert from "node:assert";
import { GRADE3_TESTS as REAL } from "../lib/tests/grade3/index.js";
import { GRADE3_TESTS as LAZY } from "../lib/tests/grade3/lazy.js";
import "./helpers.js";  // registers the require()-based Grade 3 loader

test("grade3 meta.json is up to date (else run: npm run grade3-meta)", async () => {
  const strip = (t: { id: string; title: string; intro?: string; counts?: number[]; options?: unknown }) =>
    JSON.parse(JSON.stringify({ id: t.id, title: t.title, intro: t.intro, counts: t.counts, options: t.options }));
  assert.deepEqual(LAZY.map(strip), REAL.map(strip));
  for (const [i, t] of REAL.entries()) {
    const a = await t.gen(5, 3, t.options!.map(() => 0)), b = await LAZY[i].gen(5, 3, t.options!.map(() => 0));
    assert.deepEqual(b.map((p) => p.prompt), a.map((p) => p.prompt), t.id);
  }
});
