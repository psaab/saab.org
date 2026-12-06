// Grade 3 supplementary topic — Congruent Figures and Symmetry (cf. Workbook
// 3B, 2018, Chapter 18 lessons 2–3): figures made of grid squares that are
// slid, flipped or turned (still congruent) or changed in shape or size (not
// congruent); lines of symmetry, counting them, and completing a symmetric
// figure. Every figure is generated at random and checked by computation:
// congruence = equal up to the 8 grid motions; a line is a line of symmetry
// exactly when the mirror image of every square is in the figure.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator } from "../../suite";
import { imgChoice } from "./svg";
import type { Chapter } from "./types";
import { ask, choose, gridPicture, FIG_COLORS, type Cell } from "./pictures-extra";

// ---------------------------------------------------------------- cell sets
const norm = (cs: Cell[]): Cell[] => {
  const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1]));
  return cs.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const key = (cs: Cell[]) => norm(cs).map((c) => c.join(",")).join(";");
const exact = (cs: Cell[]) => [...cs].sort((a, b) => a[1] - b[1] || a[0] - b[0]).map((c) => c.join(",")).join(";");
const rot = (cs: Cell[]) => norm(cs.map(([x, y]) => [-y, x] as Cell)); // a quarter turn
const flipH = (cs: Cell[]) => norm(cs.map(([x, y]) => [-x, y] as Cell)); // flip over a up-down line
const flipV = (cs: Cell[]) => norm(cs.map(([x, y]) => [x, -y] as Cell)); // flip over a left-right line
const turns = (cs: Cell[], k: number) => { let c = norm(cs); for (let i = 0; i < k; i++) c = rot(c); return c; };
const images = (cs: Cell[]) => [0, 1, 2, 3].flatMap((k) => [turns(cs, k), turns(flipH(cs), k)]);
const canon = (cs: Cell[]) => images(cs).map(key).sort()[0];
const congruent = (a: Cell[], b: Cell[]) => canon(a) === canon(b);
const size = (cs: Cell[]) => { const n = norm(cs); return [Math.max(...n.map((c) => c[0])) + 1, Math.max(...n.map((c) => c[1])) + 1]; };
const has = (cs: Cell[], x: number, y: number) => cs.some((c) => c[0] === x && c[1] === y);
const NB: Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** A random figure of n connected squares inside a w × h box. */
function poly(r: Rng, n: number, w: number, h: number): Cell[] {
  n = Math.min(n, w * h - (w * h > 3 ? 1 : 0));
  for (;;) {
    const cs: Cell[] = [[ri(r, 0, w - 1), ri(r, 0, h - 1)]];
    for (let guard = 0; cs.length < n && guard < 200; guard++) {
      const [x, y] = pick(r, cs), [dx, dy] = pick(r, NB), nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !has(cs, nx, ny)) cs.push([nx, ny]);
    }
    if (cs.length === n) return norm(cs);
  }
}
/** A figure with no symmetry at all (its 8 motions are all different). */
function asymPoly(r: Rng, n: number, w: number, h: number): Cell[] {
  for (;;) { const p = poly(r, n, w, h); if (new Set(images(p).map(key)).size === 8) return p; }
}
const scale2 = (cs: Cell[]) => cs.flatMap(([x, y]) => [[2 * x, 2 * y], [2 * x + 1, 2 * y], [2 * x, 2 * y + 1], [2 * x + 1, 2 * y + 1]] as Cell[]);
/** The same number of squares, one moved: a different shape. */
function moved(r: Rng, cs: Cell[]): Cell[] {
  for (let t = 0; t < 200; t++) {
    const i = ri(r, 0, cs.length - 1), rest = cs.filter((_, j) => j !== i);
    if (!connected(rest)) continue;
    const [x, y] = pick(r, rest), [dx, dy] = pick(r, NB);
    if (has(rest, x + dx, y + dy) || (x + dx === cs[i][0] && y + dy === cs[i][1])) continue;
    const out = norm([...rest, [x + dx, y + dy]]);
    if (!congruent(out, cs)) return out;
  }
  return norm([...cs, [Math.max(...cs.map((c) => c[0])) + 1, 0]]);
}
function connected(cs: Cell[]): boolean {
  if (!cs.length) return false;
  const seen = new Set([cs[0].join(",")]), st = [cs[0]];
  while (st.length) { const [x, y] = st.pop()!; for (const [dx, dy] of NB) { const k = `${x + dx},${y + dy}`; if (!seen.has(k) && has(cs, x + dx, y + dy)) { seen.add(k); st.push([x + dx, y + dy]); } } }
  return seen.size === cs.length;
}
/** One extra square: same shape plus a bit — not congruent. */
function extra(r: Rng, cs: Cell[]): Cell[] {
  for (;;) { const [x, y] = pick(r, cs), [dx, dy] = pick(r, NB); if (!has(cs, x + dx, y + dy)) return norm([...cs, [x + dx, y + dy]]); }
}

// ---------------------------------------------------------------- pictures
const CHOICE = { cols: 8, rows: 8, cell: 15 };
/** One figure placed at a random spot of a choice-sized grid. */
function choicePic(r: Rng, cs: Cell[], color: string, line?: [number, number, number, number], at?: [number, number]): string {
  const [w, h] = size(cs), dx = at ? at[0] : ri(r, 0, CHOICE.cols - w), dy = at ? at[1] : ri(r, 0, CHOICE.rows - h);
  return gridPicture({ ...CHOICE, figs: [{ cells: cs, dx, dy, color }], line: line && [line[0] + dx, line[1] + dy, line[2] + dx, line[3] + dy] });
}
const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// ================================================================ S.1 Congruent figures
const MOVES = ["turned", "flipped", "slid", "flipped and turned"] as const;
const pickCongruent = generator(4, (r, k): Problem => {
  const n = ri(r, 4, 6), A = asymPoly(r, n, 3, 3), col = pick(r, FIG_COLORS);
  const right = k === 0 ? turns(A, ri(r, 1, 3)) : k === 1 ? (r() < 0.5 ? flipH(A) : flipV(A)) : k === 2 ? A : turns(flipH(A), ri(r, 1, 3));
  const wrong: Cell[][] = [];
  const seen = new Set([canon(A)]);
  const add = (cs: Cell[]) => { const c = canon(cs); if (!seen.has(c)) { seen.add(c); wrong.push(turns(cs, ri(r, 0, 3))); } };
  add(scale2(A));
  for (let t = 0; wrong.length < 3 && t < 50; t++) add(t % 2 ? extra(r, A) : moved(r, A));
  const pics = [right, ...wrong].map((cs) => imgChoice(choicePic(r, cs, col), "a figure on a grid"));
  const order = shuffle(r, [0, 1, 2, 3].slice(0, pics.length));
  const [aw, ah] = size(A);
  return {
    html: true,
    prompt: "Which figure is <b>congruent</b> to the figure in the picture? (Congruent figures have the same shape and the same size. They may be slid, flipped or turned.)",
    image: gridPicture({ cols: aw + 2, rows: ah + 2, cell: 24, figs: [{ cells: A, dx: 1, dy: 1, color: col }] }),
    hint: "Count the squares, then imagine sliding, flipping or turning the figure. Size matters too.",
    solution: `The congruent figure is the same figure ${MOVES[k]}: it has the same ${n} squares in the same arrangement. ${k % 2 === 1 ? "A flipped figure is still congruent — flipping does not change its size or shape. " : ""}The others are not congruent: one is twice as big (same shape, different size), and the rest have a square moved or added, so their shape is different.`,
    choices: order.map((i) => pics[i]), answerIndex: order.indexOf(0),
  };
});

const SAME = "Yes — same shape and same size", DIFF_SHAPE = "No — the shapes are different", DIFF_SIZE = "No — same shape, but a different size";
const isCongruent = generator(5, (r, k) => {
  const A = asymPoly(r, ri(r, 4, 5), 3, 3), col = pick(r, FIG_COLORS);
  const B = k === 0 ? turns(A, ri(r, 1, 3)) : k === 1 ? (r() < 0.5 ? flipH(A) : flipV(A)) : k === 2 ? A : k === 3 ? turns(moved(r, A), ri(r, 0, 3)) : turns(scale2(A), ri(r, 0, 3));
  const [aw, ah] = size(A), [bw, bh] = size(B), rows = Math.max(ah, bh) + 2, gap = 2;
  const pic = gridPicture({ cols: aw + bw + gap + 2, rows, cell: 22, figs: [{ cells: A, dx: 1, dy: ri(r, 1, rows - ah - 1), color: col, label: "A" }, { cells: B, dx: aw + gap + 1, dy: ri(r, 1, rows - bh - 1), color: col, label: "B" }], wide: true });
  const ans = k <= 2 ? SAME : k === 3 ? DIFF_SHAPE : DIFF_SIZE;
  return choose(r, {
    prompt: "Are figures A and B congruent?", image: pic,
    hint: "Congruent means same shape and same size. A figure that is slid, flipped or turned is still congruent.",
    solution: k <= 2 ? `Yes. Figure B is figure A ${MOVES[k]}. Sliding, flipping and turning change where a figure is or which way it faces, but not its shape or size — so they are congruent.`
      : k === 3 ? `No. Both have ${A.length} squares, but one square is in a different place, so the shapes are different. Turning B cannot make it match A.`
      : `No. B has the same shape as A, but it is twice as wide and twice as tall (${B.length} squares instead of ${A.length}). Congruent figures must also be the same size.`,
  }, ans, [SAME, DIFF_SHAPE, DIFF_SIZE].filter((x) => x !== ans));
});

const SLIDE = "a slide", FLIP = "a flip", TURN = "a turn", NONE = "none of these — B is not congruent to A";
const slideFlipTurn = generator(4, (r, k) => {
  const A = asymPoly(r, ri(r, 4, 6), 3, 3), col = pick(r, FIG_COLORS);
  const B = k === 0 ? A : k === 1 ? (r() < 0.5 ? flipH(A) : flipV(A)) : k === 2 ? turns(A, ri(r, 1, 3)) : turns(moved(r, A), ri(r, 0, 3));
  const [aw, ah] = size(A), [bw, bh] = size(B), rows = Math.max(ah, bh) + 3;
  const pic = gridPicture({ cols: aw + bw + 5, rows, cell: 24, figs: [{ cells: A, dx: 1, dy: ri(r, 1, rows - ah - 1), color: col, label: "A" }, { cells: B, dx: aw + 3 + ri(r, 0, 1), dy: ri(r, 1, rows - bh - 1), color: col, label: "B" }], wide: true });
  const ans = [SLIDE, FLIP, TURN, NONE][k];
  return choose(r, {
    prompt: "Which move takes figure A onto figure B?", image: pic,
    hint: "A slide keeps the figure facing the same way. A flip makes a mirror image. A turn rotates it.",
    solution: [
      "B faces exactly the same way as A — it has only moved. That is a slide.",
      "B is a mirror image of A, as if A were flipped over a line. That is a flip.",
      "B is A rotated around a point (like the hands of a clock). That is a turn.",
      "B has a square in a different place, so it is not congruent to A. No slide, flip or turn can move A onto B.",
    ][k] + " Slides, flips and turns never change the size or shape.",
  }, ans, [SLIDE, FLIP, TURN, NONE].filter((x) => x !== ans));
});

// ================================================================ S.2 Symmetry
type Line = [number, number, number, number];
/** Is the line (grid units, relative to the normalized figure) a line of symmetry? */
function isSym(cs: Cell[], ln: Line): boolean {
  const [x1, y1, x2, y2] = ln;
  if (x1 === x2) return cs.every(([x, y]) => has(cs, 2 * x1 - 1 - x, y));
  if (y1 === y2) return cs.every(([x, y]) => has(cs, x, 2 * y1 - 1 - y));
  const [w, h] = size(cs);
  if (w !== h) return false;
  // diagonals of the w × w box
  return (x2 - x1) * (y2 - y1) > 0 ? cs.every(([x, y]) => has(cs, y, x)) : cs.every(([x, y]) => has(cs, w - 1 - y, w - 1 - x));
}
const axes = (cs: Cell[]): Line[] => { const [w, h] = size(cs); return [[w / 2, -0.5, w / 2, h + 0.5], [-0.5, h / 2, w + 0.5, h / 2], ...(w === h ? [[-0.5, -0.5, w + 0.5, w + 0.5], [-0.5, w + 0.5, w + 0.5, -0.5]] as Line[] : [])]; };
const symLines = (cs: Cell[]) => axes(cs).filter((l) => isSym(cs, l));
/** A figure with an up-down line of symmetry: a half and its mirror. */
function mirrorX(half: Cell[]): Cell[] { const [w] = size(half); return norm([...half, ...half.map(([x, y]) => [2 * w - 1 - x, y] as Cell)]); }
const transpose = (cs: Cell[]) => norm(cs.map(([x, y]) => [y, x] as Cell));

const whichLine = generator(3, (r, k): Problem => {
  const col = pick(r, FIG_COLORS);
  let F: Cell[];
  if (k === 2) { // a rectangle: two lines of symmetry, but not its diagonals
    const rw = ri(r, 3, 6), rh = pick(r, [2, 3, 4].filter((x) => x !== rw)); F = [];
    for (let x = 0; x < rw; x++) for (let y = 0; y < rh; y++) F.push([x, y]);
  } else do { F = mirrorX(poly(r, ri(r, 3, 5), ri(r, 2, 3), ri(r, 2, 4))); if (k === 1) F = transpose(F); } while (size(F)[0] > 6 || size(F)[1] > 6 || symLines(F).length !== 1);
  const [w, h] = size(F), V = (x: number): Line => [x, -0.5, x, h + 0.5], Hz = (y: number): Line => [-0.5, y, w + 0.5, y];
  const good = pick(r, symLines(F));
  const cands: Line[] = ([V(w / 2), Hz(h / 2), V(w / 2 - 1), V(w / 2 + 1), Hz(h / 2 - 1), Hz(h / 2 + 1), [-0.5, -0.5, w + 0.5, h + 0.5], [-0.5, h + 0.5, w + 0.5, -0.5]] as Line[])
    .filter((l) => !isSym(F, l) && l.every((v, i) => (i % 2 ? v >= -0.5 && v <= h + 0.5 : v >= -0.5 && v <= w + 0.5)) && !(l[0] === l[2] && (l[0] <= 0 || l[0] >= w)) && !(l[1] === l[3] && (l[1] <= 0 || l[1] >= h)));
  const diag = cands.filter((l) => l[0] !== l[2] && l[1] !== l[3]), rest = cands.filter((l) => !diag.includes(l));
  const ds = (k === 2 ? [diag[0], ...shuffle(r, [diag[1], ...rest])] : shuffle(r, cands)).slice(0, 3);
  const at: [number, number] = [Math.floor((CHOICE.cols - w) / 2), Math.floor((CHOICE.rows - h) / 2)];
  const pics = [good, ...ds].map((ln) => imgChoice(choicePic(r, F, col, ln, at), "the figure with a dashed line"));
  const order = shuffle(r, [0, 1, 2, 3]);
  const where = (l: Line) => (l[0] === l[2] ? "up and down through the middle" : l[1] === l[3] ? "side to side through the middle" : "along a diagonal");
  return {
    html: true, prompt: "Here is a figure. In which picture is the dashed line a <b>line of symmetry</b> of the figure?",
    image: gridPicture({ cols: w + 2, rows: h + 2, cell: 24, figs: [{ cells: F, dx: 1, dy: 1, color: col }] }),
    hint: "Imagine folding the figure along the dashed line. The two halves must match exactly.",
    solution: `The line ${where(good)} is a line of symmetry: folded there, the two halves match exactly. A line that is off to one side, or a fold where one half has squares the other half does not, is not a line of symmetry.${k === 2 ? " Careful: a rectangle's diagonal is <i>not</i> a line of symmetry — folded along it, the corners stick out." : ""}`,
    choices: order.map((i) => pics[i]), answerIndex: order.indexOf(0),
  };
});

function d4(r: Rng, s: number): Cell[] {
  // grow from the middle of an s × s square, then copy into all 8 positions
  const c = Math.floor((s - 1) / 2), cs: Cell[] = [[c, c]], target = ri(r, 2, s + 1);
  for (let g = 0; cs.length < target && g < 100; g++) { const [x, y] = pick(r, cs), [dx, dy] = pick(r, NB); if (x + dx >= 0 && y + dy >= 0 && x + dx < s && y + dy < s && !has(cs, x + dx, y + dy)) cs.push([x + dx, y + dy]); }
  const all: Cell[] = [];
  for (const [x, y] of cs) for (const [a, b] of [[x, y], [y, x], [s - 1 - x, y], [x, s - 1 - y], [s - 1 - x, s - 1 - y], [y, s - 1 - x], [s - 1 - y, x], [s - 1 - y, s - 1 - x]]) if (!has(all, a, b)) all.push([a, b]);
  return norm(all);
}
const countLines = generator(4, (r, k, mode) => {
  let F: Cell[];
  if (k === 0) F = asymPoly(r, ri(r, 5, 7), 4, 4);
  else if (k === 1) do { F = mirrorX(poly(r, ri(r, 3, 5), ri(r, 2, 3), ri(r, 2, 4))); if (r() < 0.5) F = transpose(F); } while (symLines(F).length !== 1);
  else if (k === 2) do { const q = poly(r, ri(r, 2, 4), ri(r, 2, 3), ri(r, 2, 3)); F = mirrorX(q); F = transpose(mirrorX(transpose(F))); } while (symLines(F).length !== 2);
  else do F = d4(r, pick(r, [4, 5, 6])); while (symLines(F).length !== 4 || F.length < 4);
  const lines = symLines(F), n = lines.length, [w, h] = size(F);
  const names = lines.map((l) => (l[0] === l[2] ? "up and down through the middle" : l[1] === l[3] ? "side to side through the middle" : "along a diagonal"));
  return ask(r, mode, {
    prompt: "How many lines of symmetry does this figure have?",
    image: gridPicture({ cols: w + 2, rows: h + 2, cell: 26, figs: [{ cells: F, dx: 1, dy: 1, color: pick(r, FIG_COLORS) }] }),
    hint: "Try folding it up and down, side to side, and along both diagonals. Count the folds where the halves match.",
    solution: n === 0 ? "None of the folds (up and down, side to side, or along a diagonal) makes the two halves match, so the figure has $0$ lines of symmetry."
      : `The halves match when you fold it ${[...new Set(names)].map((x) => (x === "along a diagonal" && names.filter((y) => y === x).length > 1 ? "along both diagonals" : x)).join(", ")}. So it has $${n}$ line${n > 1 ? "s" : ""} of symmetry.${n < 4 ? " Other folds do not make the halves match." : ""}`,
  }, n, [0, 1, 2, 4].filter((x) => x !== n), (v) => `$${v}$`, { unit: "lines", allowNonPositive: true });
});

const complete = generator(2, (r, k): Problem => {
  const col = pick(r, FIG_COLORS), vertical = k === 0;
  for (;;) {
    let H = poly(r, ri(r, 3, 6), 3, 4); // left half, touching the line at x = 3
    const [w0] = size(H); H = H.map(([x, y]) => [x + 3 - w0, y] as Cell);
    const full = [...H, ...H.map(([x, y]) => [5 - x, y] as Cell)];
    const slid = [...H, ...H.map(([x, y]) => [x + 3, y] as Cell)];
    const hh = Math.max(...H.map((c) => c[1])) + 1;
    const wrongFlip = [...H, ...H.map(([x, y]) => [5 - x, hh - 1 - y] as Cell)];
    const mirrorCells = H.map(([x, y]) => [5 - x, y] as Cell), drop = ri(r, 0, mirrorCells.length - 1);
    const missing = [...H, ...mirrorCells.filter((_, i) => i !== drop)];
    const sets = [full, slid, wrongFlip, missing];
    if (new Set(sets.map(exact)).size !== 4) continue;
    const T = (cs: Cell[]) => (vertical ? cs : cs.map(([x, y]) => [y, x] as Cell));
    const cols = vertical ? 8 : hh + 2, rows = vertical ? hh + 2 : 8;
    const line: Line = vertical ? [4, 0, 4, rows] : [0, 4, cols, 4];
    const pic = (cs: Cell[], cell: number) => gridPicture({ cols, rows, cell, figs: [{ cells: T(cs), dx: 1, dy: 1, color: col }], line });
    const order = shuffle(r, [0, 1, 2, 3]);
    return {
      html: true,
      prompt: `The dashed line is a line of symmetry. Which picture shows the figure completed on the ${vertical ? "right" : "bottom"} side of the line?`,
      image: pic(H, 26),
      hint: "Each square has a partner the same distance from the dashed line on the other side — like a reflection in a mirror.",
      solution: `Reflect each square across the dashed line: a square touching the line gets a partner touching the line; a square one square away gets a partner one square away on the other side. One wrong picture just <i>slides</i> a copy (it is not a mirror image), one is flipped the wrong way, and one is missing a square.`,
      choices: order.map((i) => imgChoice(pic(sets[i], 16), "a completed figure")), answerIndex: order.indexOf(0),
    };
  }
});

export const EX_SHAPES: Chapter = {
  n: 0, key: "shapes", title: "Congruent Figures and Symmetry",
  question: "How can you tell if two figures are congruent, and how do you find lines of symmetry?",
  lessons: [
    { id: "S.1", title: "Congruent Figures", objective: "Recognize congruent figures (same shape and size) after a slide, flip or turn, and tell them from figures of a different shape or size.", sources: [pickCongruent, isCongruent, slideFlipTurn] },
    { id: "S.2", title: "Symmetry", objective: "Decide whether a line is a line of symmetry, count lines of symmetry, and complete a symmetric figure.", sources: [whichLine, countLines, complete] },
  ],
};
