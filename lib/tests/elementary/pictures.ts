// SVG pictures for the elementary one-topic drills, replacing the
// Mathematica GIFs the originals pre-rendered into saab/forabgif/
// (clockgraph_HxM, equiv_fraction_*, fraction_pie/rectangle, polygon1_*,
// mixed_pies / whole_pies, number_line*). Each is a data: URI for
// Problem.image, drawn on white like the originals (the page shows .qimg on
// white in dark mode too). Pictures with id="widepic" get a wider box
// (app/globals.css).
const INK = "#14213d", RED = "#e0301e", YELLOW = "#ffd84d", BLUE = "#2f5fd0", PALE = "#f3f5f9";
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const svgDoc = (w: number, h: number, body: string, wide = false) =>
  uri(`<svg xmlns="http://www.w3.org/2000/svg"${wide ? ' id="widepic"' : ""} viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="system-ui,Helvetica,Arial,sans-serif"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`);

// readtime.cgi: DrawClock[h, min] — rim, 60 thin and 12 thick ticks, the
// numbers 1–12, hour hand at (h + min/60)·30°, minute hand at min·6°.
export function clockPicture(h: number, min: number): string {
  const c = 100, R = 88;
  const pt = (deg: number, r: number) => [c + r * Math.sin((deg * Math.PI) / 180), c - r * Math.cos((deg * Math.PI) / 180)];
  let body = `<circle cx="${c}" cy="${c}" r="${R}" fill="#fff" stroke="${INK}" stroke-width="6"/>`;
  for (let i = 0; i < 60; i++) {
    const [x1, y1] = pt(i * 6, R * 0.9), [x2, y2] = pt(i * 6, R * 0.97);
    body += `<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${INK}" stroke-width="${i % 5 ? 1 : 3.5}"/>`;
  }
  for (let i = 1; i <= 12; i++) {
    const [x, y] = pt(i * 30, R * 0.74);
    body += `<text x="${f1(x)}" y="${f1(y + 7)}" text-anchor="middle" font-size="20" fill="${INK}">${i}</text>`;
  }
  const hand = (deg: number, len: number, w: number) =>
    `<polygon points="${-w},${len * 0.3} ${w},${len * 0.3} ${w / 3},${-len} 0,${-len - 3 * w} ${-w / 3},${-len}" fill="${INK}" transform="translate(${c} ${c}) rotate(${f1(deg)})"/>`;
  body += hand(((h % 12) + min / 60) * 30, R * 0.45, 5) + hand(min * 6, R * 0.72, 3.5) + `<circle cx="${c}" cy="${c}" r="4" fill="${RED}"/>`;
  return svgDoc(200, 200, body);
}

// equivalentfraction.cgi: DrawDen[a, b] — a yellow boxes on top of b red
// boxes, both rows the same length ("how many red boxes under one yellow?").
export function barModelPicture(top: number, bottom: number): string {
  const W = 300, X = 10, H = 34;
  const row = (n: number, y: number, fill: string) => Array.from({ length: n }, (_, i) =>
    `<rect x="${f1(X + (i * W) / n)}" y="${y}" width="${f1(W / n)}" height="${H}" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>`).join("");
  return svgDoc(W + 2 * X, 2 * H + 20, row(top, 10, YELLOW) + row(bottom, 10 + H, RED));
}

const label = (x: number, y: number, s: string | number, size = 13) =>
  `<text x="${f1(x)}" y="${f1(y + size * 0.36)}" text-anchor="middle" font-size="${size}" fill="${INK}">${s}</text>`;
const slice = (cx: number, cy: number, r: number, a0: number, a1: number, fill: string, sw = 1.5) => {
  const p = (a: number) => `${f1(cx + r * Math.sin(a))} ${f1(cy - r * Math.cos(a))}`;
  return `<path d="M${cx} ${cy} L${p(a0)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1)} Z" fill="${fill}" stroke="${INK}" stroke-width="${sw}"/>`;
};
// A disk cut into `den` equal parts, the first `red` of them red.
function pie(cx: number, cy: number, r: number, den: number, red: number, numbers: boolean): string {
  if (den === 1) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${red ? RED : PALE}" stroke="${INK}" stroke-width="1.5"/>`;
  let s = "";
  for (let i = 0; i < den; i++) {
    const a0 = (2 * Math.PI * i) / den, a1 = (2 * Math.PI * (i + 1)) / den;
    s += slice(cx, cy, r, a0, a1, i < red ? RED : PALE);
    if (numbers) { const m = (a0 + a1) / 2; s += label(cx + r * 0.68 * Math.sin(m), cy - r * 0.68 * Math.cos(m), i + 1, den > 12 ? 11 : 14); }
  }
  return s;
}

// fractionforab.cgi pictures: fraction_pie{num}x{den}, fraction_rectangle{num}x{den}
// and polygon1_{num}x{den}x{sides} (den regular polygons, num of them red).
export function fractionPiePicture(num: number, den: number): string {
  return svgDoc(220, 220, pie(110, 110, 100, den, num, true));
}
export function fractionRectanglePicture(num: number, den: number): string {
  const W = 340, H = 140, x0 = 10, y0 = 10;
  const body = Array.from({ length: den }, (_, i) =>
    `<rect x="${f1(x0 + (i * W) / den)}" y="${y0}" width="${f1(W / den)}" height="${H}" fill="${i < num ? RED : YELLOW}" stroke="${INK}" stroke-width="2"/>` +
    label(x0 + ((i + 0.5) * W) / den, y0 + H / 2, i + 1)).join("");
  return svgDoc(W + 2 * x0, H + 2 * y0, body, true);
}
export function polygonSetPicture(num: number, den: number, sides: number): string {
  const cols = Math.min(den, 8), rows = Math.ceil(den / cols), S = 46, r = 20;
  let body = "";
  for (let i = 0; i < den; i++) {
    const cx = 8 + S * (i % cols) + S / 2, cy = 8 + S * Math.floor(i / cols) + S / 2;
    const pts = Array.from({ length: sides }, (_, k) => {
      const a = (2 * Math.PI * k) / sides + (sides % 2 ? 0 : Math.PI / sides);
      return `${f1(cx + r * Math.sin(a))},${f1(cy - r * Math.cos(a))}`;
    }).join(" ");
    body += `<polygon points="${pts}" fill="${i < num ? RED : BLUE}" stroke="${INK}" stroke-width="1"/>`;
  }
  return svgDoc(cols * S + 16, rows * S + 16, body, cols > 5);
}

// fractionwhole.cgi / fractionmixed.cgi: whole_pies{whole}x{den} and
// mixed_pies{whole}x{den}x{mixed} — `whole` disks of `den` red parts, then
// (mixed only) one disk with `part` of its `den` parts red, in a frame.
export function piesPicture(whole: number, den: number, part = 0): string {
  const n = whole + (part ? 1 : 0), D = 84, gap = 10, W = n * D + (n + 1) * gap, H = D + 2 * gap;
  let body = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
  for (let i = 0; i < n; i++) body += pie(gap + D / 2 + i * (D + gap), H / 2, D / 2, den, i < whole ? den : part, false);
  return svgDoc(W, H, body, n > 2);
}

// fractionnumberline.cgi: number_line{whole}x{den}x{mixed} — a number line
// from 0 to whole+1 with a dot at every 1/den, numbers at the whole numbers,
// and a red point at whole + mixed/den.
export function numberLinePicture(whole: number, den: number, mixed: number): string {
  const L = 30, Rt = 530, y = 40, end = whole + 1, X = (v: number) => L + ((Rt - L) * v) / end;
  let body = `<line x1="${L - 12}" y1="${y}" x2="${Rt + 12}" y2="${y}" stroke="${INK}" stroke-width="2"/>`;
  for (let i = 0; i <= end * den; i++) {
    const x = X(i / den);
    body += i % den === 0
      ? `<line x1="${f1(x)}" y1="${y - 9}" x2="${f1(x)}" y2="${y + 9}" stroke="${INK}" stroke-width="2"/>` + label(x, y + 28, i / den, 22)
      : `<circle cx="${f1(x)}" cy="${y}" r="4" fill="${INK}"/>`;
  }
  body += `<circle cx="${f1(X(whole + mixed / den))}" cy="${y}" r="9" fill="${RED}" stroke="${INK}" stroke-width="1"/>`;
  return svgDoc(Rt + L, 86, body, true);
}
