// Grade 3 Chapter 12 — Angles, Lines, and Two-Dimensional Figures ("How can
// you classify polygons?"). Original problems written to each lesson's
// objective; figures are generated with exact lattice geometry
// (pictures-ch12.ts), so right angles, parallel sides and shape names are
// computed from the same points that are drawn.
import { ri, pick, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { imgChoice } from "./svg";
import { clockPicture } from "../elementary/pictures";
import { choices, numAns, wordAns } from "./ch07";
import {
  angleKinds, sidePairs, quad, figure, FIGS, gridPic, linePairPic, anglePic, pathPic, rectGridPic,
  LETTERS, letterPairs, lettersPic, freePolygon, polyPic, notPolygonPic, FILLS, sides, len2, cross,
  type Pt, type Quad, type NotPoly,
} from "./pictures-ch12";

const NAMES = ["Ava", "Ben", "Carlos", "Dina", "Eli", "Fatima", "Gus", "Hana", "Ivan", "Jada", "Kofi", "Lena", "Mei", "Noah", "Omar", "Priya", "Quinn", "Rosa", "Sam", "Tara", "Uma", "Victor", "Wen", "Yusuf", "Zoe"];
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** n distinct capital letters in alphabetical order. */
const letters = (r: Rng, n: number) => { const i = ri(r, 0, ABC.length - n); return ABC.slice(i, i + n).split(""); };
const seg = (a: string, b: string) => `$\\overline{${a}${b}}$`;
const s = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ================================================================= 12.1
const PATHS = ["point", "line", "segment", "curve"] as const;
const PATH_NAME: Record<string, string> = { point: "a point", line: "a line", segment: "a line segment", curve: "a curved path" };
const PATH_FACT: Record<string, string> = {
  point: "A point is an exact place. It is shown with a dot and named with one letter.",
  line: "A line is a straight path that goes on without end in both directions. The arrows show that it never stops.",
  segment: "A line segment is part of a line. It is straight and has two endpoints, so it does not go on forever.",
  curve: "A curved path is not straight, so it is not a line or a line segment.",
};
const namePath = generator(4, (r, k, mode) => {
  const kind = PATHS[k], [a, b] = shuffle(r, ABC.split("")).slice(0, 2);
  const base = {
    prompt: "What is shown in the picture?",
    image: pathPic(r, kind, a, b),
    hint: "Is it straight? Does it have two endpoints, or arrows that show it goes on without end?",
    solution: `${PATH_FACT[kind]} So the picture shows ${PATH_NAME[kind]}${kind === "point" ? ` (point ${a})` : kind === "segment" ? `, ${seg(a, b)}` : kind === "line" ? `, line ${a}${b}` : ""}.`,
  };
  const acc: Record<string, string[]> = { point: ["point"], line: ["line", `line ${a}${b}`], segment: ["line segment", "segment", `line segment ${a}${b}`] };
  if (mode === "typed" && kind !== "curve") return { ...base, accept: [PATH_NAME[kind], ...acc[kind]], placeholder: "point, line or line segment" };
  return { ...base, ...choices(r, PATH_NAME[kind], shuffle(r, PATHS.filter((x) => x !== kind).map((x) => PATH_NAME[x]))) };
});

const whichPath = generator(3, (r, k) => {
  const kind = PATHS[k], [a, b] = shuffle(r, ABC.split("")).slice(0, 2), who = pick(r, NAMES);
  const pic = (x: typeof PATHS[number]) => imgChoice(pathPic(r, x, a, b, 200, 110), "a drawing");
  const what = kind === "point" ? `point ${a}` : kind === "line" ? `line ${a}${b}` : `line segment ${a}${b}`;
  const all = PATHS.map(pic);
  return {
    html: true,
    prompt: `${who} drew four pictures. Which one shows ${what}?`,
    hint: "A line has arrows at both ends. A line segment stops at two endpoints. A point is just a dot.",
    solution: `${PATH_FACT[kind]} The picture with ${kind === "point" ? "just one dot" : kind === "line" ? "arrows at both ends" : `two endpoints, ${a} and ${b}, joined by a straight path`} shows ${what}.`,
    ...choices(r, all[k], all.filter((_, i) => i !== k)),
  };
});

const KINDS3 = ["a right angle", "less than a right angle", "greater than a right angle"];
const angleKind = generator(3, (r, k) => {
  const deg = k === 0 ? 90 : k === 1 ? ri(r, 20, 65) : ri(r, 115, 160);
  return {
    prompt: "Is this angle a right angle, less than a right angle or greater than a right angle?",
    image: anglePic(deg, ri(r, 0, 23) * 15, ri(r, 4, 6), ri(r, 4, 6)),
    hint: "Hold the square corner of a sheet of paper against the angle. A right angle fits it exactly.",
    solution: k === 0 ? "The two sides make a square corner, like the corner of a sheet of paper. It is a right angle."
      : k === 1 ? "The opening is smaller than the square corner of a sheet of paper, so the angle is less than a right angle."
        : "The opening is wider than the square corner of a sheet of paper, so the angle is greater than a right angle.",
    ...choices(r, KINDS3[k], KINDS3.filter((_, i) => i !== k)),
  };
});

const clockAngle = generator(3, (r, k) => {
  let h = 3, m = 0, a = 90;
  if (k === 0) h = pick(r, [3, 9]);
  else for (;;) {
    h = ri(r, 1, 12); m = 5 * ri(r, 0, 11);
    const x = Math.abs(30 * (h % 12) - 5.5 * m) % 360; a = Math.min(x, 360 - x);
    if (k === 1 ? a >= 15 && a <= 70 : a >= 110 && a <= 165) break;
  }
  const t = `${h}:${String(m).padStart(2, "0")}`;
  return {
    prompt: `What kind of angle do the two hands of the clock make at ${t}?`,
    image: clockPicture(h, m),
    hint: "At 3:00 the hands make a right angle. Compare the opening between the hands with that.",
    solution: k === 0 ? `At ${t} one hand points to 12 and the other points to ${h}. They make a square corner: a right angle.`
      : `At ${t} the opening between the hour hand and the minute hand is ${k === 1 ? "smaller" : "wider"} than the square corner the hands make at 3:00. So the angle is ${KINDS3[k]}.`,
    ...choices(r, KINDS3[k], KINDS3.filter((_, i) => i !== k)),
  };
});

const figureAngles = generator(3, (r, k, mode) => {
  const p = figure(r, pick(r, FIGS)), kinds = angleKinds(p), want = (["right", "less", "greater"] as const)[k];
  const n = kinds.filter((x) => x === want).length, c = (w: string) => kinds.filter((x) => x === w).length;
  const q = ["right angles", "angles less than a right angle", "angles greater than a right angle"][k];
  return {
    prompt: `How many ${q} does this figure have?`,
    image: gridPic(p),
    hint: "The figure has one angle at each corner. Check each corner with the square corner of a sheet of paper.",
    solution: `The figure has $${p.length}$ angles (one at each corner): $${c("right")}$ right angle${c("right") === 1 ? "" : "s"}, $${c("less")}$ less than a right angle and $${c("greater")}$ greater than a right angle. So it has $${n}$ ${q}.`,
    ...numAns(r, mode, n, [p.length, n + 1, n - 1, p.length - n]),
  };
});

const thinkRightAngles = generator(2, (r, k, mode) => {
  let m = 1, n = 1;
  if (k === 0) { if (r() < 0.5) m = ri(r, 2, 4); else n = ri(r, 2, 4); }
  else { m = ri(r, 2, 3); n = ri(r, 2, 3); }
  const w = ri(r, 7, 11) * 20, h = ri(r, 4, 7) * 20, ans = 4 * m * n;
  return {
    prompt: "Put on your thinking cap! A rectangle is cut into smaller rectangles. How many right angles can you find in the picture?",
    image: rectGridPic(m, n, w, h),
    hint: "Every small rectangle has 4 right angles. Do any two small rectangles share a right angle?",
    solution: `There are $${m * n}$ small rectangles and each one has $4$ right angles at its own corners. No two small rectangles share the same angle, so there are $${m * n} \\times 4 = ${ans}$ right angles. (Only counting the $4$ corners of the big rectangle misses the right angles where the lines meet inside.)`,
    ...numAns(r, mode, ans, [4, 4 + 2 * (m + n - 2), ans - 4, m * n]),
  };
});

// ================================================================= 12.2
const REL = ["perpendicular", "parallel", "neither"] as const;
const linePair = generator(3, (r, k, mode) => {
  const kind = REL[k];
  return {
    prompt: "Are the two lines perpendicular, parallel or neither?",
    image: linePairPic(r, kind),
    hint: "Perpendicular lines meet at a right angle. Parallel lines are always the same distance apart and never meet.",
    solution: kind === "perpendicular" ? "The lines meet and make a right angle (a square corner), so they are perpendicular."
      : kind === "parallel" ? "The lines stay the same distance apart. If you made them longer they would never meet, so they are parallel."
        : "The lines are not the same distance apart, so they are not parallel (made longer, they would meet), and where they meet they do not make a right angle. So they are neither.",
    ...wordAns(r, mode, kind, REL.filter((x) => x !== kind), kind === "neither" ? ["neither of these"] : [], mode !== "typed"),
  };
});

/** A labelled grid figure with at least `n` sides. */
function labelled(r: Rng, min = 4) {
  const p = figure(r, pick(r, FIGS.filter((f) => !["rightTriangle", "triangle"].includes(f) || min <= 3)));
  if (p.length < min) return labelled(r, min);
  const L = letters(r, p.length);
  const name = (i: number) => [L[i], L[(i + 1) % p.length]] as [string, string];
  return { p, L, name };
}
const sideRelation = generator(2, (r, k, mode) => {
  const rel = k ? "perpendicular" : "parallel";
  for (;;) {
    const { p, L, name } = labelled(r), pairs = sidePairs(p, rel), n = p.length;
    const any = (i: number) => pairs.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
    // perpendicular answers must meet the side (neighbours); sides perpendicular to it that do not meet are left out entirely
    const adj = (i: number, x: number) => (x - i + n) % n === 1 || (i - x + n) % n === 1;
    const related = (i: number) => any(i).filter((x) => !k || adj(i, x));
    const unrelated = (i: number) => Array.from({ length: n }, (_, x) => x).filter((x) => x !== i && !any(i).includes(x));
    const cand = shuffle(r, Array.from({ length: n }, (_, i) => i)).filter((i) => related(i).length && unrelated(i).length >= 2);
    if (!cand.length) continue;
    const i = cand[0], rs = related(i), j = pick(r, rs), others = shuffle(r, unrelated(i));
    const nm = (x: number) => name(x).join(""), sg = (x: number) => seg(...name(x));
    const base = {
      prompt: `Which side is ${rel} to ${sg(i)}?`,
      image: gridPic(p, L),
      hint: rel === "parallel" ? "Parallel sides go in the same direction and never meet, however long you make them." : "Perpendicular sides meet at a right angle.",
      solution: `${rs.map(sg).join(" and ")} ${rs.length > 1 ? "are" : "is"} ${rel} to ${sg(i)}: ${rel === "parallel" ? "they go in the same direction on the grid and stay the same distance apart" : "they make a right angle (a square corner) on the grid"}. ${others.length ? `${others.map(sg).join(", ")} ${others.length > 1 ? "are" : "is"} not.` : ""}`,
    };
    if (mode === "typed") return { ...base, accept: rs.flatMap((x) => [nm(x), nm(x).split("").reverse().join("")]), placeholder: "two letters, like AB" };
    return { ...base, ...choices(r, sg(j), others.slice(0, 3).map(sg)) };
  }
});

const countPairs = generator(2, (r, k, mode) => {
  const rel = k ? "perpendicular" : "parallel";
  for (;;) {
    const { p, L, name } = labelled(r, 3), pairs = sidePairs(p, rel), n = p.length;
    // perpendicular sides that do not meet are confusing at this level: only ask when every pair meets
    if (k && pairs.some(([a, b]) => b - a !== 1 && !(a === 0 && b === n - 1))) continue;
    const sg = (x: number) => seg(...name(x)), cnt = pairs.length;
    return {
      prompt: `How many pairs of ${rel} sides does this figure have?`,
      image: gridPic(p, L),
      hint: rel === "parallel" ? "Look for sides that go in the same direction." : "Look for sides that meet at a right angle.",
      solution: cnt ? `The ${rel} pairs are ${pairs.map(([a, b]) => `${sg(a)} and ${sg(b)}`).join("; ")}. That is $${cnt}$ pair${cnt === 1 ? "" : "s"}.` : `No two sides of this figure are ${rel}, so the answer is $0$.`,
      ...numAns(r, mode, cnt, [cnt + 1, cnt - 1, n, 2 * cnt], { unit: "pairs" }),
    };
  }
});

const LET = Object.keys(LETTERS);
const letterLines = generator(3, (r, k, mode) => {
  if (k < 2) {
    const l = pick(r, LET), { par, perp } = letterPairs(l), rel = k ? "perpendicular" : "parallel", n = k ? perp : par;
    const colour = pick(r, FILLS);
    return {
      prompt: `The letter ${l} is made of line segments. How many pairs of ${rel} line segments does it have?`,
      image: lettersPic([l], colour),
      hint: k ? "Look for two segments that meet at a right angle." : "Look for two segments that go in the same direction.",
      solution: `In the letter ${l} there ${n === 1 ? "is" : "are"} $${n}$ pair${n === 1 ? "" : "s"} of ${rel} line segments${n === 0 ? ` — no two of its segments ${k ? "meet at a right angle" : "go in the same direction"}` : ""}.`,
      ...numAns(r, mode, n, [n + 1, n - 1, LETTERS[l].length, k ? par : perp], { unit: "pairs" }),
    };
  }
  for (;;) {
    const ls = shuffle(r, LET).slice(0, 4), prop = r() < 0.5 ? "par" : "perp", vals = ls.map((l) => letterPairs(l)[prop]);
    const i = ri(r, 0, 3);
    if (vals.filter((v) => v === vals[i]).length !== 1) continue;
    const rel = prop === "par" ? "parallel" : "perpendicular", v = vals[i];
    const base = {
      prompt: `Which letter has exactly ${s(v, "pair")} of ${rel} line segments?`,
      image: lettersPic(ls),
      solution: ls.map((l, j) => `${l}: $${vals[j]}$`).join(", ") + `. Only ${ls[i]} has exactly ${s(v, "pair")} of ${rel} line segments.`,
    };
    if (mode === "typed") return { ...base, accept: [ls[i]], placeholder: "a letter" };
    return { ...base, choices: ls, answerIndex: i };
  }
});

const thinkLines = generator(3, (r, k, mode) => {
  const [a, b, c] = shuffle(r, "abcdefghjkmnpqrstuvwxyz".split("")).slice(0, 3);
  const [r1, r2, ans] = ([["perpendicular", "perpendicular", "parallel"], ["parallel", "perpendicular", "perpendicular"], ["parallel", "parallel", "parallel"]] as const)[k];
  const L = (x: string) => `line $${x}$`, U = (x: string) => `Line $${x}$`;
  return {
    prompt: `Put on your thinking cap! Three different lines are drawn on a sheet of paper. ${U(a)} is ${r1} to ${L(b)}. ${U(b)} is ${r2} to ${L(c)}. Are ${L(a)} and ${L(c)} perpendicular, parallel or neither?`,
    hint: `Draw ${L(b)} first, then the other two lines.`,
    solution: k === 0 ? `Draw ${L(b)} across the page. ${U(a)} and ${L(c)} both cross it at a right angle, so they both go straight up and down: they go in the same direction and are parallel.`
      : k === 1 ? `${U(a)} goes in the same direction as ${L(b)}. ${U(c)} makes a right angle with ${L(b)}, so it also makes a right angle with ${L(a)}: they are perpendicular.`
        : `${U(a)} and ${L(c)} both go in the same direction as ${L(b)}, so they go in the same direction as each other: they are parallel.`,
    ...wordAns(r, mode, ans, REL.filter((x) => x !== ans), [], mode !== "typed"),
  };
});

// ================================================================= 12.3
const POLY: Record<number, string> = { 3: "triangle", 4: "quadrilateral", 5: "pentagon", 6: "hexagon", 8: "octagon" };
const NS = [3, 4, 5, 6, 8];
const NOT_WHY: Record<NotPoly, string> = { open: "one figure is not closed (it has a gap)", curved: "one figure has a curved side", crossing: "one figure has sides that cross each other", round: "one figure is round, with no straight sides at all" };
const polygonOrNot = generator(2, (r, k) => {
  const who = pick(r, NAMES), nots = shuffle(r, ["open", "curved", "crossing", "round"] as NotPoly[]);
  const poly = () => { const n = pick(r, NS); return imgChoice(polyPic(freePolygon(r, n, n > 3 && r() < 0.3), pick(r, FILLS)), "a figure"); };
  const def = "A polygon is a closed figure made of straight line segments (its sides) that meet only at their endpoints.";
  if (k === 0) {
    const shown = nots.slice(0, 3);
    return {
      html: true, prompt: `${who} drew four figures. Which one is a polygon?`,
      hint: "Is it closed? Are all the sides straight? Do the sides only meet at the corners?",
      solution: `${def} In the other pictures, ${shown.map((x) => NOT_WHY[x]).join("; ")}.`,
      ...choices(r, poly(), shown.map((x) => imgChoice(notPolygonPic(r, x), "a figure"))),
    };
  }
  const x = nots[0];
  return {
    html: true, prompt: `${who} drew four figures. Which one is NOT a polygon?`,
    hint: "Is it closed? Are all the sides straight? Do the sides only meet at the corners?",
    solution: `${def} ${NOT_WHY[x].replace(/^one figure/, "The figure that is not a polygon")}. The other three are polygons.`,
    ...choices(r, imgChoice(notPolygonPic(r, x), "a figure"), [poly(), poly(), poly()]),
  };
});

const polyAccept = (n: number) => [POLY[n], `a ${POLY[n]}`, `an ${POLY[n]}`];
const namePolygon = generator(5, (r, k, mode) => {
  const n = NS[k], p = freePolygon(r, n, n > 3 && r() < 0.35);
  const near = [NS[k - 1], NS[k + 1], NS[k - 2], NS[k + 2]].filter((x) => x).map((x) => POLY[x!]);
  return {
    prompt: "What is the name of this polygon?",
    image: polyPic(p, pick(r, FILLS)),
    hint: "Count the sides. Triangle 3, quadrilateral 4, pentagon 5, hexagon 6, octagon 8.",
    solution: `The polygon has $${n}$ sides (and $${n}$ vertices), so it is ${n === 8 ? "an" : "a"} ${POLY[n]}.`,
    ...(mode === "typed" ? { accept: polyAccept(n), placeholder: "a name, like hexagon" } : choices(r, POLY[n], near)),
  };
});

const countParts = generator(3, (r, k, mode) => {
  const n = ri(r, 3, 8), p = freePolygon(r, n, n > 3 && r() < 0.4), what = ["sides", "vertices", "angles"][k];
  return {
    prompt: `How many ${what} does this polygon have?`,
    image: polyPic(p, pick(r, FILLS)),
    hint: k === 1 ? "A vertex is a corner, where two sides meet." : k === 2 ? "There is an angle inside at every corner." : "Put your finger on one side and count all the way around.",
    solution: `Counting around the polygon: it has $${n}$ sides, $${n}$ vertices and $${n}$ angles. A polygon always has as many sides as vertices and angles.`,
    ...numAns(r, mode, n, [n - 1, n + 1, 2 * n, n + 2]),
  };
});

const polyWord = generator(3, (r, k, mode) => {
  if (k === 0) {
    const n = pick(r, NS), what = pick(r, ["sides", "vertices", "angles"]), extra = pick(r, ["", " My sides are straight.", " I am a closed figure."]);
    return {
      prompt: `I am a polygon with $${n}$ ${what}.${extra} What am I?`,
      solution: `${what === "sides" ? `A polygon with $${n}$ sides` : `A polygon with $${n}$ ${what} also has $${n}$ sides, so it`} is ${n === 8 ? "an" : "a"} ${POLY[n]}.`,
      ...(mode === "typed" ? { accept: polyAccept(n), placeholder: "a name, like hexagon" } : choices(r, POLY[n], NS.filter((x) => x !== n).map((x) => POLY[x]))),
    };
  }
  if (k === 1) {
    const [x, y] = shuffle(r, NS).slice(0, 2), a = ri(r, 2, 5), b = ri(r, 1, 4), ans = a * x + b * y;
    const pl = (n: number, c: number) => `${c} ${POLY[n]}${c === 1 ? "" : "s"}`;
    return {
      prompt: `Put on your thinking cap! ${pick(r, NAMES)} makes ${pl(x, a)} and ${pl(y, b)} with straws. Each side is one straw. How many straws are used altogether?`,
      hint: "How many sides does each polygon have?",
      solution: `A ${POLY[x]} has $${x}$ sides and a ${POLY[y]} has $${y}$ sides.\n$${a} \\times ${x} = ${a * x}$ and $${b} \\times ${y} = ${b * y}$\n$${a * x} + ${b * y} = ${ans}$ straws.`,
      ...numAns(r, mode, ans, [a + b, x + y, ans - x, ans + y], { unit: "straws" }),
    };
  }
  for (;;) {
    const from = pick(r, NS), d = ri(r, 1, 4), more = r() < 0.5, n = more ? from + d : from - d;
    if (!POLY[n] || n === from) continue;
    return {
      prompt: `Put on your thinking cap! A polygon has $${d}$ ${more ? "more" : "fewer"} ${d === 1 ? "side" : "sides"} than ${from === 8 ? "an" : "a"} ${POLY[from]}. What is the polygon called?`,
      hint: `How many sides does ${from === 8 ? "an" : "a"} ${POLY[from]} have?`,
      solution: `${from === 8 ? "An" : "A"} ${POLY[from]} has $${from}$ sides. $${from} ${more ? "+" : "-"} ${d} = ${n}$, and a polygon with $${n}$ sides is ${n === 8 ? "an" : "a"} ${POLY[n]}.`,
      ...(mode === "typed" ? { accept: polyAccept(n), placeholder: "a name, like hexagon" } : choices(r, POLY[n], [POLY[from], ...NS.filter((x) => x !== n && x !== from).map((x) => POLY[x])])),
    };
  }
});

// ================================================================= 12.4
const QUADS: Quad[] = ["square", "rectangle", "rhombus", "parallelogram", "trapezoid", "none"];
const QNAME: Record<Quad, string> = { square: "square", rectangle: "rectangle", rhombus: "rhombus", parallelogram: "parallelogram", trapezoid: "trapezoid", none: "no special name" };
// The special names as the textbook defines them (each name is for one kind
// of shape: "only the opposite sides of a rectangle are of equal length"), so
// a square is called a square, not a rectangle.
const RULES = "A square has 4 right angles and 4 equal sides. A rectangle has 4 right angles, but only its opposite sides are equal. A rhombus has 4 equal sides and 2 pairs of parallel sides, but no right angles. A parallelogram has 2 pairs of parallel sides, and only its opposite sides are equal. A trapezoid has only 1 pair of parallel sides.";
/** Facts about a lattice quadrilateral, from its points. */
function facts(p: Pt[]) {
  const sd = sides(p), par = [cross(sd[0], sd[2]) === 0, cross(sd[1], sd[3]) === 0].filter(Boolean).length;
  const right = angleKinds(p).filter((x) => x === "right").length, eq = sd.every((v) => len2(v) === len2(sd[0]));
  return { par, right, eq, text: `It has ${s(par, "pair")} of parallel sides, ${s(right, "right angle")}, and ${eq ? "all 4 sides the same length" : "sides that are not all the same length"}.` };
}
const bestName = generator(6, (r, k, mode) => {
  const t = QUADS[k], p = quad(r, t), f = facts(p);
  const typedAcc = t === "none" ? ["no special name", "quadrilateral", "none", "a quadrilateral"] : [t, `a ${t}`];
  return {
    prompt: "What is the special name of this quadrilateral? (Choose \"no special name\" if none of the special names fits.)",
    image: gridPic(p),
    hint: "Check the sides on the grid: are any parallel? Are there right angles? Are all the sides the same length?",
    solution: `${f.text} ${RULES} So its name is: ${QNAME[t]}.`,
    ...(mode === "typed" ? { accept: typedAcc, placeholder: "square, rectangle, rhombus, …" } : choices(r, QNAME[t], shuffle(r, QUADS.filter((x) => x !== t)).map((x) => QNAME[x]))),
  };
});

const SPECIAL: Quad[] = ["square", "rectangle", "rhombus", "parallelogram", "trapezoid"];
// Select every statement that is true of the drawn quadrilateral (properties
// rather than names, so it agrees with the book's one-name-per-shape rule).
const selectAll = generator(5, (r, k) => {
  const t = SPECIAL[k], p = quad(r, t), f = facts(p);
  const claims: [string, boolean][] = [
    ["It has 2 pairs of parallel sides.", f.par === 2],
    ["It has exactly 1 pair of parallel sides.", f.par === 1],
    ["It has 4 right angles.", f.right === 4],
    ["All 4 sides are the same length.", f.eq],
    ["It has no right angles.", f.right === 0],
  ];
  const order = shuffle(r, claims.map((_, i) => i)), shown = order.map((i) => claims[i]);
  return {
    prompt: "Select ALL the statements that are true for this quadrilateral.",
    image: gridPic(p),
    hint: "Check the sides one pair at a time: are they parallel? Then look at the corners and the side lengths.",
    solution: `${f.text} So the true statements are: ${shown.filter(([, ok]) => ok).map(([c]) => c).join(" ")} It is a ${QNAME[t]}.`,
    choices: shown.map(([c]) => c), answerIndices: shown.flatMap(([, ok], i) => ok ? [i] : []),
  };
});

const quadProps = generator(2, (r, k, mode) => {
  const t = pick(r, QUADS), p = quad(r, t), f = facts(p), n = k ? f.right : f.par;
  return {
    prompt: `How many ${k ? "right angles" : "pairs of parallel sides"} does this quadrilateral have?`,
    image: gridPic(p),
    hint: k ? "Check each of the 4 corners with the square corner of a sheet of paper." : "Look for opposite sides that go in the same direction on the grid.",
    solution: `${f.text} So the answer is $${n}$.${t !== "none" ? ` (It is a ${t}.)` : ""}`,
    ...numAns(r, mode, n, [4, 2, 1, 0, 3]),
  };
});

const CLUES: Record<Exclude<Quad, "none">, string[][]> = {
  square: [["All my sides are the same length.", "My 4 sides are equal."], ["I have 4 right angles.", "All my angles are right angles."]],
  rectangle: [["I have 4 right angles.", "All my angles are right angles."], ["My sides are not all the same length.", "Two of my sides are longer than the other two."]],
  rhombus: [["All my sides are the same length.", "My 4 sides are equal."], ["I have no right angles.", "None of my angles is a right angle."]],
  parallelogram: [["I have 2 pairs of parallel sides.", "My opposite sides are parallel."], ["I have no right angles.", "None of my angles is a right angle."], ["My sides are not all the same length.", "Two of my sides are longer than the other two."]],
  trapezoid: [["I have only 1 pair of parallel sides.", "Exactly two of my sides are parallel."]],
};
const START = ["I have 4 sides.", "I am a quadrilateral.", "I have 4 vertices.", "I have 4 angles."];
const riddle = generator(5, (r, k, mode) => {
  const t = SPECIAL[k], clues = shuffle(r, CLUES[t as Exclude<Quad, "none">].map((c) => pick(r, c)));
  if (t === "trapezoid" && r() < 0.5) clues.push(pick(r, ["My other two sides are not parallel.", "I have no right angles.", "I have 2 right angles."]));
  const pre = pick(r, START), name = pick(r, ["What am I?", "What is my special name?", "Who am I?"]);
  const hasRight = clues.some((c) => /2 right angles/.test(c));
  return {
    prompt: `${pre} ${clues.join(" ")} ${name}`,
    hint: "Use each clue to cross out the shapes it does not fit.",
    solution: `${RULES} The clues fit a ${t}${t === "trapezoid" && hasRight ? " (a trapezoid can have 2 right angles)" : ""}.${t === "square" ? " Only a square has both 4 right angles and 4 equal sides." : ""}`,
    ...(mode === "typed" ? { accept: [t, `a ${t}`], placeholder: "square, rectangle, rhombus, …" } : choices(r, t, shuffle(r, SPECIAL.filter((x) => x !== t)))),
  };
});

const thinkSides = generator(3, (r, k, mode) => {
  const who = pick(r, NAMES);
  if (k === 0) {
    const shape = pick(r, ["rectangle", "parallelogram"]), a = ri(r, 3, 12), b = ri(r, 2, a - 1), ans = 2 * (a + b);
    return {
      prompt: `Put on your thinking cap! ${who} makes a ${shape} with a piece of wire. One side is $${a}$ cm long and another side is $${b}$ cm long. How long is the wire?`,
      hint: `The opposite sides of a ${shape} are the same length.`,
      solution: `A ${shape} has 2 sides of $${a}$ cm and 2 sides of $${b}$ cm (opposite sides are equal).\n$${a} + ${b} + ${a} + ${b} = ${ans}$ cm. (Adding only $${a} + ${b} = ${a + b}$ forgets the other two sides.)`,
      ...numAns(r, mode, ans, [a + b, a * b, 4 * a, ans + 2], { unit: "cm" }),
    };
  }
  if (k === 1) {
    const shape = pick(r, ["rhombus", "square"]), a = ri(r, 3, 15), ans = 4 * a;
    return {
      prompt: `Put on your thinking cap! One side of a ${shape} is $${a}$ cm long. What is the total length of all its sides?`,
      hint: `What do you know about the sides of a ${shape}?`,
      solution: `All $4$ sides of a ${shape} are the same length. $4 \\times ${a} = ${ans}$ cm.`,
      ...numAns(r, mode, ans, [2 * a, a + 4, a * a, 3 * a], { unit: "cm" }),
    };
  }
  const shape = pick(r, ["rhombus", "square"]), a = ri(r, 2, 12), T = 4 * a;
  return {
    prompt: `Put on your thinking cap! ${who} bends a wire $${T}$ cm long to make a ${shape}, with no wire left over. How long is each side?`,
    hint: `How many sides of a ${shape} are the same length?`,
    solution: `A ${shape} has $4$ equal sides. $${T} \\div 4 = ${a}$ cm.`,
    ...numAns(r, mode, a, [T / 2, T - 4, 2 * a, a + 1], { unit: "cm" }),
  };
});

export const CH12: Chapter = {
  n: 12, title: "Angles, Lines, and Two-Dimensional Figures", question: "How can you classify polygons?",
  lessons: [
    { id: "12.1", title: "Introducing Angles", objective: "Know points, lines and line segments, and tell right angles from angles less than or greater than a right angle.", sources: [namePath, whichPath, angleKind, clockAngle, figureAngles, thinkRightAngles] },
    { id: "12.2", title: "Introducing Perpendicular and Parallel Lines", objective: "Identify perpendicular and parallel lines and line segments in pictures, figures and letters.", sources: [linePair, sideRelation, countPairs, letterLines, thinkLines] },
    { id: "12.3", title: "Polygons", objective: "Tell polygons from other figures and name polygons by their number of sides, vertices and angles.", sources: [polygonOrNot, namePolygon, countParts, polyWord] },
    { id: "12.4", title: "Quadrilaterals", objective: "Name and describe squares, rectangles, rhombuses, parallelograms and trapezoids by their sides and angles.", sources: [bestName, selectAll, quadProps, riddle, thinkSides] },
  ],
};
