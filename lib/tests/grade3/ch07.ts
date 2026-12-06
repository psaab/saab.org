// Grade 3 Chapter 7 — Fractions ("How can you find equivalent fractions?").
// Original problems written to each lesson's objective; numbers, names,
// contexts and pictures are generated (pictures-ch07.ts).
import { ri, pick, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { imgChoice } from "./svg";
import { wholePic, wholesPic, twoBars, twoCircles, numberLine, twoLines, setPic, groupsPic, barModel, COLOURS, type ShapeKind, type Obj } from "./pictures-ch07";

// ---------------------------------------------------------------- helpers
export const F = (n: number | string, d: number | string) => `\\frac{${n}}{${d}}`;
const $F = (n: number | string, d: number | string) => `$${F(n, d)}$`;
const hF = (n: number | string, d: number | string) => `\\(${F(n, d)}\\)`; // in html problems
type Ans = Partial<Problem>;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const sub = (r: Rng, d: number, n: number) => new Set(shuffle(r, range(d)).slice(0, n));
const NAMES = ["Ava", "Ben", "Carlos", "Dina", "Eli", "Fatima", "Gus", "Hana", "Ivan", "Jada", "Kofi", "Lena", "Mei", "Noah", "Omar", "Priya", "Quinn", "Rosa", "Sam", "Tara", "Uma", "Victor", "Wen", "Yusuf", "Zoe"];
const names = (r: Rng, k: number) => shuffle(r, NAMES).slice(0, k);
const SING: Record<number, string> = { 1: "whole", 2: "half", 3: "third", 4: "fourth", 5: "fifth", 6: "sixth", 7: "seventh", 8: "eighth", 9: "ninth", 10: "tenth", 11: "eleventh", 12: "twelfth" };
/** "1 fourth", "3 fourths" (number in math). */
const nths = (n: number, d: number) => `$${n}$ ${n === 1 ? SING[d] : PLURAL[d]}`;
const pl = (n: number, w: string) => `$${n}$ ${w}${n === 1 ? "" : "s"}`;
const isAre = (n: number) => (n === 1 ? "is" : "are");
const PLURAL: Record<number, string> = { 1: "wholes", 2: "halves", 3: "thirds", 4: "fourths", 5: "fifths", 6: "sixths", 7: "sevenths", 8: "eighths", 9: "ninths", 10: "tenths", 11: "elevenths", 12: "twelfths" };

/** 3–5 distinct choices: the answer, then distractors (then fillers) in order of preference, shuffled. */
export function choices(r: Rng, answer: string, distractors: string[], fill: string[] = []): Ans {
  const seen = new Set([answer]), list = [answer];
  for (const d of [...distractors, ...fill]) if (!seen.has(d) && list.length < 5) { seen.add(d); list.push(d); }
  if (list.length < 3) throw new Error(`too few choices for ${answer}`);
  const c = shuffle(r, list);
  return { choices: c, answerIndex: c.indexOf(answer) };
}
/** "3/4", "3 / 4" or a whole number "2" -> [n, d]. */
export function parseFrac(s: string): [number, number] | null {
  const t = s.trim(), m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) return +m[2] > 0 ? [+m[1], +m[2]] : null;
  return /^\d+$/.test(t) ? [+t, 1] : null;
}
/** A fraction answer: choices, or typed "n/d" (any equal fraction, or exactly n/d if `exact`). */
function fracAns(r: Rng, mode: AnswerMode, n: number, d: number, dis: [number, number][], o: { exact?: boolean; mcOriginal?: boolean } = {}): Ans {
  if (mode === "mc" || (mode === "original" && o.mcOriginal)) {
    const fill: [number, number][] = [[n + 1, d], [n, d + 1], [d, n], [n + 2, d + 1], [n + 1, d + 2]];
    const ok = (x: [number, number][]) => x.filter(([a, b]) => a > 0 && b > 0 && a * d !== n * b).map(([a, b]) => $F(a, b));
    return choices(r, $F(n, d), ok(dis), ok(fill));
  }
  return {
    check: (s) => { const p = parseFrac(s); return !!p && (o.exact ? p[0] === n && p[1] === d : p[0] * d === n * p[1]); },
    answerLabel: `${n}/${d}`, placeholder: "a fraction, like 2/5",
  };
}
/** A whole-number answer. */
export function numAns(r: Rng, mode: AnswerMode, x: number, dis: number[], o: { unit?: string; mcOriginal?: boolean } = {}): Ans {
  if (mode === "mc" || (mode === "original" && o.mcOriginal)) {
    const ok = (v: number[]) => v.filter((y) => Number.isInteger(y) && y >= 0).map(String);
    return choices(r, String(x), ok(dis), ok([x + 1, x + 2, x * 2, x + 3]));
  }
  return { answer: x, tolerance: 0, unit: o.unit, placeholder: "a number" };
}
/** A short word answer (typed) or choices. */
export function wordAns(r: Rng, mode: AnswerMode, answer: string, dis: string[], accept: string[] = [], mcOriginal = true): Ans {
  if (mode === "mc" || (mode === "original" && mcOriginal)) return choices(r, answer, dis);
  return { accept: [answer, ...accept], placeholder: "type your answer" };
}
function unequalWidths(r: Rng, d: number) {
  for (;;) { const w = range(d).map(() => ri(r, 2, 7)); if (Math.max(...w) >= 2 * Math.min(...w)) return w; }
}
const shapeWord = (k: ShapeKind) => (k === "circle" ? "circle" : k === "grid" ? "rectangle" : "bar");

// ================================================================= 7.1
const unitShaded = generator(3, (r, k, mode) => {
  const kind: ShapeKind = (["bar", "circle", "grid"] as const)[k];
  const d = kind === "grid" ? pick(r, [4, 6, 8, 9, 10, 12]) : ri(r, 2, 12);
  return {
    prompt: `The ${shapeWord(kind)} is cut into equal parts. What fraction of the ${shapeWord(kind)} is shaded?`,
    image: wholePic(kind, d, new Set([ri(r, 0, d - 1)])),
    hint: "Count all the equal parts: that is the denominator (bottom number). How many are shaded?",
    solution: `There are $${d}$ equal parts and $1$ part is shaded, so $${F(1, d)}$ is shaded. The denominator $${d}$ tells how many equal parts make the whole; the numerator $1$ tells how many parts are shaded. (It is not $${F(1, d - 1)}$: we count all the parts, not only the white ones.)`,
    ...fracAns(r, mode, 1, d, [[1, d - 1], [d, 1], [d - 1, d], [1, d + 1]]),
  };
});

const whichShowsUnit = generator(2, (r, k) => {
  const kind: ShapeKind = k ? "circle" : "bar", d = ri(r, 3, 8), [who] = names(r, 1);
  const one = new Set([0]), right = imgChoice(wholePic(kind, d, new Set([ri(r, 0, d - 1)])), "a shape");
  const w = unequalWidths(r, d), big = w.indexOf(r() < 0.5 ? Math.max(...w) : Math.min(...w));
  const uneq = imgChoice(wholePic(kind, d, new Set([big]), w), "a shape");
  const d2 = d + (r() < 0.5 ? 1 : -1), other = imgChoice(wholePic(kind, d2, one), "a shape");
  const two = imgChoice(wholePic(kind, d, new Set([0, 1 + ri(r, 0, d - 2)])), "a shape");
  return {
    html: true,
    prompt: `${who} shaded ${hF(1, d)} of a ${shapeWord(kind)}. Which picture could be ${who}'s?`,
    hint: `${hF(1, d)} means the whole is cut into ${d} <b>equal</b> parts and 1 of them is shaded.`,
    solution: `For ${hF(1, d)} the whole must be cut into <b>${d} equal parts</b> with 1 part shaded. One picture has ${d} parts that are not the same size, so its parts are not ${PLURAL[d]}. One picture has ${d2} parts, so it shows ${hF(1, d2)}. One picture has 2 parts shaded, so it shows ${hF(2, d)}.`,
    ...choices(r, right, shuffle(r, [uneq, other, two])),
  };
});

const isItRight = generator(2, (r, k) => {
  const kind: ShapeKind = k ? "circle" : "bar", d = ri(r, 2, 8), [who] = names(r, 1), c = r();
  const unequal = c < 0.4, wrongCount = !unequal && c < 0.7, claim = wrongCount ? (d === 2 ? 3 : d + pick(r, [-1, 1])) : d;
  const w = unequal ? unequalWidths(r, d) : undefined;
  const yes = `Yes, $${F(1, claim)}$ is shaded.`, noEq = "No, because the parts are not equal.", noCount = `No, because the shape is not cut into $${claim}$ parts.`;
  const answer = unequal ? noEq : wrongCount ? noCount : yes;
  return {
    prompt: `${who} says that $${F(1, claim)}$ of the ${shapeWord(kind)} is shaded. Is ${who} right?`,
    image: wholePic(kind, d, new Set([ri(r, 0, d - 1)]), w),
    hint: "Check two things: are all the parts the same size, and how many parts are there?",
    solution: unequal
      ? `The ${shapeWord(kind)} has $${d}$ parts, but they are not the same size. A fraction like $${F(1, d)}$ needs $${d}$ EQUAL parts, so ${who} is not right.`
      : wrongCount ? `The parts are equal, but there are $${d}$ of them, not $${claim}$. The shaded part is $${F(1, d)}$, so ${who} is not right.`
        : `The ${shapeWord(kind)} is cut into $${d}$ equal parts and $1$ is shaded, so $${F(1, d)}$ is shaded. ${who} is right.`,
    ...choices(r, answer, [yes, noEq, noCount].filter((x) => x !== answer)),
  };
});

const THINGS: [string, string][] = [["pizza", "slices"], ["cake", "pieces"], ["ribbon", "pieces"], ["chocolate bar", "pieces"], ["pie", "slices"], ["garden", "beds"], ["sandwich", "pieces"], ["pan of cornbread", "squares"], ["paper strip", "pieces"], ["watermelon", "slices"]];
const wordUnit = generator(3, (r, k, mode) => {
  const [thing, parts] = pick(r, THINGS), [who] = names(r, 1);
  if (k === 0) {
    const d = ri(r, 2, 12);
    return {
      prompt: `A ${thing} is cut into $${d}$ equal ${parts}. ${who} takes $1$ of the ${parts}. What fraction of the ${thing} does ${who} take?`,
      solution: `The whole ${thing} is $${d}$ equal ${parts}, so the denominator is $${d}$. ${who} takes $1$ part, so the numerator is $1$: ${who} takes $${F(1, d)}$ of the ${thing}.`,
      ...fracAns(r, mode, 1, d, [[d, 1], [1, d - 1], [d - 1, d], [1, d + 1]]),
    };
  }
  if (k === 1) {
    const d = ri(r, 2, 12);
    return {
      prompt: `A ${thing} is cut into equal ${parts}. Each piece is $${F(1, d)}$ of the ${thing}. How many ${parts} are there?`,
      hint: "The denominator tells how many equal parts make one whole.",
      solution: `$${F(1, d)}$ means one of $${d}$ equal parts. So there are $${d}$ ${parts}.`,
      ...numAns(r, mode, d, [d - 1, d + 1, 1, 2 * d], { unit: parts }),
    };
  }
  const left = ri(r, 2, 11);
  return {
    prompt: `Put on your thinking cap! ${who} cut a ${thing} into equal ${parts} and ate $1$ of them. There are $${left}$ ${parts} left. What fraction of the ${thing} did ${who} eat?`,
    hint: "How many pieces were there before anything was eaten?",
    solution: `Before eating there were $${left} + 1 = ${left + 1}$ equal ${parts}. ${who} ate $1$ of them, so ${who} ate $${F(1, left + 1)}$. (Not $${F(1, left)}$: the ${parts} that are left are not the whole ${thing}.)`,
    ...fracAns(r, mode, 1, left + 1, [[1, left], [left, left + 1], [1, left + 2]]),
  };
});

const numDen = generator(4, (r, k, mode) => {
  const b = ri(r, 2, 12), a = ri(r, 1, b - 1);
  if (k <= 1) {
    const what = k ? "numerator" : "denominator", x = k ? a : b;
    return {
      prompt: `What is the ${what} of $${F(a, b)}$?`,
      hint: "The numerator is the top number; the denominator is the bottom number.",
      solution: `In $${F(a, b)}$ the numerator (top) is $${a}$ and the denominator (bottom) is $${b}$. So the ${what} is $${x}$.`,
      ...numAns(r, mode, x, [k ? b : a, a + b, b - a]),
    };
  }
  if (k === 2) return {
    prompt: `A whole is cut into $${b}$ equal parts. Write the fraction for $1$ of the parts.`,
    solution: `One of $${b}$ equal parts is the unit fraction $${F(1, b)}$: numerator $1$ (one part), denominator $${b}$ (parts in the whole).`,
    ...fracAns(r, mode, 1, b, [[b, 1], [1, b - 1], [b - 1, b]]),
  };
  const ans = `The whole is cut into $${b}$ equal parts.`;
  return {
    prompt: `${pick(r, NAMES)} shaded $${F(a, b)}$ of a shape. What does the denominator $${b}$ tell you?`,
    solution: `The denominator (bottom number) tells how many equal parts make the whole: $${b}$. The numerator $${a}$ tells how many parts are shaded.`,
    ...choices(r, ans, [`$${b}$ parts are shaded.`, `There are $${b}$ wholes.`, `$${b - a}$ parts are not shaded.`]),
  };
});

// ================================================================= 7.2
const DENS = [2, 3, 4, 6, 8];
const shadedFraction = generator(3, (r, k, mode) => {
  const kind: ShapeKind = (["bar", "circle", "grid"] as const)[k];
  const d = kind === "grid" ? pick(r, [4, 6, 8]) : pick(r, DENS), n = ri(r, 1, d - 1), not = r() < 0.4, m = not ? d - n : n;
  return {
    prompt: `What fraction of the ${shapeWord(kind)} is ${not ? "NOT shaded" : "shaded"}?`,
    image: wholePic(kind, d, sub(r, d, n)),
    hint: "Count all the equal parts first. Then count the parts you need.",
    solution: `The ${shapeWord(kind)} has $${d}$ equal parts. $${n}$ ${n === 1 ? "is" : "are"} shaded${not ? ` and $${d} - ${n} = ${m}$ ${m === 1 ? "is" : "are"} not shaded` : ""}. So $${F(m, d)}$ is ${not ? "not shaded" : "shaded"}. Watch out: $${F(m, d - m)}$ would compare the two kinds of parts with each other, but the denominator must be ALL the parts.`,
    ...fracAns(r, mode, m, d, [[m, d - m], [d - m, d], [d, m], [m, d + 1]]),
  };
});

const partsWhole = generator(3, (r, k, mode) => {
  const d = ri(r, 2, 12), n = ri(r, 1, d - 1), [thing] = pick(r, THINGS);
  if (k === 0) {
    const verb = pick(r, ["painted", "eaten", "wet", "covered with icing", "coloured"]);
    return {
      prompt: `$${F(n, d)}$ of a ${thing} is ${verb}. What fraction of the ${thing} is NOT ${verb}?`,
      hint: `The whole ${thing} is $${F(d, d)}$.`,
      solution: `The whole is $${d}$ ${PLURAL[d]}, that is $${F(d, d)}$. $${d} - ${n} = ${d - n}$, so $${F(d - n, d)}$ is not ${verb}. Check: $${F(n, d)}$ and $${F(d - n, d)}$ make $${F(d, d)} = 1$ whole.`,
      ...fracAns(r, mode, d - n, d, [[n, d], [d - n, n], [d, d - n], [d - n, d + 1]]),
    };
  }
  if (k === 1) return {
    prompt: `Fill in the missing number: $${F(n, d)}$ and $${F("?", d)}$ make $1$ whole.`,
    solution: `$1$ whole is $${F(d, d)}$. $${d} - ${n} = ${d - n}$, so $${F(n, d)}$ and $${F(d - n, d)}$ make $1$ whole.`,
    ...numAns(r, mode, d - n, [d, n, d + n, d - n + 1]),
  };
  const w = ri(r, 1, 3);
  return {
    prompt: `How many ${PLURAL[d]} make $${w}$ whole${w > 1 ? "s" : ""}?`,
    hint: `$${F(d, d)} = 1$ whole.`,
    solution: `$${d}$ ${PLURAL[d]} make $1$ whole${w > 1 ? `, so $${w} \\times ${d} = ${w * d}$ ${PLURAL[d]} make $${w}$ wholes` : ""}.`,
    ...numAns(r, mode, w * d, [d, w * d + 1, w + d, w * d - 1]),
  };
});

const numberLineRead = generator(2, (r, k, mode) => {
  const w = k + 1, d = pick(r, DENS);
  let x = 0; do x = ri(r, 1, w * d - 1); while (x % d === 0);
  return {
    prompt: `What fraction does the red dot show on the number line?`,
    image: numberLine({ d, wholes: w, dot: x }),
    hint: "Count the equal spaces (jumps) between $0$ and $1$. That is the denominator.",
    solution: `From $0$ to $1$ there are $${d}$ equal spaces, so each space is $${F(1, d)}$. The dot is ${pl(x, "space")} after $0$, so it shows $${F(x, d)}$. (Count the spaces, not the tick marks: there are $${d + 1}$ tick marks from $0$ to $1$ but only $${d}$ spaces.)`,
    ...fracAns(r, mode, x, d, [[x, d + 1], [x + 1, d], [x - 1, d], [d, x]]),
  };
});

const numberLineLetter = generator(2, (r, k, mode) => {
  const w = k + 1, d = pick(r, w === 1 ? [4, 6, 8] : [3, 4, 6, 8]), cand = range(w * d + 1).filter((x) => x % d !== 0);
  const x = pick(r, cand), others = shuffle(r, cand.filter((y) => y !== x && Math.abs(y - x) === 1)).concat(shuffle(r, cand.filter((y) => Math.abs(y - x) > 1)));
  const pts = [x, ...others.slice(0, Math.min(3, cand.length - 1))].sort((a, b) => a - b);
  const L = "ABCD", letters = pts.map((p, i) => [p, L[i]] as [number, string]), ans = L[pts.indexOf(x)];
  const base = {
    prompt: `Which letter shows $${F(x, d)}$ on the number line?`,
    image: numberLine({ d, wholes: w, letters }),
    hint: `Each whole is cut into $${d}$ equal spaces. Count ${pl(x, "space")} from $0$.`,
    solution: `Each space is $${F(1, d)}$. Counting ${pl(x, "space")} from $0$ lands on point ${ans}, so ${ans} shows $${F(x, d)}$.`,
  };
  if (mode === "typed") return { ...base, accept: [ans], placeholder: "a letter" };
  const ch = letters.map((l) => l[1]);
  return { ...base, choices: ch, answerIndex: ch.indexOf(ans) };
});

const wholeAsFraction = generator(4, (r, k, mode) => {
  const w = ri(r, 1, 5), d = ri(r, 2, 8);
  if (k === 0) return {
    prompt: `Fill in the missing number: $${w} = ${F("?", d)}$`,
    hint: `$1$ whole is $${F(d, d)}$.`,
    solution: `$1 = ${F(d, d)}$, so ${pl(w, "whole")} ${w === 1 ? "is" : "are"} $${w} \\times ${d} = ${w * d}$ ${PLURAL[d]}: $${w} = ${F(w * d, d)}$.`,
    ...numAns(r, mode, w * d, [w, d, w + d, w * d + 1]),
  };
  if (k === 1) return {
    prompt: `Write $${F(w * d, d)}$ as a whole number.`,
    solution: `Every $${d}$ ${PLURAL[d]} make $1$ whole. $${w * d} \\div ${d} = ${w}$, so $${F(w * d, d)} = ${w}$.`,
    ...numAns(r, mode, w, [w * d, d, w + 1, w * d - d]),
  };
  if (k === 2) {
    const a = ri(r, 2, 12);
    return r() < 0.5 ? {
      prompt: `Fill in the missing number: $${a} = ${F(a, "?")}$`,
      solution: `A denominator of $1$ means each whole is just $1$ part. So $${a}$ wholes are $${F(a, 1)}$, and the missing number is $1$.`,
      ...numAns(r, mode, 1, [a, 0, 2, a + 1]),
    } : {
      prompt: `What whole number is $${F(a, 1)}$?`,
      solution: `$${F(a, 1)}$ means $${a}$ wholes, each cut into just $1$ part. So $${F(a, 1)} = ${a}$.`,
      ...numAns(r, mode, a, [1, a + 1, a - 1, 0]),
    };
  }
  const kind = r() < 0.5 ? "circle" : "bar", ww = Math.min(w, kind === "circle" ? 3 : 4) + (w === 1 ? 1 : 0);
  return {
    prompt: `Each ${kind} is one whole. Write the shaded amount as a fraction with denominator $${d}$.`,
    image: wholesPic(kind, ww, d),
    hint: `Count all the shaded ${PLURAL[d]}.`,
    solution: `Each whole is cut into $${d}$ ${PLURAL[d]}, and all of them are shaded. $${ww} \\times ${d} = ${ww * d}$ ${PLURAL[d]}, so the shaded amount is $${F(ww * d, d)}$, which is the same as $${ww}$ wholes.`,
    ...fracAns(r, mode, ww * d, d, [[ww, d], [d, ww], [d, d], [ww * d, d * ww + d]], { exact: true }),
  };
});

const thinkWhole = generator(2, (r, k, mode) => {
  const [a1, a2] = names(r, 2), d = pick(r, [4, 5, 6, 8, 10, 12]);
  if (k === 0) {
    const a = ri(r, 1, d - 2), b0 = ri(r, 1, d - 1 - a), b = 2 * (a + b0) === d ? (b0 > 1 ? b0 - 1 : b0 + 1 < d - a ? b0 + 1 : b0) : b0, [thing, parts] = pick(r, THINGS.filter(([t]) => ["pizza", "cake", "pie", "chocolate bar", "watermelon", "pan of cornbread"].includes(t)));
    return {
      prompt: `Put on your thinking cap! A ${thing} is cut into $${d}$ equal ${parts}. ${a1} eats $${F(a, d)}$ of it and ${a2} eats $${F(b, d)}$ of it. What fraction of the ${thing} is left?`,
      hint: `The whole ${thing} is $${F(d, d)}$.`,
      solution: `Together they eat $${a} + ${b} = ${a + b}$ ${PLURAL[d]}. The whole is $${d}$ ${PLURAL[d]}, so $${d} - ${a + b} = ${d - a - b}$ ${PLURAL[d]} are left: $${F(d - a - b, d)}$. (Careful: $${F(a + b, d)}$ is the part they ate.)`,
      ...fracAns(r, mode, d - a - b, d, [[a + b, d], [d - a - b, d - a], [d - a, d], [d - b, d]]),
    };
  }
  const n = ri(r, 1, d - 1), colour = pick(r, ["blue", "red", "green", "yellow"]);
  return {
    prompt: `Put on your thinking cap! ${a1} cut a ribbon into equal pieces. $${n}$ of the pieces are ${colour}, and they make $${F(n, d)}$ of the ribbon. How many pieces are NOT ${colour}?`,
    hint: "The denominator tells how many equal pieces there are altogether.",
    solution: `$${F(n, d)}$ means $${n}$ of $${d}$ equal pieces. So there are $${d}$ pieces in all, and $${d} - ${n} = ${d - n}$ are not ${colour}.`,
    ...numAns(r, mode, d - n, [d, n, d + n, d - n + 1], { unit: "pieces" }),
  };
});

// ================================================================= 7.3
const SHAPES: [Obj, string][] = [["circle", "circles"], ["square", "squares"], ["triangle", "triangles"], ["star", "stars"]];
const setFraction = generator(2, (r, k, mode) => {
  const n = ri(r, 4, 12), c = ri(r, 1, n - 1);
  let items: { shape: Obj; fill: string }[], ask: string, all: string;
  if (k === 0) {
    const [shape, pl] = pick(r, SHAPES), cols = shuffle(r, COLOURS), [cn, cf] = cols[0];
    const rest = range(n - c).map(() => pick(r, cols.slice(1, ri(r, 2, 3)))[1]);
    items = shuffle(r, [...range(c).map(() => ({ shape, fill: cf })), ...rest.map((f) => ({ shape, fill: f }))]);
    ask = cn; all = pl;
  } else {
    const sh = shuffle(r, SHAPES), [s0, p0] = sh[0], others = sh.slice(1, ri(r, 2, 3)).map((x) => x[0]);
    items = shuffle(r, [...range(c).map(() => ({ shape: s0, fill: pick(r, COLOURS)[1] })), ...range(n - c).map(() => ({ shape: pick(r, others), fill: pick(r, COLOURS)[1] }))]);
    ask = p0; all = "shapes";
  }
  const q = k === 0 ? `What fraction of the ${all} are ${ask}?` : `What fraction of the shapes are ${ask}?`;
  return {
    prompt: q, image: setPic(items),
    hint: "The denominator is the number of objects in the whole set.",
    solution: `There are $${n}$ ${all} in the set, and $${c}$ of them ${isAre(c)} ${ask}. So $${F(c, n)}$ of the ${all} are ${ask}. (Not $${F(c, n - c)}$: the denominator is the whole set, not only the others.)`,
    ...fracAns(r, mode, c, n, [[c, n - c], [n - c, n], [n, c], [c, n + 1]]),
  };
});

const groupsFraction = generator(2, (r, k, mode) => {
  const g = ri(r, 2, 6), per = ri(r, 2, 5), s = ri(r, 1, g - 1), [shape, pl] = pick(r, SHAPES);
  const image = groupsPic(g, per, s, shape);
  if (k === 0) return {
    prompt: `The ${pl} are in equal groups. What fraction of the ${pl} are red?`, image,
    hint: "Think of each group as one part of the whole set.",
    solution: `There are $${g}$ equal groups and $${s}$ of them ${isAre(s)} red, so $${F(s, g)}$ of the ${pl} are red. (Counting one by one, $${s * per}$ of $${g * per}$ are red, and $${F(s * per, g * per)} = ${F(s, g)}$.)`,
    ...fracAns(r, mode, s, g, [[s, g - s], [s, per], [g - s, g], [s * per, g]]),
  };
  return {
    prompt: `$${F(s, g)}$ of the $${g * per}$ ${pl} are red. How many ${pl} are red?`, image,
    hint: `The ${pl} are in $${g}$ equal groups.`,
    solution: `The ${pl} are in $${g}$ equal groups of $${per}$. $${F(s, g)}$ is $${s}$ of the groups: $${s} \\times ${per} = ${s * per}$ red ${pl}.`,
    ...numAns(r, mode, s * per, [s, per, (g - s) * per, s * per + 1]),
  };
});

const barModelSet = generator(2, (r, k, mode) => {
  const d = pick(r, [2, 3, 4, 5, 6, 8]), u = ri(r, 2, 9), n = k ? 1 : ri(r, 1, d - 1), T = d * u, ans = n * u;
  return {
    prompt: `Use the bar model to find $${F(n, d)}$ of $${T}$.`,
    image: barModel(d, n, String(T), "?"),
    hint: `The bar is cut into $${d}$ equal units. What is $1$ unit?`,
    solution: `$${d}$ units $= ${T}$\n$1$ unit $= ${T} \\div ${d} = ${u}$${n > 1 ? `\n$${n}$ units $= ${n} \\times ${u} = ${ans}$` : ""}\nSo $${F(n, d)}$ of $${T}$ is $${ans}$.`,
    ...numAns(r, mode, ans, [u, T - ans, ans + u, n * d, T]),
  };
});

// [set, does part (with the fraction), does ___ (question), ___s (answer), does ___ (rest), ___s (rest answer)]
const CTX: [string, (f: string) => string, string, string, string, string][] = [
  ["stickers", (f) => `gives ${f} of them to a friend`, "give away", "gives away", "keep", "keeps"],
  ["marbles", (f) => `puts ${f} of them in a bag`, "put in the bag", "puts in the bag", "have outside the bag", "has outside the bag"],
  ["beads", (f) => `uses ${f} of them for a bracelet`, "use", "uses", "have left", "has left"],
  ["apples", (f) => `bakes ${f} of them into pies`, "bake", "bakes", "have left", "has left"],
  ["stamps", (f) => `puts ${f} of them in an album`, "put in the album", "puts in the album", "have left over", "has left over"],
  ["seeds", (f) => `plants ${f} of them`, "plant", "plants", "have left", "has left"],
];
const wordSet = generator(2, (r, k, mode) => {
  const [set, part, ask, , rest] = pick(r, CTX), [who] = names(r, 1), d = pick(r, [2, 3, 4, 5, 6, 8]), u = ri(r, 2, 9), n = ri(r, 1, d - 1), T = d * u;
  const ans = k ? T - n * u : n * u;
  return {
    prompt: `${who} has $${T}$ ${set}. ${who} ${part(`$${F(n, d)}$`)}. How many ${set} does ${who} ${k ? rest : ask}?`,
    hint: `Draw a bar for the $${T}$ ${set} and cut it into $${d}$ equal units.`,
    solution: `$${d}$ units $= ${T}$, so $1$ unit $= ${T} \\div ${d} = ${u}$.\n$${F(n, d)}$ is $${n}$ units: $${n} \\times ${u} = ${n * u}$.${k ? `\nThe rest is ${pl(d - n, "unit")}: $${d - n} \\times ${u} = ${ans}$ (or $${T} - ${n * u} = ${ans}$).` : ""}\nThe answer is $${ans}$ ${set}.`,
    ...numAns(r, mode, ans, [k ? n * u : T - n * u, u, T - u, ans + u], { unit: set }),
  };
});

const thinkSet = generator(3, (r, k, mode) => {
  const [who] = names(r, 1), d = pick(r, [3, 4, 5, 6, 8]), u = ri(r, 2, 9);
  if (k === 0) {
    const L = (d - 1) * u, T = d * u;
    return {
      prompt: `Put on your thinking cap! ${who} gave away $${F(1, d)}$ of a box of crayons and had $${L}$ crayons left. How many crayons were in the box at first?`,
      hint: `If $1$ unit was given away, how many units are left?`,
      solution: `Draw a bar of $${d}$ equal units. $1$ unit was given away, so $${d - 1}$ units are left.\n$${d - 1}$ units $= ${L}$\n$1$ unit $= ${L} \\div ${d - 1} = ${u}$\n$${d}$ units $= ${d} \\times ${u} = ${T}$\nThere were $${T}$ crayons at first.`,
      ...numAns(r, mode, T, [L + 1, L + d, u, L], { unit: "crayons" }),
    };
  }
  if (k === 1) {
    const n = ri(r, 1, d - 1), G = (d - n) * u, T = d * u;
    return {
      prompt: `Put on your thinking cap! In a club, $${F(n, d)}$ of the children are girls. There are $${G}$ boys. How many children are in the club?`,
      hint: `What fraction of the children are boys?`,
      solution: `The boys are $${d} - ${n} = ${d - n}$ of the $${d}$ units.\n$${d - n}$ unit${d - n > 1 ? "s" : ""} $= ${G}$\n$1$ unit $= ${G} \\div ${d - n} = ${u}$\n$${d}$ units $= ${d} \\times ${u} = ${T}$\nThere are $${T}$ children in the club.`,
      ...numAns(r, mode, T, [G + n * G, G + n, n * u, G * d], { unit: "children" }),
    };
  }
  const n = ri(r, 1, d - 1), R = n * u, ans = (d - n) * u;
  return {
    prompt: `Put on your thinking cap! $${F(n, d)}$ of the marbles in a jar are red. There are $${R}$ red marbles. How many marbles are NOT red?`,
    hint: "Find the value of 1 unit first.",
    solution: `${n > 1 ? `$${n}$ units $= ${R}$, so $1$ unit $= ${R} \\div ${n} = ${u}$.` : `$1$ unit $= ${R}$.`}\nThe marbles that are not red are $${d - n}$ unit${d - n > 1 ? "s" : ""}: $${d - n} \\times ${u} = ${ans}$.`,
    ...numAns(r, mode, ans, [d * u, R, u, ans + u], { unit: "marbles" }),
  };
});

// ================================================================= 7.4
const PAIRS: [number, number][] = [[2, 4], [2, 6], [2, 8], [3, 6], [4, 8]];
const equivModel = generator(4, (r, k, mode) => {
  const [d1, d2] = pick(r, PAIRS), m = d2 / d1, a = ri(r, 1, d1 - 1), b = a * m;
  // k: 0 a/d1 = ?/d2, 1 b/d2 = ?/d1, 2 a/d1 = b/?, 3 b/d2 = a/?
  const small = k === 0 || k === 2, missNum = k < 2;
  const [n1, e1, n2, e2] = small ? [a, d1, b, d2] : [b, d2, a, d1];
  const ans = missNum ? n2 : e2;
  const shown = missNum ? F("?", e2) : F(n2, "?");
  const lab: [string | number, string | number] = missNum ? ["?", e2] : [n2, "?"];
  const image = small ? twoBars(d1, a, d2, b, [a, d1], lab) : twoBars(d2, b, d1, a, [b, d2], lab);
  return {
    prompt: `The two bars are the same length. Fill in the missing number: $${F(n1, e1)} = ${shown}$`,
    image,
    hint: "The same amount of each bar is shaded. Count the parts of the second bar.",
    solution: `The shaded parts are the same length, so the fractions are equivalent. ${small ? `Each ${SING[d1]} is cut into $${m}$ ${PLURAL[d2]}` : `Every $${m}$ ${PLURAL[d2]} make $1$ ${SING[d1]}`}, so ${small ? "multiply" : "divide"} the numerator and the denominator by $${m}$: $$${F(n1, e1)} = ${small ? F(`${n1} \\times ${m}`, `${e1} \\times ${m}`) : F(`${n1} \\div ${m}`, `${e1} \\div ${m}`)} = ${F(n2, e2)}$$ The missing number is $${ans}$.`,
    ...numAns(r, mode, ans, missNum ? [n1 + (e2 - e1), e2 - n1 > 0 ? e2 - n1 : n2 + 2, n2 + 1, n2 - 1] : [n2 + (e1 - n1), e2 + 1, e2 - 1, e1]),
  };
});

const LINE_PAIRS = DENS.flatMap((d1) => DENS.flatMap((d2) => d1 === d2 ? [] : range(d1).filter((a) => a > 0 && (a * d2) % d1 === 0).map((a) => [d1, d2, a] as [number, number, number])));
const equivLine = generator(2, (r, k, mode) => {
  const [d1, d2, a] = pick(r, LINE_PAIRS), b = (a * d2) / d1;
  return {
    prompt: `Look at the two number lines. Which fraction on the bottom line is at the same point as $${F(a, d1)}$? Write it with denominator $${d2}$.`,
    image: twoLines(d1, d2, a),
    hint: "Follow the dashed line down from the red dot.",
    solution: `$${F(a, d1)}$ and $${F(b, d2)}$ are the same distance from $0$, so they are equivalent fractions: $${F(a, d1)} = ${F(b, d2)}$.`,
    ...fracAns(r, mode, b, d2, [[a, d2], [b + 1, d2], [b - 1, d2], [b, d1]], { exact: true, mcOriginal: k === 1 }),
  };
});

const missingNumber = generator(4, (r, k, mode) => {
  const d1 = ri(r, 2, 6), m = ri(r, 2, Math.max(2, Math.floor(12 / d1))), a = ri(r, 1, d1 - 1), d2 = d1 * m, b = a * m;
  const forms: [string, number, string][] = [
    [`${F(a, d1)} = ${F("?", d2)}`, b, `$${d1} \\times ${m} = ${d2}$, so multiply the numerator by $${m}$ too: $${a} \\times ${m} = ${b}$.`],
    [`${F(a, d1)} = ${F(b, "?")}`, d2, `$${a} \\times ${m} = ${b}$, so multiply the denominator by $${m}$ too: $${d1} \\times ${m} = ${d2}$.`],
    [`${F(b, d2)} = ${F("?", d1)}`, a, `$${d2} \\div ${m} = ${d1}$, so divide the numerator by $${m}$ too: $${b} \\div ${m} = ${a}$.`],
    [`${F(b, d2)} = ${F(a, "?")}`, d1, `$${b} \\div ${m} = ${a}$, so divide the denominator by $${m}$ too: $${d2} \\div ${m} = ${d1}$.`],
  ];
  const [eq, ans, how] = forms[k];
  const addWrong = k === 0 ? a + d2 - d1 : k === 1 ? d1 + b - a : k === 2 ? b - (d2 - d1) : d2 - (b - a);
  return {
    prompt: `Fill in the missing number to make equivalent fractions: $${eq}$`,
    hint: "What number do you multiply (or divide) by to get from one denominator or numerator to the other? Do the same to the other number.",
    solution: `${how} So $${eq.replace("?", String(ans))}$. (Adding the same number to the top and the bottom does not give an equivalent fraction.)`,
    ...numAns(r, mode, ans, [addWrong, ans + 1, ans - 1, ans * 2]),
  };
});

const whichEquivalent = generator(2, (r, k, mode) => {
  const b = ri(r, 2, 6), a = ri(r, 1, b - 1), ms = shuffle(r, [2, 3, 4]), m = ms[0];
  if (k === 0 && mode !== "typed") return {
    prompt: `Which fraction is equivalent to $${F(a, b)}$?`,
    hint: "Multiply the numerator and the denominator by the same number.",
    solution: `$${F(a, b)} = ${F(`${a} \\times ${m}`, `${b} \\times ${m}`)} = ${F(a * m, b * m)}$. Adding the same number to the top and bottom (like $${F(a + m, b + m)}$) does not keep the fraction the same, and multiplying only one of them changes it too.`,
    ...fracAns(r, "mc", a * m, b * m, [[a + m, b + m], [a * m, b], [a, b * m], [b * m, a * m]]),
  };
  if (k === 0) return {
    prompt: `Write a fraction that is equivalent to $${F(a, b)}$ but has a different denominator.`,
    hint: "Multiply the numerator and the denominator by the same number.",
    solution: `Multiply the top and bottom by the same number, for example $${m}$: $${F(a, b)} = ${F(a * m, b * m)}$. Other answers like $${F(a * ms[1], b * ms[1])}$ are right too.`,
    check: (s) => { const p = parseFrac(s); return !!p && p[1] !== b && p[0] * b === a * p[1]; },
    answerLabel: `${a * m}/${b * m}`, placeholder: "a fraction, like 2/5",
  };
  const wrong = F(a + m, b + m), eqs = ms.map((x) => `$${F(a * x, b * x)}$`);
  return {
    prompt: `Which fraction is NOT equivalent to $${F(a, b)}$?`,
    hint: "For each choice, check whether the top and the bottom were multiplied by the same number.",
    solution: `$${F(a + m, b + m)}$ was made by adding $${m}$ to the top and the bottom, and that changes the size: it is not equal to $${F(a, b)}$. The others are $${F(a, b)}$ with the top and bottom multiplied by $${ms[0]}$, $${ms[1]}$ and $${ms[2]}$.`,
    ...choices(r, `$${wrong}$`, eqs),
  };
});

const thinkEquivalent = generator(2, (r, k) => {
  const [p1, p2] = names(r, 2), [d1, d2] = pick(r, PAIRS), m = d2 / d1, a = ri(r, 1, d1 - 1);
  const food = pick(r, ["pizza", "pie", "cake", "sandwich", "chocolate bar"]);
  const b = k === 0 ? a * m : a * m + (a * m + 1 < d2 && r() < 0.5 ? 1 : -1);
  const same = "They ate the same amount.", more = a * m > b ? p1 : p2;
  const ans = k === 0 ? same : more;
  return {
    prompt: `Put on your thinking cap! ${p1} ate $${F(a, d1)}$ of a ${food}. ${p2} ate $${F(b, d2)}$ of another ${food} of the same size. Who ate more?`,
    hint: `Change $${F(a, d1)}$ into ${PLURAL[d2]}.`,
    solution: `$${F(a, d1)} = ${F(`${a} \\times ${m}`, `${d1} \\times ${m}`)} = ${F(a * m, d2)}$. ${k === 0 ? `So $${F(a, d1)} = ${F(b, d2)}$: they ate the same amount, even though the numbers look different.` : `$${F(a * m, d2)} ${a * m > b ? ">" : "<"} ${F(b, d2)}$, so ${more} ate more.`}`,
    ...choices(r, ans, [p1, p2, same].filter((x) => x !== ans)),
  };
});

// ================================================================= 7.5
const SYM = ["$<$", "$>$", "$=$"];
function symAns(r: Rng, mode: AnswerMode, cmp: number): Ans {
  const s = cmp < 0 ? "<" : cmp > 0 ? ">" : "=";
  if (mode === "typed") return { accept: [s, ...(cmp < 0 ? ["less than", "less"] : cmp > 0 ? ["greater than", "greater", "more"] : ["equal", "equal to"])], placeholder: "<, > or =" };
  return { choices: SYM, answerIndex: SYM.indexOf(`$${s}$`) };
}
const sameDen = generator(2, (r, k, mode) => {
  const d = ri(r, 3, 12), [a, b] = shuffle(r, range(d - 1).map((x) => x + 1)).slice(0, 2), s = a < b ? "<" : ">";
  return {
    prompt: `Compare. Choose $<$, $>$ or $=$:\n$$${F(a, d)} \\;\\bigcirc\\; ${F(b, d)}$$`,
    image: k ? twoBars(d, a, d, b, [a, d], [b, d]) : undefined,
    hint: "The denominators are the same, so the parts are the same size. Compare how many parts.",
    solution: `Both fractions have ${PLURAL[d]}, so the parts are the same size. ${nths(a, d)} ${a === 1 ? "is" : "are"} ${a < b ? "less" : "more"} than ${nths(b, d)}, so $${F(a, d)} ${s} ${F(b, d)}$.`,
    ...symAns(r, mode, a - b),
  };
});

const sameNum = generator(2, (r, k, mode) => {
  const a = ri(r, 1, 4), ds = shuffle(r, range(12).map((x) => x + 1).filter((x) => x > a && (!k || x <= 10))).slice(0, 2), [d1, d2] = ds;
  const s = d1 > d2 ? "<" : ">";
  return {
    prompt: `Compare. Choose $<$, $>$ or $=$:\n$$${F(a, d1)} \\;\\bigcirc\\; ${F(a, d2)}$$`,
    image: k ? twoBars(d1, a, d2, a, [a, d1], [a, d2]) : undefined,
    hint: "The numerators are the same. Which whole is cut into bigger parts?",
    solution: `Both fractions have $${a}$ part${a > 1 ? "s" : ""}. A whole cut into $${Math.min(d1, d2)}$ parts has bigger parts than a whole cut into $${Math.max(d1, d2)}$ parts. So $${F(a, Math.min(d1, d2))}$ is greater, and $${F(a, d1)} ${s} ${F(a, d2)}$. (A bigger denominator does NOT mean a bigger fraction!)`,
    ...symAns(r, mode, d2 - d1),
  };
});

const modelCompare = generator(2, (r, k) => {
  let d1 = 0, a = 0, d2 = 0, b = 0;
  const wantEq = r() < 0.3;
  for (;;) {
    d1 = pick(r, [2, 3, 4, 6, 8]); d2 = pick(r, [2, 3, 4, 6, 8]); a = ri(r, 1, d1 - 1); b = ri(r, 1, d2 - 1);
    if (d1 === d2) continue;
    const diff = Math.abs(a * d2 - b * d1) / (d1 * d2);
    if (wantEq ? diff === 0 : diff >= 1 / 8) break;
  }
  const cmp = Math.sign(a * d2 - b * d1);
  if (k === 0) {
    const ans = cmp === 0 ? "They are equal." : cmp > 0 ? `$${F(a, d1)}$` : `$${F(b, d2)}$`;
    return {
      prompt: `The bars are the same length. Which is greater, $${F(a, d1)}$ or $${F(b, d2)}$?`,
      image: twoBars(d1, a, d2, b, [a, d1], [b, d2]),
      hint: "Compare how long the shaded parts are.",
      solution: cmp === 0 ? `The shaded parts are exactly the same length, so $${F(a, d1)} = ${F(b, d2)}$.` : `The shaded part of the ${cmp > 0 ? "top" : "bottom"} bar is longer, so ${ans} is greater.`,
      ...choices(r, ans, [`$${F(a, d1)}$`, `$${F(b, d2)}$`, "They are equal."].filter((x) => x !== ans)),
    };
  }
  const ans = cmp === 0 ? "They have the same amount shaded." : cmp > 0 ? "Circle A" : "Circle B";
  return {
    prompt: `Circle A and circle B are the same size. Circle A has $${F(a, d1)}$ shaded and circle B has $${F(b, d2)}$ shaded. Which circle has more shaded?`,
    image: twoCircles(d1, a, d2, b),
    hint: "Look at how much of each circle is coloured, not at how many pieces are coloured.",
    solution: cmp === 0 ? `Both circles have the same amount shaded: $${F(a, d1)} = ${F(b, d2)}$.` : `More of circle ${cmp > 0 ? "A" : "B"} is coloured, so $${cmp > 0 ? `${F(a, d1)} > ${F(b, d2)}` : `${F(b, d2)} > ${F(a, d1)}`}$.${(cmp > 0 ? a < b : b < a) ? " It has fewer shaded pieces, but each piece is bigger." : ""}`,
    ...choices(r, ans, ["Circle A", "Circle B", "They have the same amount shaded."].filter((x) => x !== ans)),
  };
});

const order3 = generator(2, (r, k, mode) => {
  let fr: [number, number][];
  if (k === 0) { const d = ri(r, 5, 12); fr = shuffle(r, range(d - 1).map((x) => x + 1)).slice(0, 3).map((n) => [n, d]); }
  else { const n = ri(r, 1, 3); fr = shuffle(r, range(12).map((x) => x + 1).filter((x) => x > n)).slice(0, 3).map((d) => [n, d]); }
  const v = (f: [number, number]) => f[0] / f[1], asc = [...fr].sort((x, y) => v(x) - v(y)), up = r() < 0.5;
  const list = shuffle(r, fr).map(([n, d]) => `$${F(n, d)}$`).join(", ");
  const why = k === 0 ? `The denominators are all $${fr[0][1]}$, so the parts are the same size: the more parts, the greater the fraction.` : `The numerators are all $${fr[0][0]}$: the bigger the denominator, the smaller each part, so the SMALLER the fraction.`;
  if (mode === "typed") {
    const big = r() < 0.5, f = big ? asc[2] : asc[0];
    return {
      prompt: `Which fraction is the ${big ? "greatest" : "least"}: ${list}?`,
      solution: `${why} So $${F(f[0], f[1])}$ is the ${big ? "greatest" : "least"}.`,
      ...fracAns(r, mode, f[0], f[1], [], { exact: true }),
    };
  }
  const seq = up ? asc : [...asc].reverse(), show = (s: [number, number][]) => s.map(([n, d]) => `$${F(n, d)}$`).join(", ");
  const perms = [[0, 1, 2], [2, 1, 0], [1, 0, 2], [0, 2, 1], [2, 0, 1]].map((p) => show(p.map((i) => seq[i])));
  return {
    prompt: `Order the fractions from ${up ? "least to greatest" : "greatest to least"}: ${list}`,
    hint: k === 0 ? "Same denominators: compare the numerators." : "Same numerators: a bigger denominator means smaller parts.",
    solution: `${why} From ${up ? "least to greatest" : "greatest to least"}: ${perms[0]}.`,
    ...choices(r, perms[0], perms.slice(1, 4)),
  };
});

const wordCompare = generator(3, (r, k, mode) => {
  const ctx = pick(r, [["drank", "of a bottle of juice", "bottle"], ["ate", "of a pizza", "pizza"], ["painted", "of a fence", "fence"], ["read", "of a book", "book"], ["walked", "of a trail", "trail"]]);
  if (k < 2) {
    const [p1, p2] = names(r, 2);
    let f1: [number, number], f2: [number, number];
    if (k === 0) { const d = ri(r, 3, 12), [a, b] = shuffle(r, range(d - 1).map((x) => x + 1)); f1 = [a, d]; f2 = [b, d]; }
    else { const a = ri(r, 1, 3), [d1, d2] = shuffle(r, range(12).map((x) => x + 1).filter((x) => x > a)); f1 = [a, d1]; f2 = [a, d2]; }
    const win = f1[0] * f2[1] > f2[0] * f1[1] ? p1 : p2, lose = win === p1 ? p2 : p1;
    return {
      prompt: `${p1} ${ctx[0]} $${F(...f1)}$ ${ctx[1]}. ${p2} ${ctx[0]} $${F(...f2)}$ ${ctx[1].replace(/^of an? /, "of another ")} of the same size. Who ${ctx[0]} more?`,
      solution: k === 0 ? `The denominators are the same, so compare the numerators: $${F(...f1)}$ and $${F(...f2)}$. ${win} ${ctx[0]} more.` : `The numerators are the same. The ${ctx[2]} cut into fewer parts has bigger parts, so $${F(...(f1[1] < f2[1] ? f1 : f2))}$ is greater. ${win} ${ctx[0]} more.`,
      ...wordAns(r, mode, win, [lose, "They are the same."], [], true),
    };
  }
  const ps = names(r, 3), a = ri(r, 1, 3), ds = shuffle(r, range(12).map((x) => x + 1).filter((x) => x > a)).slice(0, 3);
  const most = r() < 0.5, i = ds.indexOf(most ? Math.min(...ds) : Math.max(...ds));
  return {
    prompt: `Put on your thinking cap! Three friends walk along the same trail. ${ps[0]} walks $${F(a, ds[0])}$ of it, ${ps[1]} walks $${F(a, ds[1])}$ of it and ${ps[2]} walks $${F(a, ds[2])}$ of it. Who walks the ${most ? "farthest" : "shortest distance"}?`,
    hint: "The numerators are the same. Which denominator gives the biggest parts?",
    solution: `All the numerators are $${a}$. The smaller the denominator, the bigger each part. ${most ? `The smallest denominator is $${ds[i]}$` : `The biggest denominator is $${ds[i]}$`}, so ${ps[i]} walks the ${most ? "farthest" : "shortest distance"} ($${F(a, ds[i])}$).`,
    ...wordAns(r, mode, ps[i], ps.filter((_, j) => j !== i), [], mode !== "typed"),
  };
});

export const CH07: Chapter = {
  n: 7, title: "Fractions", question: "How can you find equivalent fractions?",
  lessons: [
    { id: "7.1", title: "Understanding Unit Fractions", objective: "Name equal parts of a whole with unit fractions and know what the numerator and denominator mean.", sources: [unitShaded, whichShowsUnit, isItRight, wordUnit, numDen] },
    { id: "7.2", title: "Fractions as Part of a Whole", objective: "Name the shaded and unshaded parts of a whole, place fractions on a number line and write whole numbers as fractions.", sources: [shadedFraction, partsWhole, numberLineRead, numberLineLetter, wholeAsFraction, thinkWhole] },
    { id: "7.3", title: "Fractions as Part of a Set", objective: "Name a fraction of a set of objects and find a fraction of a set with bar models.", sources: [setFraction, groupsFraction, barModelSet, wordSet, thinkSet] },
    { id: "7.4", title: "Understanding Equivalent Fractions", objective: "Find equivalent fractions with models and number lines, and find missing numerators and denominators.", sources: [equivModel, equivLine, missingNumber, whichEquivalent, thinkEquivalent] },
    { id: "7.5", title: "Comparing Fractions", objective: "Compare and order fractions with the same denominator or the same numerator, using models.", sources: [sameDen, sameNum, modelCompare, order3, wordCompare] },
  ],
};
