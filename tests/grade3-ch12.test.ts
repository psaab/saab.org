// Grade 3 Chapter 12 (Angles, Lines, Two-Dimensional Figures): the generic
// chapter checks, plus checks that the drawn geometry is what the answers say.
import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH12 } from "../lib/tests/grade3/ch12.js";
import { mulberry32 } from "../lib/rng.js";
import { quad, classify, convex, letterPairs, linePairPic, anglePic, figure, FIGS, type Quad } from "../lib/tests/grade3/pictures-ch12.js";

test("chapter 12", async () => { await checkChapter(CH12); });

const svg = (uri: string) => decodeURIComponent(uri.replace(/^data:image\/svg\+xml,/, ""));
const lines = (s: string) => [...s.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)" stroke="#14213d" stroke-width="3"/g)].map((m) => [+m[3] - +m[1], +m[4] - +m[2]]);
const angle = (u: number[], v: number[]) => (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / Math.hypot(u[0], u[1]) / Math.hypot(v[0], v[1])))) * 180) / Math.PI;

test("chapter 12: quadrilaterals are the type they are generated as", () => {
  for (const t of ["square", "rectangle", "rhombus", "parallelogram", "trapezoid", "none"] as Quad[])
    for (let seed = 1; seed <= 300; seed++) { const p = quad(mulberry32(seed), t); assert.equal(classify(p), t); assert.ok(convex(p)); }
  for (const f of FIGS) for (let seed = 1; seed <= 100; seed++) assert.ok(convex(figure(mulberry32(seed), f)), f);
});

test("chapter 12: drawn line pairs and angles are what the answer says", () => {
  for (let seed = 1; seed <= 300; seed++) {
    for (const kind of ["perpendicular", "parallel", "neither"] as const) {
      const [u, v] = lines(svg(linePairPic(mulberry32(seed), kind))), a = angle(u, v), b = Math.min(a, 180 - a);
      if (kind === "perpendicular") assert.ok(Math.abs(a - 90) < 1, `${seed}: ${a}`);
      else if (kind === "parallel") assert.ok(b < 1, `${seed}: ${a}`);
      else assert.ok(b > 20 && b < 70, `${seed}: ${a}`);
    }
    const deg = 20 + (seed % 141);
    const [u, v] = lines(svg(anglePic(deg, (seed % 24) * 15, 5, 4)));
    assert.ok(Math.abs(angle(u, v) - deg) < 1.5, `angle ${deg}`);
  }
});

test("chapter 12: letters", () => {
  const want: Record<string, [number, number]> = { E: [3, 3], F: [1, 2], H: [1, 2], I: [1, 2], L: [0, 1], T: [0, 1], Z: [1, 0], N: [1, 0], A: [0, 0], V: [0, 0], X: [0, 1], M: [1, 1], K: [0, 1] };
  for (const [l, [par, perp]] of Object.entries(want)) assert.deepEqual(letterPairs(l), { par, perp }, l);
});
