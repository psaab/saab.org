// SVG redraws of the elementary bank's most used pictures. The originals are GIFs that a
// script pre-rendered for the 2021–23 templates (public/banks/img/forabgif); their file names
// carry the numbers they were drawn from, so the same picture can be drawn again, sharp at any
// size and readable on a tablet:
//   ReadRuler_N, ReadRulerNearestQuarter_N      a 12-inch ruler with an arrow at N eighths
//                                               (the second kind sits a sixteenth further on)
//   number_line_time[...]H1xH2xM1xM2            a time line from H1:M1 to H2:M2
//   Rectangle[_Inches|WordProblem]WxH           a rectangle with its side lengths
//   Cross_shaped, Ushaped, Tshaped, Stairs_Shaped (and their outlined twins)
//                                               unit squares, listed in data/bankpics.json
//                                               (read from the GIFs by scripts/bank-pictures.py)
// A picture not listed here keeps its GIF. tests/bankpics.test.ts checks every redraw against
// the problems that use it (the arrow gives the answer, the squares give the area, …).
import SQUARES from "../data/bankpics.json";
import { INK, f1, svgDoc, text } from "./tests/grade3/svg";

const RED = "#d62828", BLUE = "#2f5fd0", SOFT = ["#8ecae6", "#ffd166", "#95d5b2", "#f4a6c0", "#bdb2ff", "#ffb38a"];
export interface Redraw { src: string; alt: string }

/** Where the arrow of a ruler picture points, in inches. */
export function rulerAt(name: string): number | null {
  const m = /^ReadRuler(NearestQuarter)?_(\d+)\.gif$/.exec(name);
  return m ? +m[2] / 8 + (m[1] ? 1 / 16 : 0) : null;
}
function ruler(at: number): string {
  const x = (inch: number) => 24 + inch * 56;
  let body = `<rect x="12" y="36" width="696" height="60" rx="5" fill="#fff6d8" stroke="${INK}" stroke-width="1.5"/>`;
  for (let k = 0; k <= 96; k++) {
    const len = k % 8 === 0 ? 30 : k % 4 === 0 ? 22 : k % 2 === 0 ? 15 : 9;
    body += `<line x1="${f1(x(k / 8))}" y1="36" x2="${f1(x(k / 8))}" y2="${36 + len}" stroke="${INK}" stroke-width="${k % 8 === 0 ? 1.8 : 1.1}"/>`;
  }
  for (let i = 0; i <= 12; i++) body += text(x(i), 88, String(i), { size: 15, weight: "600" });
  const ax = x(at);
  body += `<line x1="${f1(ax)}" y1="6" x2="${f1(ax)}" y2="22" stroke="${RED}" stroke-width="3"/><path d="M${f1(ax - 7)} 18 L${f1(ax + 7)} 18 L${f1(ax)} 34 Z" fill="${RED}"/>`;
  return svgDoc(720, 106, body, true);
}

/** The two times of a time-line picture, in hours from the start of its first half day. */
export function timeLine(name: string): { from: number; to: number; labels: [string, string]; twelve: string } | null {
  const m = /^number_line_time(_am_pm(_midnight)?)?(\d+)x(\d+)x(\d+)x(\d+)\.gif$/.exec(name);
  if (!m) return null;
  const [h1, h2, m1, m2] = [+m[3], +m[4], +m[5], +m[6]], cross = !!m[1];
  const clock = (h: number, min: number, half: string) => `${h}:${String(min).padStart(2, "0")}${half}`;
  const [a, b] = !cross ? ["", ""] : m[2] ? [" P.M.", " A.M."] : [" A.M.", " P.M."];
  return {
    from: (cross ? h1 % 12 : h1) + m1 / 60, to: (cross ? 12 + (h2 % 12) : h2) + m2 / 60,
    labels: [clock(h1, m1, a), clock(h2, m2, b)], twelve: !cross ? "12" : m[2] ? "Midnight" : "Noon",
  };
}
function timeLinePic(t: NonNullable<ReturnType<typeof timeLine>>): string {
  const h0 = Math.floor(t.from), h1 = Math.max(h0 + 1, Math.ceil(t.to)), x = (h: number) => 46 + ((h - h0) / (h1 - h0)) * 548;
  let body = `<line x1="14" y1="62" x2="626" y2="62" stroke="${INK}" stroke-width="1.6"/>`;
  for (let h = h0; h <= h1; h++) {
    const twelve = h % 12 === 0;
    body += `<line x1="${f1(x(h))}" y1="54" x2="${f1(x(h))}" y2="70" stroke="${BLUE}" stroke-width="${twelve ? 3 : 2}"/>`;
    body += text(x(h), 90, twelve ? t.twelve : String(h % 12), { size: twelve && t.twelve !== "12" ? 15 : 14, fill: BLUE, weight: twelve ? "700" : "500" });
  }
  const xa = x(t.from), xb = x(t.to), close = xb - xa < 110;
  body += `<circle cx="${f1(xa)}" cy="62" r="6" fill="${RED}"/><circle cx="${f1(xb)}" cy="62" r="6" fill="${RED}"/>`;
  body += text(close ? xa + 6 : xa, 38, t.labels[0], { size: 17, fill: RED, weight: "700", anchor: close ? "end" : "middle" });
  body += text(close ? xb - 6 : xb, 38, t.labels[1], { size: 17, fill: RED, weight: "700", anchor: close ? "start" : "middle" });
  return svgDoc(640, 100, body, true);
}

/** A labelled rectangle: its width, height and unit. */
export function rectangle(name: string): { w: number; h: number; unit: string } | null {
  const m = /^Rectangle(_Inches|WordProblem)?(\d+)x(\d+)\.gif$/.exec(name);
  return m ? { w: +m[2], h: +m[3], unit: m[1] === "_Inches" ? "in" : m[1] ? "m" : "cm" } : null;
}
function rectanglePic({ w, h, unit }: { w: number; h: number; unit: string }): string {
  const u = Math.min(30, 170 / Math.max(w, h)), W = w * u, H = h * u;
  const body = `<rect x="34" y="34" width="${f1(W)}" height="${f1(H)}" fill="${SOFT[1]}" stroke="${INK}" stroke-width="2"/>`
    + text(34 + W / 2, 24, `${w} ${unit}`, { size: 16, weight: "600" }) + text(34 + W + 10, 34 + H / 2 + 5, `${h} ${unit}`, { size: 16, weight: "600", anchor: "start" });
  return svgDoc(Math.ceil(34 + W + 74), Math.ceil(34 + H + 16), body);
}

/** The unit squares of a picture (rows of "0"/"1"), and whether an outline of the shape is drawn beside it. */
export function squares(name: string): { cells: string[]; outline?: boolean } | null {
  return (SQUARES as Record<string, { cells: string[]; outline?: boolean }>)[name] ?? null;
}
function squaresPic({ cells, outline }: { cells: string[]; outline?: boolean }): string {
  const rows = cells.length, cols = cells[0].length, u = cols > 9 || (outline && cols > 5) ? 24 : 34;
  const on = (r: number, c: number) => cells[r]?.[c] === "1";
  let body = "";
  const draw = (ox: number, filled: boolean) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (!on(r, c)) continue;
      const x = ox + c * u, y = 10 + r * u;
      if (filled) { body += `<rect x="${x}" y="${y}" width="${u}" height="${u}" fill="${SOFT[(r * 2 + c) % SOFT.length]}" stroke="${INK}" stroke-width="2"/>`; continue; }
      // The outline twin: only the edges with nothing on the other side.
      const edge = (x1: number, y1: number, x2: number, y2: number) => { body += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="2" stroke-linecap="square"/>`; };
      if (!on(r - 1, c)) edge(x, y, x + u, y);
      if (!on(r + 1, c)) edge(x, y + u, x + u, y + u);
      if (!on(r, c - 1)) edge(x, y, x, y + u);
      if (!on(r, c + 1)) edge(x + u, y, x + u, y + u);
    }
  };
  draw(10, true);
  if (outline) draw(10 + cols * u + 30, false);
  return svgDoc(20 + cols * u * (outline ? 2 : 1) + (outline ? 30 : 0), 20 + rows * u, body, cols * u * (outline ? 2 : 1) > 380);
}

/** The redraw of one bank picture by its file name ("ReadRuler_16.gif"), or null to keep the GIF. */
export function redraw(name: string): Redraw | null {
  const at = rulerAt(name);
  if (at !== null) return { src: ruler(at), alt: "A ruler from 0 to 12 inches, marked in eighths, with a red arrow above it" };
  const t = timeLine(name);
  if (t) return { src: timeLinePic(t), alt: `A time line with the hours marked, and red points at ${t.labels[0]} and ${t.labels[1]}` };
  const rect = rectangle(name);
  if (rect) return { src: rectanglePic(rect), alt: `A rectangle ${rect.w} ${rect.unit} wide and ${rect.h} ${rect.unit} tall` };
  const sq = squares(name);
  if (sq) return { src: squaresPic(sq), alt: `A shape made of unit squares${sq.outline ? ", with its outline drawn beside it" : ""}` };
  return null;
}

const IMG = /<img src="\/banks\/img\/forabgif\/([\w.-]+\.gif)"(?: alt="[^"]*")?>/g;
/** Imported HTML with every picture that has a redraw pointing at it. */
export const redrawPictures = (html: string) => (html.includes("/banks/img/forabgif/") ? html.replace(IMG, (all, name: string) => {
  const r = redraw(name);
  return r ? `<img src="${r.src}" alt="${r.alt}">` : all;
}) : html);
