// Coordinate Plane: Plot Points (P2-1). An original test (not from the legacy
// site) built on the place-the-point answer (Problem.plot, components/PlotInput):
// the learner puts the point on the grid instead of reading one off it.
//   - Plot a point: (a, b) itself.
//   - Point on a line: the drawn line y = mx + c at a given x.
//   - Reflect a point: the image of a marked point across an axis.
//   - Draw the line: place two points so the line through them is y = mx + b
//     (Problem.line, components/LineInput). Appended after "All kinds mixed" so older
//     links keep their meaning; the mixed kind stays the first three.
// Every point has whole-number coordinates, so placing snaps to the grid.
import type { Problem } from "../problem";
import type { GraphSpec } from "../graph";
import type { TestDef } from "./types";
import { mulberry32, sampleIdx, shuffle, type Rng } from "../rng";
import { KIND_GROUP } from "../suite";
import { lineText } from "../grade";

const R = 7; // the grid runs from -R to R both ways
const grid = (extra: Partial<GraphSpec> = {}): GraphSpec => ({ fn: "none", xMin: -R, xMax: R, yMin: -R, yMax: R, ...extra });
const n = (v: number) => (v < 0 ? `-${-v}` : `${v}`);
const P = (x: number, y: number) => `(${n(x)}, ${n(y)})`;
const moves = (x: number, y: number) => {
  const h = x === 0 ? "stay on the $y$-axis" : `move ${Math.abs(x)} ${Math.abs(x) === 1 ? "unit" : "units"} ${x > 0 ? "right" : "left"}`;
  const v = y === 0 ? "stay on the $x$-axis" : `${Math.abs(y)} ${Math.abs(y) === 1 ? "unit" : "units"} ${y > 0 ? "up" : "down"}`;
  return x === 0 && y === 0 ? "it is the origin itself" : x === 0 ? `${h} and go ${v}` : y === 0 ? `${h} and ${v}` : `${h}, then ${v}`;
};
/** y = mx + c in TeX: "y = 2x - 3", "y = -x", "y = 4". */
const lineTex = (m: number, c: number) => {
  const mx = m === 0 ? "" : m === 1 ? "x" : m === -1 ? "-x" : `${m}x`;
  const cc = c === 0 ? "" : mx ? (c > 0 ? ` + ${c}` : ` - ${-c}`) : `${c}`;
  return `y = ${mx}${cc}` || "y = 0";
};

type Make = () => Problem;
export const KINDS = ["Plot a point", "Point on a line", "Reflect a point"] as const;
const LINE_KIND = "Draw the line";

function plotPoint(): Make[] {
  const out: Make[] = [];
  for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) {
    if (x === 0 && y === 0) continue;
    out.push(() => ({
      prompt: `Plot the point $${P(x, y)}$.`,
      plot: { spec: grid(), target: [x, y] },
      solution: `Start at the origin $(0, 0)$: ${moves(x, y)}. The first number is $x$ (left–right), the second is $y$ (up–down).`,
    }));
  }
  return out;
}

function pointOnLine(): Make[] {
  const out: Make[] = [];
  for (const m of [-3, -2, -1, 1, 2, 3]) for (let c = -4; c <= 4; c++) for (let k = -5; k <= 5; k++) {
    const y = m * k + c;
    if (Math.abs(y) > 6 || k === 0) continue;
    const kt = k < 0 ? `(${k})` : `${k}`;
    const sub = m === 1 ? `${k}` : m === -1 ? `-${kt}` : `${m} \\cdot ${kt}`;
    const calc = `${sub}${c === 0 ? "" : c > 0 ? ` + ${c}` : ` - ${-c}`}`;
    out.push(() => ({
      prompt: `The line $${lineTex(m, c)}$ is drawn. Plot the point on the line where $x = ${n(k)}$.`,
      plot: { spec: grid({ fn: "line", a: m, b: c }), target: [k, y] },
      solution: `Put $x = ${n(k)}$ into the equation: $y = ${calc} = ${n(y)}$. So the point is $${P(k, y)}$ — it lies on the line.`,
    }));
  }
  return out;
}

function reflect(): Make[] {
  const out: Make[] = [];
  for (const axis of ["x", "y"] as const) for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) {
    if (x === 0 || y === 0) continue;
    const t: [number, number] = axis === "x" ? [x, -y] : [-x, y];
    out.push(() => ({
      prompt: `The point $P${P(x, y)}$ is marked. Reflect it across the $${axis}$-axis and plot its image.`,
      plot: { spec: grid({ point: [x, y] }), target: t },
      solution: axis === "x"
        ? `Reflecting across the $x$-axis keeps $x$ and changes the sign of $y$: $${P(x, y)} \\to ${P(t[0], t[1])}$. The image is as far below the axis as $P$ is above it (or the other way round).`
        : `Reflecting across the $y$-axis keeps $y$ and changes the sign of $x$: $${P(x, y)} \\to ${P(t[0], t[1])}$. The image is as far on one side of the axis as $P$ is on the other.`,
    }));
  }
  return out;
}

function drawLine(): Make[] {
  const out: Make[] = [];
  for (const m of [1, -1, 2, -2, 3, -3, 0.5, -0.5]) for (let b = -4; b <= 4; b++) {
    const half = !Number.isInteger(m), run = half ? 2 : 1, rise = m * run;
    const x2 = run, y2 = b + rise;
    const mt = half ? `${m < 0 ? "-" : ""}\\frac{1}{2}` : n(m);
    out.push(() => ({
      prompt: `Draw the line $${lineText(m, b)}$: place two points on it.`,
      line: { spec: grid(), m, b },
      solution: `The line crosses the $y$-axis at $${P(0, b)}$ ${b === 0 ? "(nothing is added at the end, so it goes through the origin)" : "(the number added at the end)"}. The slope is $${mt}$: from $${P(0, b)}$ go ${run} ${run === 1 ? "unit" : "units"} right and ${Math.abs(rise)} ${Math.abs(rise) === 1 ? "unit" : "units"} ${rise > 0 ? "up" : "down"} to $${P(x2, y2)}$. The line through those two points is $${lineText(m, b)}$.`,
    }));
  }
  return out;
}

const BUILD = [plotPoint, pointOnLine, reflect, drawLine];
const pool = (k: number) => BUILD[k]();

/** n problems of kind k (no repeats until the kind is used up). */
function ofKind(r: Rng, k: number, count: number): Problem[] {
  const ps = pool(k);
  return sampleIdx(r, ps.length, count).map((i) => ({ ...ps[i](), skill: k < KINDS.length ? KINDS[k] : LINE_KIND }));
}

export const COORDINATE_TESTS: TestDef[] = [{
  id: "coordinate-plot", title: "Coordinate Plane: Plot Points",
  intro: "Put the point on the grid: click or tap to place it (drag to move it), use the arrow keys, or type its coordinates. Plot points, find the point on a line, reflect points across the axes, and draw a line from its equation.",
  options: [{ label: KIND_GROUP, choices: [...KINDS, "All kinds mixed", LINE_KIND], default: 3 }],
  gen: (seed, count, opts) => {
    const r = mulberry32(seed), k = opts[0] ?? 3;
    if (k < KINDS.length) return ofKind(r, k, count);
    if (k === KINDS.length + 1) return ofKind(r, 3, count); // Draw the line
    // Mixed: the kinds in a shuffled, even rotation.
    const each = KINDS.map((_, j) => ofKind(r, j, Math.ceil(count / KINDS.length)));
    const order = shuffle(r, Array.from({ length: count }, (_, i) => i % KINDS.length));
    const used = KINDS.map(() => 0);
    return order.map((j) => each[j][used[j]++]);
  },
}];
