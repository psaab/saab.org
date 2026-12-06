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
