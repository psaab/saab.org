// Pictures for Chapter 8 (mass and liquid volume): a dial scale with a
// pointer, a two-pan balance, a measuring beaker with a marked scale and
// a liquid level, and bar models. All parametric; the pointer / level is
// drawn exactly at the value.
import { svgDoc, text, f1, INK, RED, BLUE, PALE, GRID, YELLOW, ORANGE, GREEN } from "./svg";

const num = (n: number) => (n >= 1000 ? `${Math.floor(n / 1000)},${String(n % 1000).padStart(3, "0")}` : String(n));

/** A kitchen dial scale reading `value` (in the dial's unit step: grams).
 *  max/major/minor in grams; unit "kg" labels the majors in kilograms. */
export function dialPicture(o: { max: number; major: number; minor: number; value: number; unit: "kg" | "g" }): string {
  const W = 260, H = 290, cx = 130, cy = 172, R = 100;
  const ang = (v: number) => ((-150 + (300 * v) / o.max) * Math.PI) / 180;
  const pt = (v: number, r: number) => [cx + r * Math.sin(ang(v)), cy - r * Math.cos(ang(v))];
  let b = "";
  // pan and body
  b += `<rect x="40" y="18" width="180" height="12" rx="6" fill="${GRID}" stroke="${INK}" stroke-width="2"/>`;
  b += `<rect x="118" y="30" width="24" height="18" fill="${GRID}" stroke="${INK}" stroke-width="2"/>`;
  b += `<rect x="14" y="48" width="232" height="236" rx="26" fill="${ORANGE}" stroke="${INK}" stroke-width="2.5"/>`;
  b += `<circle cx="${cx}" cy="${cy}" r="${R + 8}" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`;
  const n = Math.round(o.max / o.minor);
  for (let i = 0; i <= n; i++) {
    const v = i * o.minor, major = v % o.major === 0, half = !major && (2 * v) % o.major === 0;
    const len = major ? 14 : half ? 10 : 6;
    const [x1, y1] = pt(v, R), [x2, y2] = pt(v, R - len);
    b += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${INK}" stroke-width="${major ? 2.2 : 1.2}"/>`;
    if (major) {
      const lab = o.unit === "kg" ? String(v / 1000) : num(v);
      const [x, y] = pt(v, R - (o.unit === "kg" ? 26 : 30));
      b += text(x, y + 4.5, lab, { size: o.unit === "kg" ? 15 : 11.5, weight: "600" });
    }
  }
  b += text(cx, cy + 48, o.unit, { size: 18, weight: "700" });
  const [px, py] = pt(o.value, R - 6), a0 = ang(o.value), tx = cx - 14 * Math.sin(a0), ty = cy + 14 * Math.cos(a0);
  b += `<line x1="${f1(tx)}" y1="${f1(ty)}" x2="${f1(px)}" y2="${f1(py)}" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>`;
  b += `<circle cx="${cx}" cy="${cy}" r="6" fill="${RED}" stroke="${INK}" stroke-width="1.5"/>`;
  return svgDoc(W, H, b);
}

export interface Thing { name: string; shape: "ball" | "box" | "bag" }
function drawThing(t: Thing, x: number, y: number, color: string): string {
  // (x, y) = bottom middle
  if (t.shape === "ball") return `<circle cx="${x}" cy="${y - 22}" r="22" fill="${color}" stroke="${INK}" stroke-width="2"/>`;
  if (t.shape === "box") return `<rect x="${x - 30}" y="${y - 40}" width="60" height="40" fill="${color}" stroke="${INK}" stroke-width="2"/><line x1="${x}" y1="${y - 40}" x2="${x}" y2="${y}" stroke="${INK}" stroke-width="1"/>`;
  return `<path d="M${x - 28} ${y} L${x - 22} ${y - 40} L${x + 22} ${y - 40} L${x + 28} ${y} Z" fill="${color}" stroke="${INK}" stroke-width="2"/><rect x="${x - 24}" y="${y - 46}" width="48" height="7" fill="${color}" stroke="${INK}" stroke-width="1.5"/>`;
}
function weightBlocks(ws: number[], cx: number, y: number): string {
  // at most three blocks side by side; more go on a second row on top
  const wd = (w: number) => (w >= 1000 ? 40 : w >= 500 ? 37 : 35), ht = (w: number) => (w >= 1000 ? 28 : w >= 500 ? 25 : 22);
  let s = "", base = y;
  for (let i = 0; i < ws.length; i += 3) {
    const row = ws.slice(i, i + 3), total = row.reduce((t, w) => t + wd(w) + 3, -3);
    let x = cx - total / 2;
    for (const w of row) {
      const d = wd(w), h = ht(w);
      s += `<path d="M${f1(x)} ${base} L${f1(x + 4)} ${base - h} L${f1(x + d - 4)} ${base - h} L${f1(x + d)} ${base} Z" fill="${PALE}" stroke="${INK}" stroke-width="1.8"/>`;
      s += text(x + d / 2, base - h / 2 + 4, w >= 1000 ? `${w / 1000} kg` : `${w} g`, { size: 9.5, weight: "700" });
      x += d + 3;
    }
    base -= Math.max(...row.map(ht));
  }
  return s;
}
/** A two-pan balance. `tilt` > 0: the left side is lower (heavier). Left pan: a thing (or n things), right: weights or a thing. */
export function balancePicture(o: { left: { thing: Thing; count?: number; color?: string } | { weights: number[] }; right: { thing: Thing; count?: number; color?: string } | { weights: number[] }; tilt?: number }): string {
  const W = 400, H = 240, cx = 200, beamY = 80, half = 120, tilt = o.tilt ?? 0;
  const a = (tilt * 8 * Math.PI) / 180, dy = half * Math.sin(a), dx = half * Math.cos(a);
  const L = [cx - dx, beamY + dy], Rt = [cx + dx, beamY - dy];
  let b = `<path d="M${cx - 60} 232 L${cx + 60} 232 L${cx + 50} 220 L${cx - 50} 220 Z" fill="${GRID}" stroke="${INK}" stroke-width="2"/>`;
  b += `<rect x="${cx - 6}" y="${beamY}" width="12" height="140" fill="${GRID}" stroke="${INK}" stroke-width="2"/>`;
  b += `<line x1="${f1(L[0])}" y1="${f1(L[1])}" x2="${f1(Rt[0])}" y2="${f1(Rt[1])}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
  b += `<polygon points="${cx - 9},${beamY - 14} ${cx + 9},${beamY - 14} ${cx},${beamY - 2}" fill="${RED}"/>`;
  b += `<circle cx="${cx}" cy="${beamY}" r="5" fill="${YELLOW}" stroke="${INK}" stroke-width="1.5"/>`;
  const pan = (end: number[], side: typeof o.left) => {
    const px = end[0], py = end[1] + 80;
    let s = `<line x1="${f1(px)}" y1="${f1(end[1])}" x2="${f1(px - 58)}" y2="${f1(py)}" stroke="${INK}" stroke-width="1.3"/><line x1="${f1(px)}" y1="${f1(end[1])}" x2="${f1(px + 58)}" y2="${f1(py)}" stroke="${INK}" stroke-width="1.3"/>`;
    if ("weights" in side) s += weightBlocks(side.weights, px, py);
    else {
      const c = side.count ?? 1, sp = c === 1 ? 0 : Math.min(30, 108 / (c - 1));
      for (let i = 0; i < c; i++) s += side.thing.shape === "ball"
        ? `<circle cx="${f1(px + (i - (c - 1) / 2) * sp)}" cy="${f1(py - (c > 1 ? 13 : 22))}" r="${c > 1 ? 13 : 22}" fill="${side.color ?? GREEN}" stroke="${INK}" stroke-width="2"/>`
        : drawThing(side.thing, px + (i - (c - 1) / 2) * sp, py, side.color ?? GREEN);
    }
    s += `<path d="M${f1(px - 66)} ${f1(py)} L${f1(px + 66)} ${f1(py)} L${f1(px + 52)} ${f1(py + 10)} L${f1(px - 52)} ${f1(py + 10)} Z" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/>`;
    return s;
  };
  b += pan(L, o.left) + pan(Rt, o.right);
  return svgDoc(W, H, b, true);
}

/** A measuring beaker: max/major/minor in mL, liquid up to `value` mL. unit "L": majors labelled in liters. */
export function beakerPicture(o: { max: number; major: number; minor: number; value: number; unit: "mL" | "L"; color?: string }): string {
  const W = 230, H = 300, x0 = 92, x1 = 196, yB = 280, yT = 46, top = 22;
  const y = (v: number) => yB - ((yB - yT) * v) / o.max;
  let b = "";
  b += `<rect x="${x0}" y="${f1(y(o.value))}" width="${x1 - x0}" height="${f1(yB - y(o.value))}" fill="${o.color ?? "#9fd3f5"}"/>`;
  b += `<line x1="${x0}" y1="${f1(y(o.value))}" x2="${x1}" y2="${f1(y(o.value))}" stroke="${BLUE}" stroke-width="2"/>`;
  b += `<path d="M${x0 - 10} ${top} L${x0} ${top + 10} L${x0} ${yB} L${x1} ${yB} L${x1} ${top}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  const n = Math.round(o.max / o.minor);
  for (let i = 1; i <= n; i++) {
    const v = i * o.minor, major = v % o.major === 0, half = !major && (2 * v) % o.major === 0;
    const len = major ? 26 : half ? 18 : 11;
    b += `<line x1="${x0}" y1="${f1(y(v))}" x2="${x0 + len}" y2="${f1(y(v))}" stroke="${INK}" stroke-width="${major ? 2 : 1.2}"/>`;
    if (major) b += text(x0 - 6, y(v) + 4.5, o.unit === "L" ? `${v / 1000} L` : `${num(v)} mL`, { size: 12, anchor: "end", weight: "600" });
  }
  if (o.unit === "mL") b += text(x0 - 6, yB + 4.5, "0", { size: 12, anchor: "end", weight: "600" });
  return svgDoc(W, H, b);
}

/** Bar model. "parts": one bar of two parts, total = "?" (or a part = "?").
 *  "compare": a longer bar and a shorter bar, with the difference marked. */
export function barModelPicture(o: { kind: "parts"; names: [string]; a: number; b: number; la: string; lb: string; lt: string } | { kind: "compare"; names: [string, string]; a: number; b: number; la: string; lb: string; ld: string }): string {
  const W = 400, X = 90, BW = 280;
  let b = "";
  if (o.kind === "parts") {
    const wa = (BW * o.a) / (o.a + o.b), yb = 50;
    b += text(X - 8, yb + 21, o.names[0], { size: 13, anchor: "end", weight: "600" });
    b += `<rect x="${X}" y="${yb}" width="${f1(wa)}" height="30" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/><rect x="${f1(X + wa)}" y="${yb}" width="${f1(BW - wa)}" height="30" fill="#bfe3c9" stroke="${INK}" stroke-width="2"/>`;
    b += brace(X, X + wa, yb - 4, true) + text(X + wa / 2, yb - 26, o.la, { size: 13 });
    b += brace(X + wa, X + BW, yb - 4, true) + text(X + wa + (BW - wa) / 2, yb - 26, o.lb, { size: 13 });
    b += brace(X, X + BW, yb + 34, false) + text(X + BW / 2, yb + 64, o.lt, { size: 14, weight: "700" });
    return svgDoc(W, 130, b, true);
  }
  const big = Math.max(o.a, o.b), wa = (BW * o.a) / big, wb = (BW * o.b) / big, y1 = 40, y2 = 100;
  b += text(X - 8, y1 + 21, o.names[0], { size: 13, anchor: "end", weight: "600" }) + text(X - 8, y2 + 21, o.names[1], { size: 13, anchor: "end", weight: "600" });
  b += `<rect x="${X}" y="${y1}" width="${f1(wa)}" height="30" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/>`;
  b += `<rect x="${X}" y="${y2}" width="${f1(wb)}" height="30" fill="#bfe3c9" stroke="${INK}" stroke-width="2"/>`;
  b += brace(X, X + wa, y1 - 4, true) + text(X + wa / 2, y1 - 26, o.la, { size: 13 });
  b += brace(X, X + wb, y2 + 34, false) + text(X + wb / 2, y2 + 64, o.lb, { size: 13 });
  const [s, e] = [Math.min(wa, wb), Math.max(wa, wb)];
  const yd = o.a > o.b ? y2 : y1;
  b += `<rect x="${f1(X + s)}" y="${yd}" width="${f1(e - s)}" height="30" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  b += text(X + (s + e) / 2, yd + 20, o.ld, { size: 13, weight: "700" });
  return svgDoc(W, 180, b, true);
}
function brace(xa: number, xb: number, y: number, up: boolean): string {
  const d = up ? -8 : 8, m = (xa + xb) / 2;
  return `<path d="M${f1(xa)} ${y} Q${f1(xa)} ${y + d} ${f1(xa + 8)} ${y + d} L${f1(m - 6)} ${y + d} Q${f1(m)} ${y + d} ${f1(m)} ${y + 2 * d} Q${f1(m)} ${y + d} ${f1(m + 6)} ${y + d} L${f1(xb - 8)} ${y + d} Q${f1(xb)} ${y + d} ${f1(xb)} ${y}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
}
