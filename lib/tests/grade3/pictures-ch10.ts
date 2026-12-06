// Pictures for Grade 3 Chapter 10 (Time): timelines. Clocks reuse
// clockPicture from ../elementary/pictures.
import { svgDoc, text, f1, INK, RED, BLUE, GRID } from "./svg";

export interface Arc { from: number; to: number; label: string }

/**
 * A schematic timeline (marks evenly spaced, in order, like a hand-drawn
 * timeline): `marks` are the time labels under the ticks ("?" is drawn red),
 * `arcs` are jumps drawn above the line between mark indices, labelled with
 * the time that passes. An arc spanning several marks is drawn higher.
 */
export function timelinePicture(marks: string[], arcs: Arc[]): string {
  const W = 420, L = 50, R = 370, y = 104, n = marks.length;
  const X = (i: number) => (n === 1 ? (L + R) / 2 : L + ((R - L) * i) / (n - 1));
  let b = `<line x1="${L - 30}" y1="${y}" x2="${R + 30}" y2="${y}" stroke="${INK}" stroke-width="2.5"/>`;
  b += `<polygon points="${R + 38},${y} ${R + 28},${y - 5} ${R + 28},${y + 5}" fill="${INK}"/>`;
  marks.forEach((m, i) => {
    const x = X(i);
    b += `<line x1="${x}" y1="${y - 8}" x2="${x}" y2="${y + 8}" stroke="${INK}" stroke-width="2.5"/>`;
    b += text(x, y + 28, m, { size: 14, fill: m === "?" ? RED : INK, weight: m === "?" ? "bold" : undefined });
  });
  for (const a of arcs) {
    const x1 = X(a.from), x2 = X(a.to), span = a.to - a.from, h = span === 1 && n > 2 ? 46 : 92;
    const peak = y - 6 - h / 2, colour = a.label === "?" ? RED : BLUE;
    b += `<path d="M${x1} ${y - 6} Q${(x1 + x2) / 2} ${y - 6 - h} ${x2} ${y - 6}" fill="none" stroke="${colour}" stroke-width="2"/>`;
    // arrowhead along the curve's end tangent (from the control point to the end)
    const dx = x2 - (x1 + x2) / 2, dy = h, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, ey = y - 6;
    const p1 = [x2 - 11 * ux - 5 * uy, ey - 11 * uy + 5 * ux], p2 = [x2 - 11 * ux + 5 * uy, ey - 11 * uy - 5 * ux];
    b += `<polygon points="${f1(x2)},${f1(ey)} ${f1(p1[0])},${f1(p1[1])} ${f1(p2[0])},${f1(p2[1])}" fill="${colour}"/>`;
    b += `<rect x="${(x1 + x2) / 2 - 42}" y="${peak - 21}" width="84" height="18" fill="#fff"/>`;
    b += text((x1 + x2) / 2, peak - 7, a.label, { size: 14, fill: colour, weight: "bold" });
  }
  return svgDoc(W, 150, `<rect x="4" y="4" width="${W - 8}" height="142" fill="none" stroke="${GRID}" stroke-width="1" rx="8"/>` + b);
}
