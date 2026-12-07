// Graph specification attached to a Problem; rendered as SVG by
// components/FunctionGraph (replaces the original Mathematica GIF graphs).
export interface GraphSpec {
  fn: "sin" | "cos" | "tan" | "sec" | "csc" | "x2" | "x3" | "line" | "abs" | "sqrt" | "exp" | "piece" | "inv" | "none";
  point?: [number, number]; // a marked dot (e.g. reading off coordinates)
  a?: number; b?: number;
  xMin: number; xMax: number; yMin: number; yMax: number;
  markX?: number;
}
export const FN: Record<GraphSpec["fn"], (x: number, a: number, b: number) => number> = {
  sin: (x) => Math.sin(x), cos: (x) => Math.cos(x),
  tan: (x) => Math.tan(x), sec: (x) => 1 / Math.cos(x), csc: (x) => 1 / Math.sin(x),
  x2: (x, a, b) => a * x * x + b, x3: (x, a) => a * x * x * x,
  line: (x, a, b) => a * x + b, abs: (x) => Math.abs(x),
  sqrt: (x) => Math.sqrt(Math.max(0, x)), exp: (x) => Math.exp(x),
  piece: (x, a, b) => (x < a ? b : b + 2), inv: (x) => 1 / x, none: () => NaN,
};
export const graphValue = (g: GraphSpec, x: number) => FN[g.fn](x, g.a ?? 1, g.b ?? 0);

// ---- Text description (screen readers; P1-9) ----
// What the picture shows, in words, plus a table of sampled values, so a
// graph-reading problem can be answered without seeing the plot. It says no
// more than the picture does: the family, where the curve crosses the axes
// inside the window, the marked point, where it rises or falls, the ranges.

const r2 = (v: number) => Math.round(v * 100) / 100;
const num = (v: number) => {
  const s = String(r2(v) === 0 ? 0 : r2(v));
  return s.startsWith("-") ? `minus ${s.slice(1)}` : s;
};
const pt = (x: number, y: number) => `(${num(x)}, ${num(y)})`;

function family(g: GraphSpec): string {
  const a = g.a ?? 1, b = g.b ?? 0;
  switch (g.fn) {
    case "line": return a === 0 ? `a horizontal straight line at y = ${num(b)}` : `a straight line with slope ${num(a)}`;
    case "x2": return a === 0 ? `a horizontal straight line at y = ${num(b)}` : `a parabola opening ${a > 0 ? "upward" : "downward"} with its vertex at ${pt(0, b)}`;
    case "x3": return "a cubic curve (an S shape) through the origin";
    case "abs": return "a V shape with its corner at the origin";
    case "sqrt": return "a square-root curve starting at the origin and rising more and more slowly";
    case "exp": return "an exponential curve, rising faster and faster, crossing the y-axis at 1";
    case "inv": return "a hyperbola in two branches, with the axes as asymptotes";
    case "sin": return "a sine wave between minus 1 and 1";
    case "cos": return "a cosine wave between minus 1 and 1";
    case "tan": return "a tangent curve: rising branches separated by vertical asymptotes";
    case "sec": return "a secant curve: U-shaped branches separated by vertical asymptotes";
    case "csc": return "a cosecant curve: U-shaped branches separated by vertical asymptotes";
    case "piece": return `a step: y = ${num(b)} for x less than ${num(a)}, then y = ${num(b + 2)} from x = ${num(a)} on`;
    case "none": return "";
  }
}

/** Sample x values: whole numbers (or halves on a narrow window) inside the window, at most 11. */
function sampleXs(g: GraphSpec): number[] {
  const span = g.xMax - g.xMin;
  const steps = [0.5, 1, 2, 5, 10, Math.PI / 2, Math.PI];
  const trig = ["sin", "cos", "tan", "sec", "csc"].includes(g.fn);
  const cands = trig ? [Math.PI / 4, Math.PI / 2, Math.PI] : steps.filter((s) => s !== Math.PI / 2 && s !== Math.PI);
  const step = cands.find((s) => span / s <= 10) ?? span / 10;
  const xs: number[] = [];
  for (let x = Math.ceil(g.xMin / step) * step; x <= g.xMax + 1e-9; x += step) xs.push(r2(x));
  return xs;
}

export function describeGraph(g: GraphSpec): { summary: string; rows: [number, number][] } {
  const parts: string[] = [];
  const fam = family(g);
  parts.push(fam ? `Graph of ${fam}.` : "A coordinate grid.");
  parts.push(`The x-axis runs from ${num(g.xMin)} to ${num(g.xMax)} and the y-axis from ${num(g.yMin)} to ${num(g.yMax)}.`);
  const rows: [number, number][] = [];
  if (g.fn !== "none") {
    const inY = (y: number) => Number.isFinite(y) && y >= g.yMin && y <= g.yMax && Math.abs(y) < 1e6;
    for (const x of sampleXs(g)) {
      const y = graphValue(g, x);
      // Near an asymptote (tan/sec/csc/inv) the value is huge or undefined: leave it out.
      if (inY(y)) rows.push([x, r2(y)]);
    }
    // Where it crosses the axes, inside the window.
    if (g.xMin <= 0 && g.xMax >= 0) {
      const y0 = graphValue(g, 0);
      if (inY(y0) && !(g.fn === "piece")) parts.push(`It crosses the y-axis at ${pt(0, y0)}.`);
    }
    const roots: number[] = [];
    const N = 600;
    let px = g.xMin, py = graphValue(g, px);
    for (let i = 1; i <= N; i++) {
      const x = g.xMin + (i / N) * (g.xMax - g.xMin), y = graphValue(g, x);
      if (Number.isFinite(py) && Number.isFinite(y) && Math.abs(py) < 50 && Math.abs(y) < 50) {
        if (y === 0) roots.push(x);
        else if (py !== 0 && Math.sign(py) !== Math.sign(y)) roots.push(px - (py * (x - px)) / (y - py));
      }
      px = x; py = y;
    }
    const uniq = roots.map(r2).filter((x, i, a) => a.indexOf(x) === i && Math.abs(graphValue(g, x)) < 0.05);
    if (uniq.length && uniq.length <= 6) parts.push(`It crosses the x-axis at x = ${uniq.map(num).join(", ")}.`);
    else if (uniq.length > 6) parts.push(`It crosses the x-axis ${uniq.length} times.`);
    // Rising or falling, for the monotonic families.
    const a = g.a ?? 1;
    const trend = g.fn === "line" ? (a > 0 ? "rises from left to right" : a < 0 ? "falls from left to right" : "")
      : g.fn === "x2" ? (a > 0 ? "falls until x = 0, then rises" : a < 0 ? "rises until x = 0, then falls" : "")
        : g.fn === "x3" ? (a > 0 ? "rises from left to right" : "falls from left to right")
          : g.fn === "abs" ? "falls until x = 0, then rises"
            : g.fn === "exp" || g.fn === "sqrt" ? "rises from left to right" : "";
    if (trend) parts.push(`The curve ${trend}.`);
    if (g.markX !== undefined) {
      const y = graphValue(g, g.markX);
      if (Number.isFinite(y)) parts.push(`A point is marked on the curve at ${pt(g.markX, y)}.`);
    }
  }
  if (g.point) parts.push(`One point is marked, at ${pt(g.point[0], g.point[1])}.`);
  if (rows.length) parts.push("A table of values follows.");
  return { summary: parts.join(" "), rows };
}
