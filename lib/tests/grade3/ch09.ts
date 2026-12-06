// Grade 3, Chapter 9 — Area and Perimeter. Original problems written to
// each lesson's objective; figures, numbers and contexts are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import { imgChoice } from "./svg";
import type { Chapter } from "./types";
import { polyomino, addHalves, normalize, perimeter, area, gridPicture, shapePicture, type Fig } from "./pictures-ch09";

// ---------------------------------------------------------------- helpers
type Base = { prompt: string; solution: string; hint?: string; image?: string };
/** A numeric question: typed, or multiple choice from misconception distractors (numbers or ready strings). */
function ask(r: Rng, mode: AnswerMode, base: Base, ans: number, wrong: (number | string)[], fmt: (v: number) => string, unit: string, orig: "typed" | "mc" = "typed"): Problem {
  if (mode === "typed" || (mode === "original" && orig === "typed")) return { ...base, answer: ans, unit, answerLabel: fmt(ans) };
  const right = fmt(ans), seen = new Set([right]), ds: string[] = [];
  for (const w of [...wrong, ans + 1, ans + 2, ans - 1, ans + 3, ans + 4]) {
    if (ds.length >= 3) break;
    if (typeof w === "number" && !(w > 0)) continue;
    const s = typeof w === "string" ? w : fmt(w);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
  }
  return { ...base, ...mc(r, right, ds) };
}
const choose = (r: Rng, base: Base, right: string, wrong: string[]): Problem => ({ ...base, ...mc(r, right, wrong) });

const len$ = (v: number, u: string) => `$${v}\\ \\text{${u}}$`;
const sq$ = (v: number, u: string) => `$${v}\\ \\text{${u}}^2$`;
const sqU = (u: string) => `${u}²`;
const su = (v: number) => `$${v}$ square units`;
const un = (v: number) => `$${v}$ units`;
const NAMES = ["Maya", "Leo", "Ava", "Noah", "Zoe", "Omar", "Lily", "Ben", "Ivy", "Sam", "Ana", "Kai", "Ella", "Raj", "Mia", "Theo", "Rosa", "Finn"];
const UNIT_WORD: Record<string, string> = { cm: "centimeter", in: "inch", m: "meter", ft: "foot" };
const sqWord = (u: string) => `square ${u === "in" ? "inches" : u === "ft" ? "feet" : UNIT_WORD[u] + "s"}`;

/** A figure of n whole squares and nh half squares, normalized. */
function makeFig(r: Rng, n: number, nh: number, bw: number, bh: number): { fig: Fig; w: number; h: number } {
  while (bw * bh < n + 3) if (bh <= bw) bh++; else bw++;
  for (let t = 0; ; t++) {
    const cells = polyomino(r, bw, bh, n), halves = nh ? addHalves(r, cells, nh, bw, bh) : [];
    if (halves.length === nh || t > 30) return normalize({ cells, halves: halves.slice(0, halves.length - (halves.length % 2)) });
  }
}
const one = (f: { fig: Fig; w: number; h: number }, legend?: string, outline = false) => gridPicture([{ fig: f.fig, dx: 1, dy: 1 }], f.w + 2, f.h + 2, { legend, outline });
const rowCounts = (f: Fig) => {
  const rows = new Map<number, number>();
  for (const [, y] of f.cells) rows.set(y, (rows.get(y) ?? 0) + 1);
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
};
const rowSum = (f: Fig) => { const c = rowCounts(f); return c.length > 1 ? `Row by row: $${c.join(" + ")} = ${f.cells.length}$.` : ""; };

// ================================================================ 9.1 Area
const countSquares = generator(4, (r, k, mode) => {
  const n = ri(r, 5 + k, 9 + 2 * k), f = makeFig(r, n, 0, ri(r, 4, 6), ri(r, 3, 5)), P = perimeter(f.fig.cells);
  return ask(r, mode, {
    prompt: "Each square on the grid is 1 square unit. What is the area of the shaded figure?", image: one(f),
    hint: "Count the shaded squares row by row.",
    solution: `Area is the number of square units that cover the figure. ${rowSum(f.fig)} The area is ${su(n)}.${P !== n ? ` (Counting the sides around the outside gives ${P}: that is the perimeter, not the area.)` : ""}`,
  }, n, [P, n + 1, n - 1, n + 2], su, "square units");
});
const halfSquares = generator(3, (r, k, mode) => {
  const nh = 2 * (k + 1), n = ri(r, 3, 9), f = makeFig(r, n, nh, ri(r, 3, 5), ri(r, 2, 4)), A = area(f.fig), h = f.fig.halves.length;
  return ask(r, mode, {
    prompt: "Each square on the grid is 1 square unit. What is the area of the shaded figure?", image: one(f),
    hint: "Two half squares make one whole square.",
    solution: `There are ${n} whole squares and ${h} half squares. Two halves make 1 whole, so ${h} halves make ${h / 2} square${h > 2 ? "s" : ""}. Area $= ${n} + ${h / 2} = ${A}$ square units. (Counting each half as a whole square would give ${n + h}.)`,
  }, A, [n + h, n, A + 1], su, "square units");
});
function twoFigs(r: Rng, same: boolean, halves: boolean) {
  const nA = ri(r, 6, 12);
  let nB = same ? nA : ri(r, 6, 12);
  if (!same && nB === nA) nB = nA + pick(r, [-2, -1, 1, 2]);
  const hA = halves ? pick(r, [0, 2]) : 0, hB = halves ? pick(r, [0, 2]) : 0;
  const A = makeFig(r, nA - hA / 2, hA, 4, 4), B = makeFig(r, nB - hB / 2, hB, 4, 4);
  const H = Math.max(A.h, B.h) + 2, W = A.w + B.w + 4;
  const image = gridPicture([{ fig: A.fig, dx: 1, dy: 1, label: "A" }, { fig: B.fig, dx: A.w + 3, dy: 1, label: "B", color: "#ffd27a" }], W, H);
  return { a: area(A.fig), b: area(B.fig), image, A, B };
}
const describe = (f: Fig, nm: string) => f.halves.length ? `${nm}: ${f.cells.length} whole squares and ${f.halves.length} halves $= ${area(f)}$ square units` : `${nm}: ${f.cells.length} squares $= ${f.cells.length}$ square units`;
const compareAreas = generator(2, (r, k, mode) => {
  if (k === 0) {
    const t = twoFigs(r, r() < 0.25, r() < 0.5), ans = t.a > t.b ? "Figure A" : t.a < t.b ? "Figure B" : "They have the same area";
    return choose(r, {
      prompt: "Which figure has the greater area?", image: t.image, hint: "Count the square units in each figure.",
      solution: `${describe(t.A.fig, "A")}; ${describe(t.B.fig, "B")}. ${t.a === t.b ? "The areas are equal." : `${t.a > t.b ? "A" : "B"} has the greater area.`} A figure can look bigger (wider or taller) and still cover fewer squares.`,
    }, ans, ["Figure A", "Figure B", "They have the same area"].filter((s) => s !== ans));
  }
  const t = twoFigs(r, false, r() < 0.5), d = Math.abs(t.a - t.b), big = t.a > t.b ? "A" : "B", small = big === "A" ? "B" : "A";
  return ask(r, mode, {
    prompt: `How many more square units does figure ${big} cover than figure ${small}?`, image: t.image,
    solution: `${describe(t.A.fig, "A")}; ${describe(t.B.fig, "B")}. $${Math.max(t.a, t.b)} - ${Math.min(t.a, t.b)} = ${d}$ square units more.`,
  }, d, [t.a + t.b, Math.max(t.a, t.b), d + 2], su, "square units");
});
const pickFigure = generator(2, (r, k) => {
  const N = ri(r, 6, 11), areas = shuffle(r, [N, N - 1, N + 1, N + 2]);
  const figs = areas.map((a) => { const nh = k ? pick(r, [0, 2, 4]) : 0; return makeFig(r, a - nh / 2, nh, 4, 3); });
  // all pictures on the same size of grid so the squares look the same size
  const W = Math.max(...figs.map((f) => f.w)) + 2, H = Math.max(...figs.map((f) => f.h)) + 2;
  const choices = figs.map((f) => imgChoice(gridPicture([{ fig: f.fig, dx: 1, dy: 1 }], W, H, { cell: 24 }), "a shaded figure on a grid"));
  const i = areas.indexOf(N);
  const desc = figs.map((f, j) => `${"ABCD"[j]}: ${area(f.fig)}`).join(", ");
  return {
    prompt: `${pick(r, NAMES)} drew four figures on grid paper. Which figure has an area of ${N} square units? (Each square is 1 square unit${k ? "; a half square is half a square unit" : ""}.)`, html: true,
    choices, answerIndex: i,
    solution: `Count the square units in each figure${k ? " (two half squares make one square unit)" : ""}. The areas, in the order shown, are ${desc}. The one with ${N} square units is the answer.`,
  };
});
const thinkArea = generator(3, (r, k, mode) => {
  const who = pick(r, NAMES);
  if (k === 0) {
    const n = ri(r, 3, 12), h = 2 * ri(r, 1, 4);
    return ask(r, mode, {
      prompt: `${who} makes a figure from ${n} unit squares and ${h} half squares (each half square is a unit square cut along its diagonal). What is the area of the figure?`,
      solution: `${h} half squares make $${h} \\div 2 = ${h / 2}$ whole squares. Area $= ${n} + ${h / 2} = ${n + h / 2}$ square units.`,
    }, n + h / 2, [n + h, n, n + h / 2 + 1], su, "square units");
  }
  if (k === 1) {
    const rows = ri(r, 3, 6), cols = ri(r, 3, 7), x = ri(r, 1, Math.min(5, cols - 1));
    return ask(r, mode, {
      prompt: `${who} covers a rectangle with unit squares: ${rows} rows of ${cols} squares. Then ${who} takes away ${x} squares from one corner. What is the area of the figure that is left?`,
      solution: `The rectangle has $${rows} \\times ${cols} = ${rows * cols}$ squares. Taking away ${x}: $${rows * cols} - ${x} = ${rows * cols - x}$ square units.`,
    }, rows * cols - x, [rows * cols, rows + cols - x, rows * cols + x], su, "square units");
  }
  const A = ri(r, 6, 14), n = ri(r, 2, A - 1), h = 2 * (A - n);
  return ask(r, mode, {
    prompt: `A figure has an area of ${A} square units. It is made of ${n} whole unit squares and some half squares. How many half squares are there?`,
    hint: "How much area do the half squares make? Each square unit is 2 halves.",
    solution: `The half squares make $${A} - ${n} = ${A - n}$ square units. Each square unit is 2 halves, so there are $${A - n} \\times 2 = ${h}$ half squares.`,
  }, h, [A - n, A + n, h + 2], (v) => `$${v}$`, "half squares");
});

// ================================================================ 9.2 cm² and in²
const SMALL_UNITS = ["cm", "in"];
const legendFor = (u: string) => `Each square is 1 ${u === "in" ? "in" : u} by 1 ${u === "in" ? "in" : u}`;
const gridSmall = generator(2, (r, k, mode) => {
  const u = pick(r, SMALL_UNITS), nh = k ? pick(r, [2, 4]) : 0, n = ri(r, 5, 12), f = makeFig(r, n, nh, ri(r, 4, 6), ri(r, 3, 4));
  const A = area(f.fig), P = perimeter(f.fig.cells), h = f.fig.halves.length;
  return ask(r, mode, {
    prompt: `What is the area of the shaded figure in ${sqWord(u)}?`, image: one(f, legendFor(u)),
    hint: `Each whole square is 1 ${sqWord(u).replace(/s$/, "").replace("inche", "inch").replace("feet", "foot")}${k ? "; a half square is half of one" : ""}.`,
    solution: (h ? `${n} whole squares and ${h} half squares: $${n} + ${h / 2} = ${A}$. ` : `${rowSum(f.fig)} `) + `Each square is $1\\ \\text{${u}}^2$, so the area is ${sq$(A, u)}. (Area is in square units, ${sq$(A, u)}, not ${len$(A, u)}.)`,
  }, A, [len$(A, u), h ? n + h : P, A + 1, A - 1], (v) => sq$(v, u), sqU(u));
});
const tiledRect = generator(2, (r, k, mode) => {
  const u = SMALL_UNITS[k], rows = ri(r, 2, 6), cols = ri(r, 3, 8), A = rows * cols;
  const cells: [number, number][] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells.push([x, y]);
  const thing = pick(r, ["sticker", "photo", "note card", "tile", "patch of fabric", "label"]);
  return ask(r, mode, {
    prompt: `A ${thing} covers this part of ${u === "cm" ? "centimeter" : "inch"} grid paper. What is its area?`,
    image: gridPicture([{ fig: { cells, halves: [] }, dx: 1, dy: 1 }], cols + 2, rows + 2, { legend: legendFor(u) }),
    hint: "How many rows? How many squares in each row?",
    solution: `There are ${rows} rows with ${cols} squares in each: $${rows} \\times ${cols} = ${A}$. The area is ${sq$(A, u)}. (Adding ${rows} and ${cols} gives the lengths of two sides, not the area.)`,
  }, A, [rows + cols, 2 * (rows + cols), A + cols, A - rows], (v) => sq$(v, u), sqU(u));
});
const compareSmall = generator(2, (r, k, mode) => {
  const u = pick(r, SMALL_UNITS), t = twoFigs(r, false, k === 1), d = Math.abs(t.a - t.b), big = t.a > t.b ? "A" : "B";
  const image = t.image;
  return ask(r, mode, {
    prompt: `Two stickers, A and B, are drawn on ${u === "cm" ? "centimeter" : "inch"} grid paper (each square is $1\\ \\text{${u}}^2$). How much greater is the area of sticker ${big}?`,
    image, solution: `${describe(t.A.fig, "A")}; ${describe(t.B.fig, "B")}. Difference: $${Math.max(t.a, t.b)} - ${Math.min(t.a, t.b)} = ${d}$, so ${sq$(d, u)}.`,
  }, d, [len$(d, u), t.a + t.b, d + 2], (v) => sq$(v, u), sqU(u));
});
const thinkSmall = generator(3, (r, k, mode) => {
  const u = pick(r, SMALL_UNITS), who = pick(r, NAMES);
  if (k === 0) {
    const w = ri(r, 2, 6), l = ri(r, w + 1, 10), A = l * w;
    return ask(r, mode, {
      prompt: `${who} draws a rectangle on ${u === "cm" ? "centimeter" : "inch"} grid paper. Its area is ${sq$(A, u)} and it is ${len$(w, u)} wide. How long is it?`,
      hint: `Which number times ${w} makes ${A}?`,
      solution: `Length × width = area, so length $\\times ${w} = ${A}$. $${A} \\div ${w} = ${l}$, so it is ${len$(l, u)} long.`,
    }, l, [A - w, A / 2 - w > 0 ? A / 2 - w : l + 2, A], (v) => len$(v, u), u);
  }
  if (k === 1) {
    const [a, b] = [ri(r, 2, 6), ri(r, 3, 8)], [c, d] = [ri(r, 2, 6), ri(r, 3, 8)];
    if (a * b === c * d) return thinkSmall.make(r, 2, mode);
    const [x, y] = shuffle(r, NAMES).slice(0, 2), big = a * b > c * d ? x : y, diff = Math.abs(a * b - c * d);
    return ask(r, mode, {
      prompt: `${x}'s stamp is ${len$(a, u)} by ${len$(b, u)}. ${y}'s stamp is ${len$(c, u)} by ${len$(d, u)}. How much greater is the area of ${big}'s stamp?`,
      solution: `${x}: $${a} \\times ${b} = ${a * b}$. ${y}: $${c} \\times ${d} = ${c * d}$. Difference: $${Math.max(a * b, c * d)} - ${Math.min(a * b, c * d)} = ${diff}$, so ${sq$(diff, u)}.`,
    }, diff, [Math.abs(a + b - c - d) || diff + 3, a * b + c * d, diff + 1], (v) => sq$(v, u), sqU(u));
  }
  const s = ri(r, 2, 9);
  return ask(r, mode, {
    prompt: `A square has sides of ${len$(s, u)}. How many 1-${u === "cm" ? "centimeter" : "inch"} squares cover it? What is its area?`,
    solution: `It is ${s} rows of ${s} squares: $${s} \\times ${s} = ${s * s}$. The area is ${sq$(s * s, u)}. (Its perimeter is $4 \\times ${s} = ${4 * s}$ ${u}, a length, not an area.)`,
  }, s * s, [4 * s, 2 * s, s * s + s], (v) => sq$(v, u), sqU(u));
});

// ================================================================ 9.3 m² and ft²
const ROOMS = ["classroom", "kitchen", "bedroom", "library", "garden", "patio", "playroom", "shop floor", "garage", "hallway"];
const BIG_UNITS = ["m", "ft"];
const floorPlan = generator(3, (r, k, mode) => {
  const u = pick(r, BIG_UNITS), n = ri(r, 10 + 3 * k, 16 + 3 * k), f = makeFig(r, n, 0, ri(r, 5, 7), ri(r, 4, 5)), room = pick(r, ROOMS);
  return ask(r, mode, {
    prompt: `This is the plan of a ${room}. What is its area in ${sqWord(u)}?`, image: one(f, `Each square is 1 ${u} by 1 ${u}`),
    hint: "Count the squares row by row.",
    solution: `${rowSum(f.fig)} Each square is $1\\ \\text{${u}}^2$, so the area is ${sq$(n, u)}.`,
  }, n, [perimeter(f.fig.cells), len$(n, u), n + 1, n - 1], (v) => sq$(v, u), sqU(u));
});
const bigRect = generator(2, (r, k, mode) => {
  const u = pick(r, BIG_UNITS), a = ri(r, 3, 9), b = ri(r, a + 1, 12), A = a * b, who = pick(r, NAMES);
  if (k === 0) {
    const place = pick(r, ["patio", "porch", "kitchen floor", "bathroom floor", "path", "deck"]);
    return ask(r, mode, {
      prompt: `${who}'s ${place} is covered with square tiles that are 1 ${u === "m" ? "meter" : "foot"} on each side. There are ${a} rows of ${b} tiles. What is the area?`,
      solution: `$${a} \\times ${b} = ${A}$ tiles, and each tile is $1\\ \\text{${u}}^2$. The area is ${sq$(A, u)}.`,
    }, A, [a + b, 2 * (a + b), A + b], (v) => sq$(v, u), sqU(u));
  }
  const place = pick(r, ["vegetable garden", "rug", "playground", "swimming pool cover", "lawn", "stage"]);
  return ask(r, mode, {
    prompt: `A rectangular ${place} is ${len$(b, u)} long and ${len$(a, u)} wide. What is its area?`,
    image: shapePicture([[0, 0], [b, 0], [b, a], [0, a]], [`${b} ${u}`, `${a} ${u}`, null, null]),
    solution: `Area of a rectangle = length × width: $${b} \\times ${a} = ${A}$. The area is ${sq$(A, u)}. (${len$(2 * (a + b), u)} would be the distance around it, the perimeter.)`,
  }, A, [2 * (a + b), a + b, len$(A, u)], (v) => sq$(v, u), sqU(u));
});
const SMALL_AREAS = ["a postage stamp", "a playing card", "a sticky note", "a phone screen", "a coin", "a page of a notebook", "a book cover", "a bookmark", "a computer key", "a photo in a wallet"];
const BIG_AREAS = ["a classroom floor", "a basketball court", "a bedroom floor", "a soccer field", "a parking lot", "a school playground", "a garden", "the roof of a house", "a swimming pool", "a tennis court"];
const chooseUnit = generator(2, (r, k) => {
  const metric = k === 0, small = r() < 0.5, obj = pick(r, small ? SMALL_AREAS : BIG_AREAS);
  const [su_, bu] = metric ? ["cm", "m"] : ["in", "ft"];
  const right = small ? `square ${metric ? "centimeters" : "inches"} ($\\text{${su_}}^2$)` : `square ${metric ? "meters" : "feet"} ($\\text{${bu}}^2$)`;
  const other = small ? `square ${metric ? "meters" : "feet"} ($\\text{${bu}}^2$)` : `square ${metric ? "centimeters" : "inches"} ($\\text{${su_}}^2$)`;
  const lenU = small ? `${metric ? "centimeters" : "inches"} ($\\text{${su_}}$)` : `${metric ? "meters" : "feet"} ($\\text{${bu}}$)`;
  return choose(r, {
    prompt: `Which ${metric ? "metric" : "customary"} unit would you use to measure the area of ${obj}?`,
    solution: `Area is measured in square units. ${obj[0].toUpperCase() + obj.slice(1)} is ${small ? "small" : "large"}, so ${right.replace(/ \(.*/, "")} make sense. ${lenU.replace(/ \(.*/, "")} measure length, not area.`,
  }, right, [other, lenU]);
});
const EST: [string, number, string][] = [
  ["a placemat", 1300, "cm"], ["a tablet screen", 300, "cm"], ["a bus ticket", 30, "cm"], ["a kitchen floor", 15, "m"], ["a basketball court", 420, "m"],
  ["a wallet photo", 24, "in"], ["a sheet of notebook paper", 94, "in"], ["a bedroom floor", 140, "ft"], ["a tabletop", 20, "ft"],
  ["a postage stamp", 6, "cm"], ["a sticky note", 50, "cm"], ["a playing card", 55, "cm"], ["a phone screen", 90, "cm"], ["a sheet of paper", 600, "cm"],
  ["a classroom floor", 70, "m"], ["a bedroom floor", 12, "m"], ["a door", 2, "m"], ["a tennis court", 260, "m"], ["a parking space", 12, "m"],
  ["a sticker", 4, "in"], ["a greeting card", 35, "in"], ["a dinner plate", 80, "in"],
  ["a living room floor", 300, "ft"], ["a doormat", 6, "ft"], ["a garage floor", 400, "ft"], ["a bathroom floor", 50, "ft"],
];
const estimateArea = generator(1, (r) => {
  const [obj, v, u] = pick(r, EST), other = { cm: "m", m: "cm", in: "ft", ft: "in" }[u]!;
  const wrong2 = v >= 50 ? Math.round(v / 10) : v * 100;
  return choose(r, {
    prompt: `Which is the best estimate for the area of ${obj}?`,
    solution: `${sq$(v, u)} is about right for ${obj}. ${sq$(v, other)} would be far too ${["cm", "in"].includes(u) ? "big" : "small"}, and ${sq$(wrong2, u)} is ${wrong2 > v ? "much too big" : "much too small"}.`,
  }, sq$(v, u), [sq$(v, other), sq$(wrong2, u)]);
});
const thinkBig = generator(3, (r, k, mode) => {
  const u = pick(r, BIG_UNITS), who = pick(r, NAMES);
  if (k === 0) {
    const a = ri(r, 4, 9), b = ri(r, 5, 10), c = ri(r, 2, a - 1), d = ri(r, 2, b - 1), left = a * b - c * d;
    return ask(r, mode, {
      prompt: `A room is ${len$(a, u)} by ${len$(b, u)}. A rug that is ${len$(c, u)} by ${len$(d, u)} lies on the floor. How much of the floor is not covered by the rug?`,
      hint: "Find both areas, then subtract.",
      solution: `Floor: $${a} \\times ${b} = ${a * b}$. Rug: $${c} \\times ${d} = ${c * d}$. Not covered: $${a * b} - ${c * d} = ${left}$, so ${sq$(left, u)}.`,
    }, left, [a * b, c * d, (a - c) * (b - d)], (v) => sq$(v, u), sqU(u));
  }
  if (k === 1) {
    const a = ri(r, 3, 8), b = ri(r, 3, 9), p = ri(r, 2, 6), A = a * b;
    return ask(r, mode, {
      prompt: `${who} wants to tile a patio that is ${len$(a, u)} by ${len$(b, u)}. Each square tile covers $1\\ \\text{${u}}^2$ and costs \\$${p}. How much do the tiles cost?`,
      solution: `Area: $${a} \\times ${b} = ${A}$, so ${A} tiles. Cost: $${A} \\times ${p} = ${A * p}$ dollars.`,
    }, A * p, [A, 2 * (a + b) * p, (a + b) * p], (v) => `\\$${v}`, "dollars");
  }
  const a = ri(r, 3, 7), b = ri(r, 3, 8), c = ri(r, 2, 6), d = ri(r, 3, 7), tot = a * b + c * d;
  return ask(r, mode, {
    prompt: `A house has two rectangular rooms. One is ${len$(a, u)} by ${len$(b, u)}; the other is ${len$(c, u)} by ${len$(d, u)}. What is their total floor area?`,
    solution: `$${a} \\times ${b} = ${a * b}$ and $${c} \\times ${d} = ${c * d}$. Total: $${a * b} + ${c * d} = ${tot}$, so ${sq$(tot, u)}.`,
  }, tot, [a + b + c + d, (a + c) * (b + d), tot + 2], (v) => sq$(v, u), sqU(u));
});

// ================================================================ 9.4 Perimeter and area
const ALL_UNITS = ["cm", "m", "in", "ft"];
const gridPerimeter = generator(3, (r, k, mode) => {
  const n = ri(r, 4 + 2 * k, 8 + 2 * k), f = makeFig(r, n, 0, ri(r, 3, 5), ri(r, 3, 4)), P = perimeter(f.fig.cells);
  return ask(r, mode, {
    prompt: "Each side of a square on the grid is 1 unit. What is the perimeter of the figure?", image: one(f, undefined, true),
    hint: "Go around the outside and count the sides of squares on the thick line.",
    solution: `Perimeter is the distance around the figure. Counting the unit sides on the outline gives ${un(P)}.${P !== n ? ` (${n} is the number of squares inside: that is the area.)` : ""}`,
  }, P, [n, P - 2, P + 2, P - 1], un, "units");
});
const bothGrid = generator(2, (r, k, mode) => {
  const n = ri(r, 4 + 2 * k, 8 + 3 * k), f = makeFig(r, n, 0, ri(r, 3, 5), ri(r, 3, 4)), P = perimeter(f.fig.cells), image = one(f, undefined, true);
  const solution = `Area: count the squares inside, ${rowSum(f.fig) || `${n}.`} so ${su(n)}. Perimeter: count the unit sides along the outline: ${un(P)}. Area counts squares; perimeter counts sides around the edge.`;
  const prompt = "Each square on the grid is 1 square unit, and each side is 1 unit. Find the area and the perimeter of the figure.";
  if (mode === "typed") return { prompt, image, solution, fields: [{ label: "Area", answer: n }, { label: "Perimeter", answer: P }], answerLabel: `area ${su(n)}, perimeter ${un(P)}` };
  const S = (a: number, p: number) => `area ${su(a)}, perimeter ${un(p)}`;
  return choose(r, { prompt, image, solution }, S(n, P), [S(P, n), S(n, P + 2), S(n + 1, P), S(n, P - 2)].filter((s) => s !== S(n, P)).slice(0, 3));
});
const rect = (l: number, w: number, top: string | null, right: string | null, bottom: string | null = null, left: string | null = null) =>
  shapePicture([[0, 0], [l, 0], [l, w], [0, w]], [top, right, bottom, left]);
const rectArea = generator(2, (r, k, mode) => {
  const u = pick(r, ALL_UNITS), w = ri(r, 2, 9), l = ri(r, w + (k ? 0 : 1), 12), A = l * w, sq = l === w;
  return ask(r, mode, {
    prompt: sq ? `What is the area of this square?` : `What is the area of this rectangle?`,
    image: rect(l, w, `${l} ${u}`, `${w} ${u}`),
    hint: "Area of a rectangle = length × width.",
    solution: `The rectangle is ${w} rows of ${l} unit squares: $${l} \\times ${w} = ${A}$. The area is ${sq$(A, u)}. (${l} + ${w} = ${l + w} only adds two sides, and $2 \\times (${l} + ${w}) = ${2 * (l + w)}$ is the perimeter.)`,
  }, A, [2 * (l + w), l + w, len$(A, u), A + l], (v) => sq$(v, u), sqU(u));
});
const missingSide = generator(2, (r, k, mode) => {
  const u = pick(r, ALL_UNITS), w = ri(r, 2, 9), l = ri(r, w + 1, 12), A = l * w;
  const [askL, given] = k === 0 ? [l, w] : [w, l];
  return ask(r, mode, {
    prompt: `The area of this rectangle is ${sq$(A, u)}. What is the missing length?`,
    image: k === 0 ? rect(l, w, `? ${u}`, `${w} ${u}`) : rect(l, w, `${l} ${u}`, `? ${u}`),
    hint: `Think: what number times ${given} is ${A}?`,
    solution: `Length × width = area, so the missing side × ${given} = ${A}. $${A} \\div ${given} = ${askL}$. The missing length is ${len$(askL, u)}. (Subtracting, $${A} - ${given}$, does not work: area comes from multiplying.)`,
  }, askL, [A - given, A / 2 - given > 0 ? A / 2 - given : askL + 3, askL + 1], (v) => len$(v, u), u);
});
/** An L or T shape: points, labels shown, area, and the split into two rectangles. */
export function compound(r: Rng, u: string) {
  if (r() < 0.55) {
    const W = ri(r, 5, 12), H = ri(r, 4, 10), cw = ri(r, 2, W - 2), ch = ri(r, 2, H - 2);
    let pts: [number, number][] = [[0, 0], [W - cw, 0], [W - cw, ch], [W, ch], [W, H], [0, H]];
    if (r() < 0.5) pts = pts.map(([x, y]) => [W - x, y]);
    if (r() < 0.5) pts = pts.map(([x, y]) => [x, H - y]);
    const lab = [`${W - cw} ${u}`, null, null, `${H - ch} ${u}`, `${W} ${u}`, `${H} ${u}`];
    const a1 = (W - cw) * H, a2 = cw * (H - ch);
    return {
      pts, lab, A: a1 + a2, box: W * H, P: 2 * (W + H), dbl: (W - cw) * H + W * (H - ch),
      perSol: `The unmarked sides: $${W} - ${W - cw} = ${cw}$ and $${H} - ${H - ch} = ${ch}$. All six sides: $${W - cw} + ${ch} + ${cw} + ${H - ch} + ${W} + ${H} = ${2 * (W + H)}$.`,
      split: `Split it into two rectangles: ${W - cw} by ${H} ($${W - cw} \\times ${H} = ${a1}$) and $${W} - ${W - cw} = ${cw}$ by ${H - ch} ($${cw} \\times ${H - ch} = ${a2}$). Total: $${a1} + ${a2} = ${a1 + a2}$.`,
    };
  }
  const W = ri(r, 6, 12), t = ri(r, 2, 4), s = ri(r, 2, W - 3), H = t + ri(r, 2, 7), a = ri(r, 1, W - s - 1);
  let pts: [number, number][] = [[0, 0], [W, 0], [W, t], [a + s, t], [a + s, H], [a, H], [a, t], [0, t]];
  if (r() < 0.4) pts = pts.map(([x, y]) => [x, H - y]);
  const lab = [`${W} ${u}`, `${t} ${u}`, null, `${H - t} ${u}`, `${s} ${u}`, null, null, null];
  const a1 = W * t, a2 = s * (H - t);
  return {
    pts, lab, A: a1 + a2, box: W * H, P: 2 * (W + H), dbl: W * t + s * H,
    perSol: `The two short sides of the bar next to the stem add up to $${W} - ${s} = ${W - s}$. The stem has two sides of ${H - t}, and the bar two ends of ${t}. All together: $${W} + ${t} + ${t} + ${W - s} + ${H - t} + ${H - t} + ${s} = ${2 * (W + H)}$.`,
    split: `Split it into the bar, ${W} by ${t} ($${W} \\times ${t} = ${a1}$), and the stem, ${s} by ${H - t} ($${s} \\times ${H - t} = ${a2}$). Total: $${a1} + ${a2} = ${a1 + a2}$.`,
  };
}
const compoundArea = generator(2, (r, _k, mode) => {
  const u = pick(r, ALL_UNITS), c = compound(r, u);
  return ask(r, mode, {
    prompt: `What is the area of this figure? (All the corners are square corners.)`, image: shapePicture(c.pts, c.lab),
    hint: "Cut the figure into two rectangles. Find each area and add.",
    solution: `${c.split} The area is ${sq$(c.A, u)}. (Multiplying the two longest sides would count the missing corner too.)`,
  }, c.A, [c.box, c.dbl !== c.A ? c.dbl : c.A + 4, len$(c.A, u), c.P], (v) => sq$(v, u), sqU(u));
});
const thinkPA = generator(3, (r, k, mode) => {
  const u = pick(r, ALL_UNITS);
  if (k === 0) {
    const s = ri(r, 2, 10);
    return ask(r, mode, {
      prompt: `A square has a perimeter of ${len$(4 * s, u)}. What is its area?`, hint: "A square has 4 equal sides. Find one side first.",
      solution: `Each side is $${4 * s} \\div 4 = ${s}$ ${u}. Area $= ${s} \\times ${s} = ${s * s}$, so ${sq$(s * s, u)}.`,
    }, s * s, [4 * s, s, (2 * s) ** 2], (v) => sq$(v, u), sqU(u));
  }
  if (k === 1) {
    const w = ri(r, 2, 8), l = ri(r, w + 1, 12), A = l * w;
    return ask(r, mode, {
      prompt: `A rectangle has an area of ${sq$(A, u)}. One side is ${len$(l, u)} long. What is its perimeter?`,
      hint: "Find the other side first.",
      solution: `The other side is $${A} \\div ${l} = ${w}$ ${u}. Perimeter $= ${l} + ${w} + ${l} + ${w} = ${2 * (l + w)}$, so ${len$(2 * (l + w), u)}.`,
    }, 2 * (l + w), [l + w, A, 2 * l + A], (v) => len$(v, u), u);
  }
  const s = ri(r, 2, 10);
  return ask(r, mode, {
    prompt: `A square has an area of ${sq$(s * s, u)}. What is its perimeter?`, hint: "Which number times itself makes the area?",
    solution: `$${s} \\times ${s} = ${s * s}$, so each side is ${len$(s, u)}. Perimeter $= 4 \\times ${s} = ${4 * s}$, so ${len$(4 * s, u)}.`,
  }, 4 * s, [s * s, s, 2 * s], (v) => len$(v, u), u);
});

// ================================================================ 9.5 More perimeter
/** A convex polygon with n sides drawn to scale, side labels = rounded lengths. */
function polygon(r: Rng, n: number): { pts: [number, number][]; sides: number[] } {
  for (;;) {
    const ex = 1 + r() * 0.4, rot = r() * Math.PI * 2;
    const angs = Array.from({ length: n }, (_, i) => rot + (2 * Math.PI * (i + (r() - 0.5) * 0.5)) / n);
    const pts = angs.map((a) => [Math.cos(a) * ex * (0.85 + r() * 0.3), Math.sin(a) * (0.85 + r() * 0.3)] as [number, number]);
    const L = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1]));
    const M = ri(r, 9, 18), mx = Math.max(...L), sides = L.map((l) => Math.round((l / mx) * M));
    if (Math.min(...sides) >= 2 && (n > 3 || sides.every((s, i) => s < sides[(i + 1) % 3] + sides[(i + 2) % 3]))) return { pts, sides };
  }
}
const POLY_NAMES: Record<number, string> = { 3: "triangle", 4: "four-sided figure", 5: "pentagon", 6: "hexagon" };
const polyPerimeter = generator(4, (r, k, mode) => {
  const n = k + 3, u = pick(r, ALL_UNITS), { pts, sides } = polygon(r, n), P = sides.reduce((s, x) => s + x, 0);
  return ask(r, mode, {
    prompt: `What is the perimeter of this ${POLY_NAMES[n]}?`, image: shapePicture(pts, sides.map((s) => `${s} ${u}`)),
    hint: "Add the lengths of all the sides.",
    solution: `Perimeter is the total length of all ${n} sides: $${sides.join(" + ")} = ${P}$. The perimeter is ${len$(P, u)}. (Check you used every side once.)`,
  }, P, [P - Math.min(...sides), P + Math.max(...sides), P + 1, P - 1], (v) => len$(v, u), u);
});
const missingPerimeter = generator(3, (r, k, mode) => {
  const n = k + 3, u = pick(r, ALL_UNITS), { pts, sides } = polygon(r, n), P = sides.reduce((s, x) => s + x, 0), i = ri(r, 0, n - 1), known = P - sides[i];
  const others = sides.filter((_, j) => j !== i);
  return ask(r, mode, {
    prompt: `The perimeter of this ${POLY_NAMES[n]} is ${len$(P, u)}. What is the length of the side marked ?`,
    image: shapePicture(pts, sides.map((s, j) => (j === i ? "?" : `${s} ${u}`))),
    hint: "Add the sides you know, then subtract from the perimeter.",
    solution: `Known sides: $${others.join(" + ")} = ${known}$. Missing side: $${P} - ${known} = ${sides[i]}$, so ${len$(sides[i], u)}.`,
  }, sides[i], [known, P + known, sides[i] + 1, sides[i] + 2], (v) => len$(v, u), u);
});
const rectPerimeter = generator(3, (r, k, mode) => {
  const u = pick(r, ALL_UNITS);
  if (k === 0) {
    const w = ri(r, 2, 9), l = ri(r, w + 1, 14), P = 2 * (l + w);
    return ask(r, mode, {
      prompt: `What is the perimeter of this rectangle?`, image: rect(l, w, `${l} ${u}`, `${w} ${u}`),
      hint: "A rectangle has two lengths and two widths.",
      solution: `Opposite sides of a rectangle are equal, so the sides are ${l}, ${w}, ${l} and ${w}: $${l} + ${w} + ${l} + ${w} = ${P}$. The perimeter is ${len$(P, u)}. (Adding just ${l} and ${w} counts only two of the four sides.)`,
    }, P, [l + w, l * w, 2 * l + w, P + 2], (v) => len$(v, u), u);
  }
  if (k === 1) {
    const s = ri(r, 2, 12);
    return ask(r, mode, {
      prompt: `What is the perimeter of this square?`, image: rect(s, s, `${s} ${u}`, null),
      solution: `All 4 sides of a square are equal: $4 \\times ${s} = ${4 * s}$. The perimeter is ${len$(4 * s, u)}.`,
    }, 4 * s, [2 * s, s * s, 3 * s, s], (v) => len$(v, u), u);
  }
  // an L or T with some sides unmarked: opposite sides add up
  const c = compound(r, u);
  return ask(r, mode, {
    prompt: `What is the perimeter of this figure? (All the corners are square corners.)`, image: shapePicture(c.pts, c.lab),
    hint: "Find the lengths of the unmarked sides first: the sides going one way add up to the side opposite them.",
    solution: `${c.perSol} The perimeter is ${len$(c.P, u)}. (Adding only the marked sides gives ${len$(c.lab.filter(Boolean).reduce((s, x) => s + parseInt(x!), 0), u)}.)`,
  }, c.P, [c.lab.filter(Boolean).reduce((s, x) => s + parseInt(x!), 0), c.A, c.P - 2], (v) => len$(v, u), u);
});
const fence = generator(4, (r, k, mode) => {
  const who = pick(r, NAMES);
  if (k === 0) {
    const u = pick(r, ["m", "ft"]), w = ri(r, 3, 12), l = ri(r, w + 1, 20), P = 2 * (l + w);
    return ask(r, mode, {
      prompt: `${who} puts a fence all the way around a rectangular garden that is ${len$(l, u)} long and ${len$(w, u)} wide. How much fence is needed?`,
      solution: `The fence goes around all four sides: $${l} + ${w} + ${l} + ${w} = ${P}$. ${len$(P, u)} of fence. (${l * w} would be the area of the garden.)`,
    }, P, [l + w, l * w, 2 * l + w], (v) => len$(v, u), u);
  }
  if (k === 1) {
    const u = pick(r, ["cm", "in"]), s = ri(r, 4, 15);
    return ask(r, mode, {
      prompt: `${who} glues ribbon around the edge of a square picture frame with sides of ${len$(s, u)}. How much ribbon is used?`,
      solution: `A square has 4 equal sides: $4 \\times ${s} = ${4 * s}$. ${len$(4 * s, u)} of ribbon.`,
    }, 4 * s, [2 * s, s * s, 3 * s], (v) => len$(v, u), u);
  }
  if (k === 2) {
    const u = pick(r, ["m", "ft"]), w = ri(r, 3, 10), l = ri(r, w + 2, 16), P = l + 2 * w;
    return ask(r, mode, {
      prompt: `A rectangular pen is ${len$(l, u)} long and ${len$(w, u)} wide. One long side is against a barn wall, so it needs no fence. How much fence is needed for the other three sides?`,
      hint: "Draw it: which sides get a fence?",
      solution: `Fence on one long side and two short sides: $${l} + ${w} + ${w} = ${P}$. ${len$(P, u)}. (All four sides would be $${2 * (l + w)}$; the wall side is not fenced.)`,
    }, P, [2 * (l + w), 2 * l + w, l + w], (v) => len$(v, u), u);
  }
  const u = "m", w = 10 * ri(r, 2, 9), l = w + 10 * ri(r, 1, 8), laps = ri(r, 2, 4), P = 2 * (l + w);
  return ask(r, mode, {
    prompt: `A park is a rectangle ${len$(l, u)} long and ${len$(w, u)} wide. ${who} walks around the edge of the park ${laps} times. How far does ${who} walk?`,
    solution: `Once around: $${l} + ${w} + ${l} + ${w} = ${P}$ m. ${laps} times: $${laps} \\times ${P} = ${laps * P}$ m.`,
  }, laps * P, [P, laps * (l + w), (laps + 1) * P], (v) => len$(v, u), u);
});
const factorPairs = (A: number, maxSide: number) => { const out: [number, number][] = []; for (let a = 1; a * a <= A; a++) if (A % a === 0 && A / a <= maxSide) out.push([a, A / a]); return out; };
const rectFig = (a: number, b: number): Fig => { const cells: [number, number][] = []; for (let y = 0; y < a; y++) for (let x = 0; x < b; x++) cells.push([x, y]); return { cells, halves: [] }; };
const sameArea = generator(4, (r, k) => {
  if (k <= 1) {
    let A: number, pA: [number, number], pB: [number, number];
    if (k === 0) { A = pick(r, [12, 16, 18, 24, 36]); [pA, pB] = shuffle(r, factorPairs(A, 9)).slice(0, 2); }
    else {
      const P = pick(r, [12, 14, 16, 18, 20]), half = P / 2;
      const pairs = Array.from({ length: Math.floor(half / 2) }, (_, i) => [i + 1, half - i - 1] as [number, number]).filter(([a, b]) => b <= 9);
      [pA, pB] = shuffle(r, pairs).slice(0, 2); A = P;
    }
    const fa = rectFig(...pA), fb = rectFig(pB[1] <= 6 && r() < 0.5 ? pB[1] : pB[0], pB[1] <= 6 && r() < 0.5 ? pB[0] : pB[1]);
    const H = Math.max(...fa.cells.map((c) => c[1]), ...fb.cells.map((c) => c[1])) + 3, wa = Math.max(...fa.cells.map((c) => c[0])) + 1;
    const wb = Math.max(...fb.cells.map((c) => c[0])) + 1;
    const image = gridPicture([{ fig: fa, dx: 1, dy: 1, label: "A" }, { fig: fb, dx: wa + 3, dy: 1, label: "B", color: "#ffd27a" }], wa + wb + 4, H);
    const [aA, aB, PA, PB] = [pA[0] * pA[1], pB[0] * pB[1], 2 * (pA[0] + pA[1]), 2 * (pB[0] + pB[1])];
    const desc = `A is ${pA[0]} by ${pA[1]}: area ${aA}, perimeter ${PA}. B is ${pB[0]} by ${pB[1]}: area ${aB}, perimeter ${PB}.`;
    if (k === 0) {
      const ans = PA > PB ? "Rectangle A" : "Rectangle B";
      return choose(r, {
        prompt: `Rectangles A and B have the same area. Which has the greater perimeter?`, image,
        solution: `${desc} Same area, different perimeters: the long, thin rectangle has the greater perimeter.`,
      }, ans, ["Rectangle A", "Rectangle B", "They have the same perimeter"].filter((s) => s !== ans));
    }
    const ans = aA > aB ? "Rectangle A" : "Rectangle B";
    return choose(r, {
      prompt: `Rectangles A and B have the same perimeter. Which has the greater area?`, image,
      solution: `${desc} Same perimeter, different areas: the rectangle closer to a square covers more.`,
    }, ans, ["Rectangle A", "Rectangle B", "They have the same area"].filter((s) => s !== ans));
  }
  const u = pick(r, ALL_UNITS), D = (p: [number, number]) => `$${p[0]}\\ \\text{${u}}$ by $${p[1]}\\ \\text{${u}}$`;
  if (k === 2) {
    const A = pick(r, [12, 16, 18, 20, 24, 30, 36, 40]), ps = factorPairs(A, 40).slice(0, 4), most = r() < 0.5;
    const best = most ? ps[0] : ps[ps.length - 1];
    return choose(r, {
      prompt: `Each rectangle below has an area of ${sq$(A, u)}. Which one has the ${most ? "greatest" : "least"} perimeter?`,
      solution: `Perimeters: ${ps.map((p) => `${p[0]} by ${p[1]}: $2 \\times (${p[0]} + ${p[1]}) = ${2 * (p[0] + p[1])}$`).join("; ")}. ${most ? "The longest, thinnest" : "The one closest to a square"} has the ${most ? "greatest" : "least"} perimeter.`,
    }, D(best), ps.filter((p) => p !== best).map(D));
  }
  const P = pick(r, [12, 14, 16, 18, 20, 22, 24]), half = P / 2, most = r() < 0.6;
  const ps = shuffle(r, Array.from({ length: Math.floor(half / 2) }, (_, i) => [i + 1, half - i - 1] as [number, number])).slice(0, 4).sort((a, b) => a[0] - b[0]);
  const best = most ? ps[ps.length - 1] : ps[0];
  return choose(r, {
    prompt: `Each rectangle below has a perimeter of ${len$(P, u)}. Which one has the ${most ? "greatest" : "least"} area?`,
    solution: `Areas: ${ps.map((p) => `${p[0]} by ${p[1]}: $${p[0]} \\times ${p[1]} = ${p[0] * p[1]}$`).join("; ")}. ${most ? "The one closest to a square" : "The longest, thinnest"} has the ${most ? "greatest" : "least"} area.`,
  }, D(best), ps.filter((p) => p !== best).map(D));
});
const thinkPerimeter = generator(3, (r, k, mode) => {
  const u = pick(r, ALL_UNITS);
  if (k === 0) {
    const w = ri(r, 2, 9), l = ri(r, w + 1, 14), P = 2 * (l + w);
    return ask(r, mode, {
      prompt: `A rectangle has a perimeter of ${len$(P, u)}. Its length is ${len$(l, u)}. What is its width?`,
      hint: "Two lengths and two widths make the perimeter.",
      solution: `Two lengths: $2 \\times ${l} = ${2 * l}$. The two widths make $${P} - ${2 * l} = ${2 * w}$, so one width is $${2 * w} \\div 2 = ${w}$. The width is ${len$(w, u)}.`,
    }, w, [P - l, 2 * w, P / 2], (v) => len$(v, u), u);
  }
  if (k === 1) {
    let w: number, l: number;
    do { w = ri(r, 2, 10); l = ri(r, w + 2, 16); } while ((l + w) % 2);
    const s = (l + w) / 2;
    return ask(r, mode, {
      prompt: `A square has the same perimeter as a rectangle that is ${len$(l, u)} by ${len$(w, u)}. How long is each side of the square?`,
      solution: `Rectangle perimeter: $${l} + ${w} + ${l} + ${w} = ${2 * (l + w)}$. A square has 4 equal sides: $${2 * (l + w)} \\div 4 = ${s}$. Each side is ${len$(s, u)}.`,
    }, s, [2 * (l + w), l + w, s + 2], (v) => len$(v, u), u);
  }
  const s = ri(r, 3, 15);
  return ask(r, mode, {
    prompt: `A square has a perimeter of ${len$(4 * s, u)}. How long is each side?`,
    solution: `4 equal sides make ${4 * s}: $${4 * s} \\div 4 = ${s}$. Each side is ${len$(s, u)}.`,
  }, s, [2 * s, 4 * s, s + 1], (v) => len$(v, u), u);
});

export const CH09: Chapter = {
  n: 9, title: "Area and Perimeter", question: "What is the relationship between area and perimeter?",
  lessons: [
    { id: "9.1", title: "Area", objective: "Find area by counting square units, including half squares, and compare areas.", sources: [countSquares, halfSquares, compareAreas, pickFigure, thinkArea] },
    { id: "9.2", title: "Square Units (cm² and in²)", objective: "Measure area in square centimeters and square inches on grids.", sources: [gridSmall, tiledRect, compareSmall, thinkSmall] },
    { id: "9.3", title: "Square Units (m² and ft²)", objective: "Measure area in square meters and square feet and choose a sensible unit.", sources: [floorPlan, bigRect, chooseUnit, estimateArea, thinkBig] },
    { id: "9.4", title: "Perimeter and Area", objective: "Find perimeter and area of figures, multiply length × width, find a missing side and the area of L- and T-shapes.", sources: [gridPerimeter, bothGrid, rectArea, missingSide, compoundArea, thinkPA] },
    { id: "9.5", title: "More Perimeter", objective: "Find perimeters of polygons, missing sides, real-world perimeters, and compare area with perimeter.", sources: [polyPerimeter, missingPerimeter, rectPerimeter, fence, sameArea, thinkPerimeter] },
  ],
};
