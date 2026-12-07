// Graph descriptions for screen readers (lib/graph.ts describeGraph, P1-9).
import test from "node:test";
import assert from "node:assert";
import { describeGraph, graphValue, type GraphSpec } from "../lib/graph.js";

const win = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };

test("a line: slope, intercepts, direction, table", () => {
  const g: GraphSpec = { fn: "line", a: 2, b: 1, ...win };
  const d = describeGraph(g);
  assert.match(d.summary, /straight line with slope 2/);
  assert.match(d.summary, /crosses the y-axis at \(0, 1\)/);
  assert.match(d.summary, /x-axis at x = minus 0\.5/);
  assert.match(d.summary, /rises from left to right/);
  assert.ok(d.rows.length >= 4 && d.rows.length <= 11);
  for (const [x, y] of d.rows) assert.equal(y, Math.round(graphValue(g, x) * 100) / 100);
  for (const [, y] of d.rows) assert.ok(y >= win.yMin && y <= win.yMax, "rows stay inside the window");
});

test("a parabola: opening and vertex", () => {
  const d = describeGraph({ fn: "x2", a: -1, b: 4, ...win });
  assert.match(d.summary, /parabola opening downward with its vertex at \(0, 4\)/);
  assert.match(d.summary, /x = minus 2, 2/);
  assert.match(d.summary, /rises until x = 0, then falls/);
});

test("a sine wave over several periods: counts crossings", () => {
  const d = describeGraph({ fn: "sin", xMin: -7, xMax: 7, yMin: -2, yMax: 2 });
  assert.match(d.summary, /sine wave/);
  assert.match(d.summary, /crosses the x-axis at x = minus 6\.28, minus 3\.14, 0, 3\.14, 6\.28/);
  assert.ok(d.rows.length <= 11);
});

test("a marked point on an empty grid: its coordinates, no table", () => {
  const d = describeGraph({ fn: "none", xMin: -6, xMax: 6, yMin: -3.5, yMax: 3.5, point: [-2.5, 1.5] });
  assert.match(d.summary, /^A coordinate grid\./);
  assert.match(d.summary, /marked, at \(minus 2\.5, 1\.5\)/);
  assert.equal(d.rows.length, 0);
});

test("a step function", () => {
  const d = describeGraph({ fn: "piece", a: 1, b: 0, ...win });
  assert.match(d.summary, /y = 0 for x less than 1, then y = 2 from x = 1 on/);
});

test("1/x: the undefined value at 0 is left out of the table", () => {
  const d = describeGraph({ fn: "inv", ...win });
  assert.ok(!d.rows.some(([x]) => x === 0));
  assert.ok(d.rows.every(([, y]) => Number.isFinite(y)));
  assert.doesNotMatch(d.summary, /y-axis at/);
});
