import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH11 } from "../lib/tests/grade3/ch11.js";
import { barGraph, linePlot, pictureGraph, rulerPicture, axisTop, PPI } from "../lib/tests/grade3/pictures-ch11.js";

const svg = (uri: string) => decodeURIComponent(uri.replace("data:image/svg+xml,", ""));

test("chapter 11", async () => { await checkChapter(CH11); });

test("chapter 11 pictures match their data", () => {
  // bars: length proportional to the value on the axis (vertical and horizontal)
  const values = [7, 12, 3, 9], scale = 2, top = axisTop(values, scale);
  assert.ok(top > Math.max(...values) && top % scale === 0);
  for (const horizontal of [false, true]) {
    const s = svg(barGraph({ title: "T", cats: ["A", "B", "C", "D"], values, scale, valueLabel: "N", horizontal }));
    const sizes = [...s.matchAll(/class="bar"[^>]*(?:height|width)="([\d.]+)"/g)].map((m) => +m[1]);
    const lens = [...s.matchAll(/<rect class="bar"[^>]*>/g)].map((m) => +m[0].match(horizontal ? /width="([\d.]+)"/ : /height="([\d.]+)"/)![1]);
    assert.equal(lens.length, 4, String(sizes));
    lens.forEach((l, i) => assert.ok(Math.abs(l / lens[0] - values[i] / values[0]) < 0.02, `bar ${i}: ${l}`));
  }
  // line plot: one X per measurement
  const counts = [1, 0, 3, 2, 4];
  assert.equal(svg(linePlot({ lo: 2, step: 0.5, counts, title: "T" })).match(/class="xm"/g)!.length, 10);
  // picture graph: whole symbols + half symbols
  const pg = svg(pictureGraph({ title: "T", cats: ["A", "B"], counts: [3, 2.5], scale: 10, sym: "star", unit: "votes" }));
  assert.equal(pg.match(/clip-path="url\(#half\)"/g)!.length, 1);
  assert.equal(pg.match(/<polygon/g)!.length, 3 + 3 + 1); // 5 whole + 1 half + the key
  // ruler: 6 inches with quarter marks = 25 ticks; half marks = 13; the object spans start..start+len
  assert.equal(svg(rulerPicture({ start: 0, len: 2.6, parts: 4, thing: "ribbon" })).match(/class="tick"/g)!.length, 25);
  assert.equal(svg(rulerPicture({ start: 0, len: 2.6, parts: 2, thing: "ribbon" })).match(/class="tick"/g)!.length, 13);
  const seg = svg(rulerPicture({ start: 1, len: 2.5, parts: 2, thing: "line segment" }));
  const xs = [...seg.matchAll(/<circle cx="([\d.]+)"/g)].map((m) => +m[1]);
  assert.ok(Math.abs(xs[1] - xs[0] - 2.5 * PPI) < 0.2);
});
