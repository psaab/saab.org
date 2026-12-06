// Pictures for Grade 3 Chapter 11 (Graphs and Line Plots): picture graphs
// with a key, bar graphs with a scale (vertical or horizontal), inch rulers
// with ½ and ¼ marks, and line plots with X marks. All drawn from the data,
// so the picture always matches the numbers in the question.
import { svgDoc, text, f1, INK, RED, YELLOW, BLUE, GREEN, ORANGE, GRID } from "./svg";

// ---------------------------------------------------------------- picture graphs
export type Sym = "circle" | "star" | "square";
export const SYMBOL_CHAR: Record<Sym, string> = { circle: "●", star: "★", square: "■" };
export const SYMBOL_NAME: Record<Sym, string> = { circle: "circle", star: "star", square: "square" };
const SYM_FILL: Record<Sym, string> = { circle: ORANGE, star: YELLOW, square: GREEN };

function star(R: number, r: number): string {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5, rad = i % 2 ? r : R;
    return `${f1(rad * Math.sin(a))},${f1(-rad * Math.cos(a) + 1)}`;
  }).join(" ");
}
/** One symbol centred at (x, y); `half` keeps only its left half. */
export function symbol(kind: Sym, x: number, y: number, half = false): string {
  const st = `fill="${SYM_FILL[kind]}" stroke="${INK}" stroke-width="1.5"`;
  const s = kind === "circle" ? `<circle r="11" ${st}/>` : kind === "square" ? `<rect x="-10" y="-10" width="20" height="20" ${st}/>` : `<polygon points="${star(13, 5.5)}" ${st}/>`;
  const cut = half ? `<line x1="0" y1="-12" x2="0" y2="12" stroke="${INK}" stroke-width="1.5"/>` : "";
  return `<g transform="translate(${f1(x)} ${f1(y)})">${half ? `<g clip-path="url(#half)">${s}</g>${kind === "star" ? "" : cut}` : s}</g>`;
}

export interface PictureGraph {
  title: string; cats: string[]; counts: number[]; // counts in symbols (whole or ending in .5)
  scale: number; sym: Sym; unit: string; unknown?: number; // row drawn as "?"
}
export function pictureGraph(o: PictureGraph): string {
  const n = o.cats.length, rowH = 36, top = 44, lab = 108, gap = 30;
  const most = Math.max(...o.counts.map(Math.ceil), 4), W = Math.min(420, Math.max(330, lab + 16 + most * gap + 10)), H = top + n * rowH + 52;
  let b = `<defs><clipPath id="half"><rect x="-14" y="-14" width="14" height="28"/></clipPath></defs>`;
  b += text(W / 2, 26, o.title, { size: 17, weight: "bold" });
  b += `<rect x="8" y="${top}" width="${W - 16}" height="${n * rowH}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
  b += `<line x1="${lab}" y1="${top}" x2="${lab}" y2="${top + n * rowH}" stroke="${INK}" stroke-width="1.5"/>`;
  o.cats.forEach((c, i) => {
    const y = top + i * rowH + rowH / 2;
    if (i) b += `<line x1="8" y1="${top + i * rowH}" x2="${W - 8}" y2="${top + i * rowH}" stroke="${GRID}" stroke-width="1"/>`;
    b += text(lab - 8, y + 5, c, { size: 14, anchor: "end" });
    if (i === o.unknown) { b += text(lab + 24, y + 7, "?", { size: 20, weight: "bold", fill: RED }); return; }
    const whole = Math.floor(o.counts[i]);
    for (let j = 0; j < whole; j++) b += symbol(o.sym, lab + 22 + j * gap, y);
    if (o.counts[i] > whole) b += symbol(o.sym, lab + 22 + whole * gap, y, true);
  });
  const ky = top + n * rowH + 30;
  b += text(20, ky + 5, "Key:", { size: 14, anchor: "start", weight: "bold" }) + symbol(o.sym, 74, ky) + text(94, ky + 5, `stands for ${o.scale} ${o.unit}`, { size: 14, anchor: "start" });
  return svgDoc(W, H, b);
}

// ---------------------------------------------------------------- bar graphs
export interface BarGraph {
  title: string; cats: string[]; values: number[]; scale: number;
  valueLabel: string; horizontal?: boolean; small?: boolean;
}
/** The top of the value axis: a grid line above the tallest bar. */
export const axisTop = (values: number[], scale: number) => (Math.floor(Math.max(...values) / scale) + 1) * scale;
export function barGraph(o: BarGraph): string {
  const n = o.cats.length, top = axisTop(o.values, o.scale), lines = top / o.scale, fs = o.small ? 11.5 : 13;
  const W = o.small ? 300 : 400, H = o.small ? 200 : 300;
  let b = text(W / 2, 22, o.title, { size: o.small ? 15 : 17, weight: "bold" });
  if (!o.horizontal) {
    const x0 = 58, x1 = W - 12, yT = 40, y0 = H - 30, ph = y0 - yT, slot = (x1 - x0) / n, bw = slot * 0.56;
    for (let i = 0; i <= lines; i++) {
      const y = y0 - (i * ph) / lines;
      b += `<line x1="${x0}" y1="${f1(y)}" x2="${x1}" y2="${f1(y)}" stroke="${GRID}" stroke-width="1"/>` + text(x0 - 6, y + 4.5, String(i * o.scale), { size: fs, anchor: "end" });
    }
    o.values.forEach((v, i) => {
      const h = (v / top) * ph, x = x0 + slot * i + (slot - bw) / 2;
      b += `<rect class="bar" x="${f1(x)}" y="${f1(y0 - h)}" width="${f1(bw)}" height="${f1(h)}" fill="${BLUE}" stroke="${INK}" stroke-width="1.2"/>`;
      b += text(x0 + slot * (i + 0.5), y0 + 18, o.cats[i], { size: fs });
    });
    b += `<line x1="${x0}" y1="${yT - 6}" x2="${x0}" y2="${y0}" stroke="${INK}" stroke-width="2"/><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y0}" stroke="${INK}" stroke-width="2"/>`;
    b += `<text transform="translate(15 ${f1((yT + y0) / 2)}) rotate(-90)" font-size="${fs}" text-anchor="middle" fill="${INK}">${o.valueLabel}</text>`;
  } else {
    const x0 = o.small ? 84 : 96, x1 = W - 18, yT = 38, y0 = H - 44, pw = x1 - x0, slot = (y0 - yT) / n, bh = slot * 0.56;
    for (let i = 0; i <= lines; i++) {
      const x = x0 + (i * pw) / lines;
      b += `<line x1="${f1(x)}" y1="${yT}" x2="${f1(x)}" y2="${y0}" stroke="${GRID}" stroke-width="1"/>` + text(x, y0 + 16, String(i * o.scale), { size: fs });
    }
    o.values.forEach((v, i) => {
      const w = (v / top) * pw, y = yT + slot * i + (slot - bh) / 2;
      b += `<rect class="bar" x="${x0}" y="${f1(y)}" width="${f1(w)}" height="${f1(bh)}" fill="${BLUE}" stroke="${INK}" stroke-width="1.2"/>`;
      b += text(x0 - 6, yT + slot * (i + 0.5) + 4.5, o.cats[i], { size: fs, anchor: "end" });
    });
    b += `<line x1="${x0}" y1="${yT}" x2="${x0}" y2="${y0}" stroke="${INK}" stroke-width="2"/><line x1="${x0}" y1="${y0}" x2="${x1 + 6}" y2="${y0}" stroke="${INK}" stroke-width="2"/>`;
    b += text((x0 + x1) / 2, H - 8, o.valueLabel, { size: fs });
  }
  return svgDoc(W, H, b);
}

// ---------------------------------------------------------------- rulers
export type Thing = "pencil" | "crayon" | "ribbon" | "line segment" | "straw";
export const PPI = 60;
/** An inch ruler (0–`inches`, marks every 1/`parts` inch) with `thing` above it from `start` to `start + len` inches. */
export function rulerPicture(o: { start: number; len: number; parts: 2 | 4; thing: Thing; inches?: number }): string {
  const inches = o.inches ?? 6, X0 = 24, W = 2 * X0 + inches * PPI, ry = 84, rh = 52, cy = 46;
  const X = (v: number) => X0 + v * PPI, xa = X(o.start), xb = X(o.start + o.len);
  let b = `<rect x="${X0 - 14}" y="${ry}" width="${inches * PPI + 28}" height="${rh}" rx="3" fill="#fbe6a2" stroke="${INK}" stroke-width="1.5"/>`;
  for (let i = 0; i <= inches * 4; i++) {
    if (o.parts === 2 && i % 2) continue;
    const len = i % 4 === 0 ? 24 : i % 2 === 0 ? 16 : 10, x = X(i / 4);
    b += `<line class="tick" x1="${f1(x)}" y1="${ry}" x2="${f1(x)}" y2="${ry + len}" stroke="${INK}" stroke-width="${i % 4 ? 1.2 : 2}"/>`;
    if (i % 4 === 0) b += text(x, ry + 42, String(i / 4), { size: 15, weight: "bold" });
  }
  b += text(X(0.5), ry + 45, "inches", { size: 10 });
  b += `<line x1="${f1(xa)}" y1="${cy}" x2="${f1(xa)}" y2="${ry}" stroke="${GRID}" stroke-width="1.2" stroke-dasharray="3 3"/><line x1="${f1(xb)}" y1="${cy}" x2="${f1(xb)}" y2="${ry}" stroke="${GRID}" stroke-width="1.2" stroke-dasharray="3 3"/>`;
  const P = (pts: [number, number][]) => pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ");
  switch (o.thing) {
    case "pencil":
      b += `<rect x="${f1(xa)}" y="${cy - 8}" width="10" height="16" rx="3" fill="#f4a7b9" stroke="${INK}"/>`
        + `<rect x="${f1(xa + 10)}" y="${cy - 8}" width="7" height="16" fill="#b9bec8" stroke="${INK}"/>`
        + `<rect x="${f1(xa + 17)}" y="${cy - 8}" width="${f1(xb - xa - 39)}" height="16" fill="${YELLOW}" stroke="${INK}"/>`
        + `<polygon points="${P([[xb - 22, cy - 8], [xb, cy], [xb - 22, cy + 8]])}" fill="#f1c890" stroke="${INK}"/>`
        + `<polygon points="${P([[xb - 7, cy - 2.6], [xb, cy], [xb - 7, cy + 2.6]])}" fill="${INK}"/>`;
      break;
    case "crayon":
      b += `<rect x="${f1(xa)}" y="${cy - 9}" width="${f1(xb - xa - 16)}" height="18" rx="2" fill="${RED}" stroke="${INK}"/>`
        + `<rect x="${f1(xa + 8)}" y="${cy - 9}" width="${f1(Math.max(0, xb - xa - 40))}" height="18" fill="#fff" fill-opacity="0.35"/>`
        + `<polygon points="${P([[xb - 16, cy - 9], [xb, cy - 3], [xb, cy + 3], [xb - 16, cy + 9]])}" fill="${RED}" stroke="${INK}"/>`;
      break;
    case "ribbon":
      b += `<polygon points="${P([[xa, cy - 8], [xb, cy - 8], [xb - 7, cy], [xb, cy + 8], [xa, cy + 8], [xa + 7, cy]])}" fill="${GREEN}" stroke="${INK}"/>`;
      break;
    case "straw":
      b += `<rect x="${f1(xa)}" y="${cy - 5}" width="${f1(xb - xa)}" height="10" fill="#fff" stroke="${INK}"/>`;
      for (let x = xa + 6; x < xb - 4; x += 12) b += `<line x1="${f1(x)}" y1="${cy + 5}" x2="${f1(x + 8)}" y2="${cy - 5}" stroke="${RED}" stroke-width="3"/>`;
      break;
    default:
      b += `<line x1="${f1(xa)}" y1="${cy}" x2="${f1(xb)}" y2="${cy}" stroke="${INK}" stroke-width="3"/><circle cx="${f1(xa)}" cy="${cy}" r="4.5" fill="${INK}"/><circle cx="${f1(xb)}" cy="${cy}" r="4.5" fill="${INK}"/>`;
  }
  return svgDoc(W, 150, b);
}

// ---------------------------------------------------------------- line plots
/** 2.75 -> "2¾", 0.5 -> "½". */
export const mixPlain = (x: number) => {
  const w = Math.floor(x + 1e-9), q = Math.round((x - w) * 4), f = ["", "¼", "½", "¾"][q];
  return w === 0 && q ? f : `${w}${f}`;
};
/** A line plot: ticks at lo, lo + step, …; counts[i] X marks above tick i. */
export function linePlot(o: { lo: number; step: number; counts: number[]; title: string; caption?: string }): string {
  const n = o.counts.length, sp = n > 7 ? 42 : 48, L = 44, W = Math.max(300, 2 * L + (n - 1) * sp), xh = 19;
  const yA = 40 + Math.max(4, ...o.counts) * xh + 6, H = yA + 58, x = (i: number) => (W - (n - 1) * sp) / 2 + i * sp;
  let b = text(W / 2, 24, o.title, { size: 16, weight: "bold" });
  b += `<line x1="${f1(x(0) - 24)}" y1="${yA}" x2="${f1(x(n - 1) + 24)}" y2="${yA}" stroke="${INK}" stroke-width="2"/>`;
  b += `<polygon points="${f1(x(0) - 30)},${yA} ${f1(x(0) - 21)},${yA - 5} ${f1(x(0) - 21)},${yA + 5}" fill="${INK}"/><polygon points="${f1(x(n - 1) + 30)},${yA} ${f1(x(n - 1) + 21)},${yA - 5} ${f1(x(n - 1) + 21)},${yA + 5}" fill="${INK}"/>`;
  o.counts.forEach((c, i) => {
    const xi = x(i);
    b += `<line x1="${f1(xi)}" y1="${yA - 7}" x2="${f1(xi)}" y2="${yA + 7}" stroke="${INK}" stroke-width="2"/>` + text(xi, yA + 25, mixPlain(o.lo + i * o.step), { size: 16 });
    for (let j = 0; j < c; j++) {
      const cy = yA - 18 - j * xh;
      b += `<path class="xm" d="M${f1(xi - 6)} ${f1(cy - 6)}L${f1(xi + 6)} ${f1(cy + 6)}M${f1(xi + 6)} ${f1(cy - 6)}L${f1(xi - 6)} ${f1(cy + 6)}" stroke="${RED}" stroke-width="2.6" stroke-linecap="round"/>`;
    }
  });
  b += text(W / 2, H - 10, o.caption ?? "Length (inches)", { size: 14 });
  return svgDoc(W, H, b);
}
