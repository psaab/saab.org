import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH09, compound } from "../lib/tests/grade3/ch09.js";
import { mulberry32 } from "../lib/rng.js";

test("chapter 9", async () => { await checkChapter(CH09); });

// The grid pictures really add up: shaded squares + half squares / 2 = the answer.
test("chapter 9 grid figures add up to the answer", () => {
  const [count, halves] = CH09.lessons[0].sources;
  for (let seed = 1; seed <= 200; seed++) for (const s of [count, halves]) {
    const p = s.make(mulberry32(seed), seed % s.size, "typed"), svg = decodeURIComponent(p.image!);
    const squares = (svg.match(/<rect [^>]*fill="#8ec5ff"/g) ?? []).length, tri = (svg.match(/<polygon [^>]*fill="#8ec5ff"/g) ?? []).length;
    assert.equal(squares + tri / 2, p.answer, `seed ${seed}`);
  }
});

// L and T shapes: the stated area and perimeter match the drawn outline.
test("chapter 9 compound shapes", () => {
  for (let seed = 1; seed <= 500; seed++) {
    const c = compound(mulberry32(seed), "cm"), n = c.pts.length;
    let per = 0, a2 = 0;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = c.pts[i], [x2, y2] = c.pts[(i + 1) % n];
      per += Math.hypot(x2 - x1, y2 - y1); a2 += x1 * y2 - x2 * y1;
      const lab = c.lab[i];
      if (lab) assert.equal(parseInt(lab), Math.hypot(x2 - x1, y2 - y1), `seed ${seed} edge ${i}`);
    }
    assert.equal(per, c.P, `seed ${seed} perimeter`);
    assert.equal(Math.abs(a2) / 2, c.A, `seed ${seed} area`);
  }
});
