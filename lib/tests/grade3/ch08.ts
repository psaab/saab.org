// Grade 3, Chapter 8 — Measurement: mass (kg, g) and liquid volume (L, mL).
// Original problems written to each lesson's objective; numbers, contexts
// and pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import type { Chapter } from "./types";
import { dialPicture, balancePicture, beakerPicture, barModelPicture, type Thing } from "./pictures-ch08";

// ---------------------------------------------------------------- helpers
/** A whole number in LaTeX with a thousands comma: 2350 -> 2{,}350. */
const N = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
/** The same in plain text: 2,350. */
const Nt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** "2 kg 350 g" (LaTeX, no $) from 2350. */
const two = (v: number, big: string, small: string) => {
  const a = Math.floor(v / 1000), b = v % 1000, out: string[] = [];
  if (a) out.push(`${N(a)}\\ \\text{${big}}`);
  if (b || !a) out.push(`${N(b)}\\ \\text{${small}}`);
  return out.join("\\ ");
};
const kgg = (v: number) => `$${two(v, "kg", "g")}$`;
const lml = (v: number) => `$${two(v, "L", "mL")}$`;
const g$ = (v: number) => `$${N(v)}\\ \\text{g}$`;
const ml$ = (v: number) => `$${N(v)}\\ \\text{mL}$`;
const kg$ = (v: number) => `$${N(v)}\\ \\text{kg}$`;
const L$ = (v: number) => `$${N(v)}\\ \\text{L}$`;
const plain = (v: number) => `$${N(v)}$`;

type Base = { prompt: string; solution: string; hint?: string; image?: string };
interface AskOpts { unit?: string; fields?: [string, string]; orig?: "typed" | "mc"; step?: number }
/** A numeric question: typed (one box, or two boxes "kg" and "g") or multiple choice from misconception distractors. */
function ask(r: Rng, mode: AnswerMode, base: Base, ans: number, wrong: (number | string)[], fmt: (v: number) => string, o: AskOpts = {}): Problem {
  const typed = mode === "typed" || (mode === "original" && (o.orig ?? "typed") === "typed");
  if (typed) {
    if (o.fields) return { ...base, fields: [{ label: o.fields[0], answer: Math.floor(ans / 1000) }, { label: o.fields[1], answer: ans % 1000 }], answerLabel: fmt(ans) };
    return { ...base, answer: ans, unit: o.unit, answerLabel: fmt(ans) };
  }
  const right = fmt(ans), seen = new Set([right]), ds: string[] = [];
  const step = o.step ?? (ans >= 1000 ? 100 : ans >= 100 ? 10 : 1);
  for (const w of [...wrong, ans + step, ans - step, ans + 2 * step, ans + 3 * step]) {
    if (ds.length >= 3) break;
    if (typeof w === "number" && !(w > 0)) continue;
    const s = typeof w === "string" ? w : fmt(w);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
  }
  return { ...base, ...mc(r, right, ds) };
}
/** Multiple choice among fixed strings (comparisons, units): the same in every mode. */
function choose(r: Rng, base: Base, right: string, wrong: string[]): Problem {
  return { ...base, ...mc(r, right, wrong) };
}

const NAMES = ["Maya", "Leo", "Ava", "Noah", "Zoe", "Omar", "Lily", "Ben", "Ivy", "Sam", "Ana", "Kai", "Ella", "Raj", "Mia", "Theo", "Rosa", "Finn"];
const name = (r: Rng) => pick(r, NAMES);
const names2 = (r: Rng) => { const [a, b] = shuffle(r, NAMES); return [a, b]; };

// ================================================================ 8.1 Mass
const SCALE_ITEMS = ["bag of apples", "pumpkin", "box of crayons", "bunch of grapes", "loaf of bread", "bag of potatoes", "melon", "pile of books", "bag of flour", "cabbage", "jar of honey", "bag of oranges"];
const DIALS = [
  { max: 1000, major: 100, minor: 50, unit: "g" as const },
  { max: 1000, major: 100, minor: 20, unit: "g" as const },
  { max: 5000, major: 1000, minor: 100, unit: "kg" as const },
  { max: 4000, major: 1000, minor: 200, unit: "kg" as const },
  { max: 500, major: 100, minor: 10, unit: "g" as const },
];
const readDial = generator(DIALS.length, (r, k, mode) => {
  const d = DIALS[k], per = d.major / d.minor;
  let v: number;
  do v = d.minor * ri(r, 1, d.max / d.minor - 1); while (v % d.major === 0);
  const last = v - (v % d.major), c = (v - last) / d.minor;
  const item = pick(r, SCALE_ITEMS), kg = d.unit === "kg";
  const lab = (x: number) => (kg ? kg$(x / 1000) : g$(x));
  const misStep = d.minor === 200 ? 100 : d.minor === 100 ? 10 : d.minor === 10 ? 1 : 10;
  const solution = `The labels go up by ${lab(d.major)}. There are ${per} small spaces between two labels, so each small mark is ${g$(d.minor)}`
    + (kg ? ` ($${per} \\times ${d.minor} = 1{,}000$, and $1\\ \\text{kg} = 1{,}000\\ \\text{g}$).` : ".")
    + ` The pointer is ${c} mark${c > 1 ? "s" : ""} past ${lab(last)}: $${N(last)} + ${c} \\times ${d.minor} = ${N(v)}$, so the mass is ${kg ? `${g$(v)} = ${kgg(v)}` : g$(v)}.`
    + ` (Careful: each mark is ${g$(d.minor)}, not ${g$(misStep)}.)`;
  return ask(r, mode, {
    prompt: `What is the mass of the ${item} on the scale?${kg ? " Give it in kilograms and grams." : ""}`,
    image: dialPicture({ ...d, value: v }), hint: "First find what one small mark stands for: count the spaces between two numbers.", solution,
  }, v, [last + c * misStep, last + d.major - c * d.minor, v + d.minor, v - d.minor], kg ? kgg : g$, kg ? { fields: ["kg", "g"] } : { unit: "g", step: d.minor });
});

const BALL: Thing = { name: "melon", shape: "ball" };
const BAL_ITEMS: [string, Thing][] = [["melon", BALL], ["pumpkin", { name: "pumpkin", shape: "ball" }], ["parcel", { name: "parcel", shape: "box" }], ["bag of rice", { name: "rice", shape: "bag" }], ["box of toys", { name: "toys", shape: "box" }], ["bag of sugar", { name: "sugar", shape: "bag" }], ["coconut", { name: "coconut", shape: "ball" }], ["cabbage", { name: "cabbage", shape: "ball" }]];
const SMALL_BALLS = ["apples", "oranges", "pears", "lemons", "onions", "tomatoes", "potatoes", "peaches"];
const COLORS = ["#7cc96b", "#f2a33a", "#e8d44d", "#c98b5a", "#e06666", "#a3d977"];
const balance = generator(4, (r, k, mode) => {
  const col = pick(r, COLORS);
  if (k <= 1) {
    const ws = k === 0
      ? Array.from({ length: ri(r, 2, 4) }, () => pick(r, [500, 200, 100, 50]))
      : [...Array(ri(r, 1, 2)).fill(1000), ...Array.from({ length: ri(r, 1, 3) }, () => pick(r, [500, 200, 100, 50]))];
    ws.sort((a, b) => b - a);
    if (k === 0 && ws.reduce((s, w) => s + w, 0) >= 1000) ws.splice(1, ws.length - 2);
    const total = ws.reduce((s, w) => s + w, 0), [nm, th] = pick(r, BAL_ITEMS), big = ws.filter((w) => w === 1000).length;
    const parts = ws.map((w) => (w === 1000 ? "1{,}000" : String(w))).join(" + ");
    const solution = `The pans are level, so the ${nm} has the same mass as the weights.`
      + (big ? ` Change kilograms to grams: $1\\ \\text{kg} = 1{,}000\\ \\text{g}$.` : "")
      + ` $${parts} = ${N(total)}$, so the mass is ${g$(total)}${total >= 1000 ? ` = ${kgg(total)}` : ""}.`;
    return ask(r, mode, {
      prompt: `The ${nm} balances the weights. What is the mass of the ${nm}?${total >= 1000 ? " Give it in kilograms and grams." : ""}`,
      image: balancePicture({ left: { thing: th, color: col }, right: { weights: ws } }), solution, hint: "When a balance is level, both sides have the same mass. Add the weights.",
    }, total, big ? [total - big * 1000 + big, total - big * 1000 + big * 100, total - ws[ws.length - 1], total + 1000] : [total - ws[ws.length - 1], total + 100, total * 10], total >= 1000 ? kgg : g$, total >= 1000 ? { fields: ["kg", "g"] } : { unit: "g", step: 50 });
  }
  if (k === 2) {
    const n = ri(r, 2, 5), each = pick(r, n <= 3 ? [100, 150, 200, 250, 300, 350, 400, 450] : [100, 150, 200, 250]), total = n * each;
    const ws: number[] = [];
    let left = total; // always made exactly: every total here is a multiple of 50 up to 1,350 g
    for (const w of [1000, 500, 200, 200, 100, 50]) if (left >= w) { ws.push(w); left -= w; }
    const what = pick(r, SMALL_BALLS);
    return ask(r, mode, {
      prompt: `${n} ${what} of the same mass balance the weights. What is the mass of one of the ${what}?`,
      image: balancePicture({ left: { thing: BALL, count: n, color: col }, right: { weights: ws } }),
      solution: `Together the ${what} have the mass of the weights: $${ws.map((w) => N(w)).join(" + ")} = ${N(total)}$ g. ${n} equal masses make ${g$(total)}, so one is $${N(total)} \\div ${n} = ${each}$ g. (${g$(total)} is the mass of all ${n}, not of one.)`,
      hint: "Find the total mass first, then share it equally.",
    }, each, [total, total - n, each * 2, each + 50], g$, { unit: "g", step: 50 });
  }
  // which is heavier on a tilted balance
  const [[a, ta], [b, tb]] = shuffle(r, BAL_ITEMS).slice(0, 2), tilt = pick(r, [1, -1]);
  const heavy = tilt > 0 ? a : b, light = tilt > 0 ? b : a;
  return choose(r, {
    prompt: `The ${a} is on the left pan and the ${b} is on the right pan. Which is heavier?`,
    image: balancePicture({ left: { thing: ta, color: col }, right: { thing: tb, color: pick(r, COLORS) }, tilt }),
    solution: `The heavier side of a balance goes down. The ${tilt > 0 ? "left" : "right"} pan is lower, so the ${heavy} is heavier than the ${light}. (The side that goes up is the lighter one.)`,
  }, `the ${heavy}`, [`the ${light}`, "they have the same mass"]);
});

const convertMass = generator(4, (r, k, mode) => {
  const a = ri(r, 1, 9);
  if (k === 0) {
    const b = pick(r, [ri(r, 101, 999), ri(r, 10, 99), ri(r, 1, 9), 10 * ri(r, 11, 99)]), v = a * 1000 + b;
    return ask(r, mode, {
      prompt: `Write ${kgg(v)} in grams.`, hint: "$1\\ \\text{kg} = 1{,}000\\ \\text{g}$.",
      solution: `$${a}\\ \\text{kg} = ${N(a * 1000)}\\ \\text{g}$. Then $${N(a * 1000)} + ${b} = ${N(v)}$, so ${kgg(v)} = ${g$(v)}.${b < 100 ? ` The ${b} g goes in the ${b < 10 ? "ones" : "tens and ones"} places, so the hundreds digit is 0.` : ""}`,
    }, v, [Number(`${a}${b}`), a * 100 + b, a * 1000 + (b < 100 ? b * 10 : Math.floor(b / 10)), a * 10000 + b], g$, { unit: "g" });
  }
  if (k === 1) {
    const b = pick(r, [ri(r, 101, 999), ri(r, 10, 99), 10 * ri(r, 1, 9), ri(r, 1, 9)]), v = a * 1000 + b;
    const wrongs: string[] = [`$${a}\\ \\text{kg}\\ ${b < 100 ? b * 10 : Math.floor(b / 10)}\\ \\text{g}$`, `$${Math.floor(v / 100)}\\ \\text{kg}\\ ${v % 100}\\ \\text{g}$`, `$${a + 1}\\ \\text{kg}\\ ${b}\\ \\text{g}$`];
    return ask(r, mode, {
      prompt: `Write ${g$(v)} in kilograms and grams.`, hint: "Every $1{,}000\\ \\text{g}$ makes $1\\ \\text{kg}$.",
      solution: `${g$(v)} $= ${N(a * 1000)}\\ \\text{g} + ${b}\\ \\text{g}$, and $${N(a * 1000)}\\ \\text{g} = ${a}\\ \\text{kg}$. So ${g$(v)} = ${kgg(v)}.${b < 100 ? ` Not ${wrongs[0]}: the digits after the thousands make ${b} g.` : ""}`,
    }, v, wrongs, kgg, { fields: ["kg", "g"] });
  }
  if (k === 2) {
    const toG = r() < 0.5, b = ri(r, 2, 12);
    return toG
      ? ask(r, mode, { prompt: `How many grams are in ${kg$(b)}?`, solution: `Each kilogram is $1{,}000\\ \\text{g}$, so $${b} \\times 1{,}000 = ${N(b * 1000)}$: ${kg$(b)} = ${g$(b * 1000)}.` }, b * 1000, [b * 100, b * 10, b * 10000], g$, { unit: "g" })
      : ask(r, mode, { prompt: `How many kilograms is ${g$(b * 1000)}?`, solution: `$1{,}000\\ \\text{g} = 1\\ \\text{kg}$. ${g$(b * 1000)} is ${b} thousands of grams, so it is ${kg$(b)}.` }, b, [b * 10, b * 100, b * 1000], kg$, { unit: "kg" });
  }
  const b = pick(r, [ri(r, 101, 999), ri(r, 11, 99), ri(r, 1, 9)]), v = a * 1000 + b;
  return ask(r, mode, {
    prompt: `Fill in the missing number: $${a}\\ \\text{kg}\\ \\underline{\\quad?\\quad}\\ \\text{g} = ${N(v)}\\ \\text{g}$`,
    solution: `$${a}\\ \\text{kg} = ${N(a * 1000)}\\ \\text{g}$, and $${N(v)} - ${N(a * 1000)} = ${b}$. So ${g$(v)} = ${kgg(v)}; the missing number is ${b}.`,
  }, b, [v, b * 10, Number(String(v).slice(1)) === b ? v - 1000 : Number(String(v).slice(1)), b + 100], plain, { unit: "g" });
});

const compareMass = generator(4, (r, k) => {
  if (k === 3) {
    const a = ri(r, 1, 8), x = ri(r, 1, 9), kind = ri(r, 0, 2);
    // a kg x0 g vs a,x00 g  (<);  a kg 00x g vs a,00x g (=);  a kg x00 g vs a,0x0 g (>)
    const [L, R] = kind === 0 ? [a * 1000 + x * 10, a * 1000 + x * 100] : kind === 1 ? [a * 1000 + x, a * 1000 + x] : [a * 1000 + x * 100, a * 1000 + x * 10];
    const sym = L < R ? "<" : L > R ? ">" : "=";
    const flip = r() < 0.5;
    const ls = flip ? g$(L) : kgg(L), rs = flip ? kgg(R) : g$(R);
    return choose(r, {
      prompt: `Which sign makes this true? ${ls} $\\ \\bigcirc\\ $ ${rs}`,
      solution: `Write both in grams: ${kgg(flip ? R : L)} = ${g$(flip ? R : L)}. Compare ${g$(L)} and ${g$(R)}: $${N(L)} ${sym} ${N(R)}$.`,
      hint: "Change the kilograms and grams into grams first.",
    }, `$${sym}$`, ["$<$", "$>$", "$=$"].filter((s) => s !== `$${sym}$`));
  }
  const a = ri(r, 1, 6), x = ri(r, 2, 9);
  let y = ri(r, 1, 9); if (y === x) y = x - 1;
  const vals = shuffle(r, [a * 1000 + x * 100, a * 1000 + x * 10, a * 1000 + x, a * 1000 + y * 100 + 10 * ri(r, 1, 9)]);
  const shown = vals.map((v) => (r() < 0.5 ? g$(v) : kgg(v)));
  const byMass = [...vals].sort((p, q) => p - q), list = shown.join(", ");
  const conv = vals.map((v, i) => `${shown[i]} = ${g$(v)}`).join("; ");
  if (k <= 1) {
    const target = k === 0 ? byMass[3] : byMass[0];
    return choose(r, {
      prompt: `Which mass is the ${k === 0 ? "heaviest" : "lightest"}? ${list}`,
      solution: `Write them all in grams: ${conv}. The ${k === 0 ? "greatest" : "least"} is ${g$(target)}, which is ${shown[vals.indexOf(target)]}.`,
      hint: "Write every mass in grams, then compare.",
    }, shown[vals.indexOf(target)], shown.filter((_, i) => vals[i] !== target));
  }
  const S = (order: number[]) => order.map((v) => shown[vals.indexOf(v)]).join(", ");
  const right = S(byMass);
  const wrong = [S([...byMass].reverse()), S([byMass[0], byMass[2], byMass[1], byMass[3]]), S([byMass[1], byMass[0], byMass[2], byMass[3]]), S([byMass[0], byMass[1], byMass[3], byMass[2]])];
  return choose(r, {
    prompt: `Order these masses from lightest to heaviest: ${list}`,
    solution: `Write them all in grams: ${conv}. From lightest to heaviest: ${byMass.map((v) => g$(v)).join(", ")}.`,
    hint: "Write every mass in grams, then compare.",
  }, right, wrong.slice(0, 3));
});

const MASS_OBJ: [string, number, "g" | "kg"][] = [
  ["an apple", 200, "g"], ["an egg", 60, "g"], ["a pencil", 5, "g"], ["a banana", 120, "g"], ["a strawberry", 15, "g"], ["a sandwich", 250, "g"],
  ["an eraser", 20, "g"], ["a soccer ball", 400, "g"], ["a teaspoon", 25, "g"], ["a paper clip", 1, "g"],
  ["a bicycle", 12, "kg"], ["a cat", 4, "kg"], ["a full school backpack", 5, "kg"], ["a large dog", 30, "kg"], ["a watermelon", 6, "kg"],
  ["a suitcase packed for a trip", 18, "kg"], ["a third grader", 28, "kg"], ["a kitchen chair", 7, "kg"], ["a big bag of rice", 10, "kg"], ["a television", 15, "kg"],
];
const estimateMass = generator(2, (r, k) => {
  const [obj, v, u] = pick(r, MASS_OBJ), other = u === "g" ? "kg" : "g";
  if (k === 0) {
    const f = (n: number, unit: string) => `$${N(n)}\\ \\text{${unit}}$`;
    return choose(r, {
      prompt: `Which is the best estimate for the mass of ${obj}?`,
      solution: `${f(v, u)} is about right for ${obj}. ${f(v, other)} would be far too ${u === "g" ? "heavy" : "light"}${u === "g" ? " (1 kg is as heavy as a big bag of sugar)" : " (1 g is about as heavy as a paper clip)"}.`,
    }, f(v, u), [f(v, other), f(v * 100, u)]);
  }
  return choose(r, {
    prompt: `Would you measure the mass of ${obj} in grams or kilograms?`,
    solution: u === "g" ? `${obj[0].toUpperCase() + obj.slice(1)} is light, so we use grams (g). Liters measure liquid volume, not mass.` : `${obj[0].toUpperCase() + obj.slice(1)} is heavy, so we use kilograms (kg). Liters measure liquid volume, not mass.`,
  }, u === "g" ? "grams (g)" : "kilograms (kg)", [u === "g" ? "kilograms (kg)" : "grams (g)", "liters (L)"]);
});

// ================================================================ 8.2 Liquid volume
const BEAKERS_ML = [
  { max: 500, major: 100, minor: 20 }, { max: 1000, major: 200, minor: 50 }, { max: 1000, major: 100, minor: 50 }, { max: 300, major: 100, minor: 10 }, { max: 500, major: 100, minor: 25 },
];
const LIQUIDS = [["water", "#9fd3f5"], ["juice", "#ffc861"], ["milk", "#eef0f4"], ["lemonade", "#f4ef8a"], ["grape juice", "#c79be0"], ["tea", "#d9a46b"]] as const;
const readBeaker = generator(BEAKERS_ML.length, (r, k, mode) => {
  const b = BEAKERS_ML[k], per = b.major / b.minor;
  let v: number;
  do v = b.minor * ri(r, 1, b.max / b.minor - 1); while (v % b.major === 0);
  const last = v - (v % b.major), c = (v - last) / b.minor, [liq, col] = pick(r, LIQUIDS);
  const mis = b.minor === 50 || b.minor === 20 || b.minor === 25 ? 10 : 1;
  return ask(r, mode, {
    prompt: `How much ${liq} is in the measuring cup?`, image: beakerPicture({ ...b, unit: "mL", value: v, color: col }),
    hint: "Find what one small mark stands for first.",
    solution: `The labels go up by ${ml$(b.major)}, and there are ${per} spaces between two labels, so each small mark is ${ml$(b.minor)}. The top of the ${liq} is ${c} mark${c > 1 ? "s" : ""} above ${ml$(last)}: $${last} + ${c} \\times ${b.minor} = ${v}$. There are ${ml$(v)}. (Each mark is not ${ml$(mis)}.)`,
  }, v, [last + c * mis, last + b.major - c * b.minor, v + b.minor, v - b.minor], ml$, { unit: "mL", step: b.minor });
});

const BEAKERS_L = [{ max: 2000, major: 1000, minor: 100 }, { max: 3000, major: 1000, minor: 200 }, { max: 2000, major: 1000, minor: 250 }, { max: 4000, major: 1000, minor: 200 }];
const CONTAINERS = ["jug", "pot", "bucket", "pitcher", "fish bowl", "big bottle"];
const readBeakerL = generator(BEAKERS_L.length, (r, k, mode) => {
  const b = BEAKERS_L[k], per = b.major / b.minor;
  let v: number;
  do v = b.minor * ri(r, 1, b.max / b.minor - 1); while (v % b.major === 0);
  const last = v - (v % b.major), c = (v - last) / b.minor, [liq, col] = pick(r, LIQUIDS);
  return ask(r, mode, {
    prompt: `The ${liq} from a ${pick(r, CONTAINERS)} is poured into this measuring jug. How much ${liq} is there? Give it in liters and milliliters.`,
    image: beakerPicture({ ...b, unit: "L", value: v, color: col }), hint: "$1\\ \\text{L} = 1{,}000\\ \\text{mL}$. How many spaces are between two liter marks?",
    solution: `$1\\ \\text{L} = 1{,}000\\ \\text{mL}$ is split into ${per} spaces, so each small mark is $1{,}000 \\div ${per} = ${b.minor}$ mL. The level is ${c} mark${c > 1 ? "s" : ""} above ${L$(last / 1000)}: $${c} \\times ${b.minor} = ${c * b.minor}$ mL. So there is ${lml(v)} = ${ml$(v)}.`,
  }, v, [last + c * (b.minor === 100 ? 10 : 100), last + 1000 - c * b.minor, v + b.minor, v - b.minor], lml, { fields: ["L", "mL"] });
});

const convertVol = generator(4, (r, k, mode) => {
  const a = ri(r, 1, 9);
  if (k === 0) {
    const b = pick(r, [ri(r, 101, 999), 10 * ri(r, 1, 9), ri(r, 11, 99), 50 * ri(r, 3, 19)]), v = a * 1000 + b;
    return ask(r, mode, {
      prompt: `Write ${lml(v)} in milliliters.`, hint: "$1\\ \\text{L} = 1{,}000\\ \\text{mL}$.",
      solution: `$${a}\\ \\text{L} = ${N(a * 1000)}\\ \\text{mL}$, and $${N(a * 1000)} + ${b} = ${N(v)}$. So ${lml(v)} = ${ml$(v)}.`,
    }, v, [Number(`${a}${b}`), a * 100 + b, a * 1000 + (b < 100 ? b * 10 : Math.floor(b / 10)), a * 10000 + b], ml$, { unit: "mL" });
  }
  if (k === 1) {
    const b = pick(r, [ri(r, 101, 999), ri(r, 10, 99), 100 * ri(r, 1, 9), ri(r, 1, 9)]), v = a * 1000 + b;
    const w0 = `$${a}\\ \\text{L}\\ ${b < 100 ? b * 10 : Math.floor(b / 10)}\\ \\text{mL}$`;
    return ask(r, mode, {
      prompt: `Write ${ml$(v)} in liters and milliliters.`, hint: "Every $1{,}000\\ \\text{mL}$ makes $1\\ \\text{L}$.",
      solution: `${ml$(v)} $= ${N(a * 1000)}\\ \\text{mL} + ${b}\\ \\text{mL}$ and $${N(a * 1000)}\\ \\text{mL} = ${a}\\ \\text{L}$. So ${ml$(v)} = ${lml(v)}.`,
    }, v, [w0, `$${Math.floor(v / 100)}\\ \\text{L}\\ ${v % 100}\\ \\text{mL}$`, `$${a + 1}\\ \\text{L}\\ ${b}\\ \\text{mL}$`], lml, { fields: ["L", "mL"] });
  }
  if (k === 2) {
    const b = ri(r, 2, 15);
    return r() < 0.5
      ? ask(r, mode, { prompt: `How many milliliters are in ${L$(b)}?`, solution: `Each liter is $1{,}000\\ \\text{mL}$: $${b} \\times 1{,}000 = ${N(b * 1000)}$. ${L$(b)} = ${ml$(b * 1000)}.` }, b * 1000, [b * 100, b * 10, b * 10000], ml$, { unit: "mL" })
      : ask(r, mode, { prompt: `How many liters is ${ml$(b * 1000)}?`, solution: `$1{,}000\\ \\text{mL} = 1\\ \\text{L}$, so ${ml$(b * 1000)} = ${L$(b)}.` }, b, [b * 10, b * 100, b * 1000], L$, { unit: "L" });
  }
  const b = pick(r, [ri(r, 101, 999), ri(r, 11, 99), 100 * ri(r, 1, 9)]), v = a * 1000 + b;
  return ask(r, mode, {
    prompt: `Fill in the missing number: $${N(v)}\\ \\text{mL} = ${a}\\ \\text{L}\\ \\underline{\\quad?\\quad}\\ \\text{mL}$`,
    solution: `$${a}\\ \\text{L} = ${N(a * 1000)}\\ \\text{mL}$, and $${N(v)} - ${N(a * 1000)} = ${b}$. The missing number is ${b}.`,
  }, b, [v, b * 10, b + 100, b + 1000], plain, { unit: "mL" });
});

const capacity = generator(3, (r, k, mode) => {
  const b = pick(r, [{ max: 500, major: 100, minor: 50 }, { max: 1000, major: 200, minor: 100 }, { max: 1000, major: 100, minor: 50 }, { max: 400, major: 100, minor: 50 }]);
  const v = b.minor * ri(r, 1, b.max / b.minor - 1), [liq, col] = pick(r, LIQUIDS), image = beakerPicture({ ...b, unit: "mL", value: v, color: col });
  const intro = `This measuring cup is full when the ${liq} reaches the top mark.`;
  const sol = `The capacity is how much the cup can hold when full: ${ml$(b.max)}. The volume of ${liq} is how much is in it now: ${ml$(v)}.`;
  if (k === 0) return ask(r, mode, { prompt: `${intro} What is the capacity of the cup?`, image, solution: `${sol} So the capacity is ${ml$(b.max)}.` }, b.max, [v, b.max - v, b.max + b.major], ml$, { unit: "mL", step: b.major });
  if (k === 1) return ask(r, mode, { prompt: `${intro} What is the volume of ${liq} in the cup?`, image, solution: `${sol} So the volume of ${liq} is ${ml$(v)}.` }, v, [b.max, b.max - v, v + b.minor], ml$, { unit: "mL", step: b.minor });
  return ask(r, mode, {
    prompt: `${intro} How much more ${liq} is needed to fill the cup?`, image, hint: "Capacity minus the volume already in the cup.",
    solution: `${sol} More needed: $${N(b.max)} - ${N(v)} = ${N(b.max - v)}$ mL.`,
  }, b.max - v, [v, b.max, b.max - v + b.minor], ml$, { unit: "mL", step: b.minor });
});

const BIG = ["jug", "pot", "bucket", "water cooler", "fish tank", "punch bowl", "watering can"], SMALL = ["cup", "glass", "bottle", "mug", "beaker", "jar"];
const fillUp = generator(2, (r, k, mode) => {
  const big = pick(r, BIG), small = pick(r, SMALL);
  let L: number, s: number;
  do { L = ri(r, 1, 6); s = pick(r, [100, 200, 250, 500]); } while ((L * 1000) / s > 24 || (L * 1000) / s < 2);
  const n = (L * 1000) / s;
  if (k === 0) return ask(r, mode, {
    prompt: `A ${big} holds ${L$(L)} of water. A ${small} holds ${ml$(s)}. How many ${small}s of water fill the ${big}?`,
    hint: "Change liters to milliliters first.",
    solution: `${L$(L)} = ${ml$(L * 1000)}. Each ${small} adds ${ml$(s)}: $${N(L * 1000)} \\div ${s} = ${n}$. It takes ${n} ${small}s. Remember: $1\\ \\text{L}$ is $1{,}000\\ \\text{mL}$, not $100\\ \\text{mL}$.`,
  }, n, [n * 10, n / 2, n + 1, L * s], plain, { unit: `${small}s` });
  return ask(r, mode, {
    prompt: `${name(r)} pours ${n} full ${small}s of water into an empty ${big} and it is then full. Each ${small} holds ${ml$(s)}. What is the capacity of the ${big} in liters?`,
    solution: `$${n} \\times ${s} = ${N(n * s)}$ mL, and $${N(n * s)}\\ \\text{mL} = ${L}\\ \\text{L}$ (every $1{,}000\\ \\text{mL}$ is $1\\ \\text{L}$).`,
  }, L, [n * s / 100, L * 10, L + 1, n], L$, { unit: "L" });
});

const VOL_OBJ: [string, number, "mL" | "L"][] = [
  ["a teaspoon", 5, "mL"], ["a drinking glass", 250, "mL"], ["a juice box", 200, "mL"], ["a water bottle", 500, "mL"], ["a soup bowl", 400, "mL"], ["a coffee mug", 300, "mL"],
  ["a baby bottle", 150, "mL"], ["a perfume bottle", 50, "mL"], ["an eye dropper", 1, "mL"], ["a yogurt cup", 125, "mL"],
  ["a bathtub", 200, "L"], ["a bucket", 10, "L"], ["a kitchen sink", 30, "L"], ["a fish tank", 40, "L"], ["a big cooking pot", 8, "L"],
  ["a watering can", 6, "L"], ["a car's fuel tank", 50, "L"], ["a large milk jug", 4, "L"], ["a wading pool", 300, "L"], ["a washing machine drum", 60, "L"],
];
const estimateVol = generator(2, (r, k) => {
  const [obj, v, u] = pick(r, VOL_OBJ), other = u === "mL" ? "L" : "mL";
  if (k === 0) {
    const f = (n: number, unit: string) => `$${N(n)}\\ \\text{${unit}}$`;
    return choose(r, {
      prompt: `Which is the best estimate for the capacity of ${obj}?`,
      solution: `${f(v, u)} is about right for ${obj}. Remember $1\\ \\text{L} = 1{,}000\\ \\text{mL}$: a liter is about a large carton of milk, and a milliliter is just a few drops.`,
    }, f(v, u), [f(v, other), f(v * 100, u)]);
  }
  return choose(r, {
    prompt: `Would you measure the capacity of ${obj} in milliliters or liters?`,
    solution: `${obj[0].toUpperCase() + obj.slice(1)} holds ${u === "mL" ? "a small amount, so we use milliliters (mL)" : "a lot, so we use liters (L)"}. Kilograms measure mass, not liquid volume.`,
  }, u === "mL" ? "milliliters (mL)" : "liters (L)", [u === "mL" ? "liters (L)" : "milliliters (mL)", "kilograms (kg)"]);
});

// ================================================================ 8.3 One-step problems
type Qty = { big: string; small: string; f: (v: number) => string; unit: string };
const MASS: Qty = { big: "kg", small: "g", f: kgg, unit: "g" }, VOL: Qty = { big: "L", small: "mL", f: lml, unit: "mL" };
const showQ = (r: Rng, q: Qty, v: number) => (v >= 1000 && r() < 0.5 ? q.f(v) : `$${N(v)}\\ \\text{${q.unit}}$`);
const noCarry = (a: number, b: number) => Math.floor(a / 1000) * 1000 + Math.floor(b / 1000) * 1000 + ((a % 1000) + (b % 1000)) % 1000; // forgot to regroup
const MASS_PAIRS = ["flour", "rice", "sand", "potatoes", "apples", "dog food", "clay", "soil"];
const VOL_PAIRS = ["juice", "water", "milk", "soup", "paint", "lemonade"];
const addQ = generator(2, (r, k, mode) => {
  const q = k ? VOL : MASS, who = name(r), a = 10 * ri(r, 80, 480), b = 10 * ri(r, 80, 480), s = a + b;
  const what = pick(r, k ? VOL_PAIRS : MASS_PAIRS);
  const prompt = k
    ? `${who} has ${showQ(r, q, a)} of ${what} in one jug and ${showQ(r, q, b)} in another. How much ${what} is there altogether? Give the answer in liters and milliliters.`
    : `${who} buys two bags of ${what}. One has a mass of ${showQ(r, q, a)} and the other ${showQ(r, q, b)}. What is their total mass? Give the answer in kilograms and grams.`;
  return ask(r, mode, {
    prompt, hint: "Bar model: the two parts make the whole. Add the parts.",
    solution: `Write both in ${q.unit}: $${N(a)} + ${N(b)} = ${N(s)}$ ${q.unit}. ${q.f(s)} because $1\\ \\text{${q.big}} = 1{,}000\\ \\text{${q.small}}$.`
      + ((a % 1000) + (b % 1000) >= 1000 ? ` The ${q.small} add up to more than $1{,}000$, so regroup $1{,}000\\ \\text{${q.small}}$ as $1\\ \\text{${q.big}}$.` : ""),
  }, s, [noCarry(a, b) !== s ? noCarry(a, b) : s + 1000, Math.floor(s / 1000) * 1000 + Math.floor((s % 1000) / 10), s - 100, s + 100], q.f, { fields: [q.big, q.small] });
});
const colDiff = (a: number, b: number) => Number([...String(a)].map((d, i) => Math.abs(+d - +String(b).padStart(String(a).length, "0")[i])).join(""));
const subQ = generator(2, (r, k, mode) => {
  const q = k ? VOL : MASS, who = name(r);
  let a: number, b: number;
  do { a = 1000 * ri(r, 2, 6) + 50 * ri(r, 0, 19); b = 50 * ri(r, 6, 19) + 1000 * ri(r, 0, 2); } while (b >= a || a - b < 200);
  const d = a - b, what = pick(r, k ? VOL_PAIRS : MASS_PAIRS);
  const prompt = k
    ? (r() < 0.5 ? `A pot had ${showQ(r, q, a)} of ${what}. ${who} used ${showQ(r, q, b)}. How much ${what} is left?` : `Bottle A holds ${showQ(r, q, a)}. Bottle B holds ${showQ(r, q, b)}. How much more does bottle A hold than bottle B?`)
    : (r() < 0.5 ? `A sack of ${what} had a mass of ${showQ(r, q, a)}. ${who} took out ${showQ(r, q, b)}. What is the mass of the ${what} left in the sack?` : `A box has a mass of ${showQ(r, q, a)}. A bag has a mass of ${showQ(r, q, b)}. How much heavier is the box than the bag?`);
  const cd = colDiff(a, b);
  return ask(r, mode, {
    prompt: prompt + ` Give the answer in ${k ? "liters and milliliters" : "kilograms and grams"}.`, hint: "Write both amounts in the small unit, then subtract.",
    solution: `$${N(a)} - ${N(b)} = ${N(d)}$ ${q.unit}, which is ${q.f(d)}. (Subtract the whole numbers; do not just take the smaller digit from the larger one in each place.)`,
  }, d, [cd !== d ? cd : d + 1000, a + b, d + 100, d - 100], q.f, { fields: [q.big, q.small] });
});
const mulQ = generator(2, (r, k, mode) => {
  const q = k ? VOL : MASS, n = ri(r, 3, 9), each = 10 * ri(r, 21, 99), t = n * each;
  const prompt = k
    ? `${name(r)} buys ${n} bottles of ${pick(r, VOL_PAIRS)}. Each bottle holds ${ml$(each)}. How much is that in all? Give the answer in liters and milliliters.`
    : `A box holds ${n} cans of ${pick(r, ["beans", "soup", "corn", "peaches", "tuna"])}. Each can has a mass of ${g$(each)}. What is the total mass of the cans? Give the answer in kilograms and grams.`;
  return ask(r, mode, {
    prompt, hint: `${n} equal groups: multiply.`,
    solution: `$${n} \\times ${each} = ${N(t)}$ ${q.unit} = ${q.f(t)}.`,
  }, t, [t + each, t - each, Math.floor(t / 1000) * 1000 + Math.floor((t % 1000) / 10), n + each], q.f, { fields: [q.big, q.small] });
});
const divQ = generator(2, (r, k, mode) => {
  const q = k ? VOL : MASS, n = ri(r, 2, 8), each = 50 * ri(r, 3, 19), t = n * each;
  const prompt = k
    ? `${name(r)} pours ${showQ(r, q, t)} of ${pick(r, VOL_PAIRS)} equally into ${n} glasses. How many milliliters are in each glass?`
    : `${showQ(r, q, t)} of ${pick(r, MASS_PAIRS)} is shared equally into ${n} bags. What is the mass of each bag in grams?`;
  return ask(r, mode, {
    prompt, hint: "Write the total in the small unit, then divide into equal groups.",
    solution: `${q.f(t)} = $${N(t)}$ ${q.unit}. $${N(t)} \\div ${n} = ${each}$, so each has $${each}$ ${q.unit}.`,
  }, each, [t - n, each * 2, each + 50, Math.floor(t / (n + 1))], (v) => `$${N(v)}\\ \\text{${q.unit}}$`, { unit: q.unit, step: 50 });
});
const barQ = generator(4, (r, k, mode) => {
  const vol = r() < 0.5, u = vol ? "mL" : "g", f = (v: number) => `${Nt(v)} ${u}`, F = (v: number) => `$${N(v)}\\ \\text{${u}}$`;
  // parts in a ratio of at most 2.5, a difference at least a quarter of the bigger bar (room for the labels)
  const a = 50 * ri(r, 8, 36), b = k <= 1 ? 50 * ri(r, Math.ceil(a / 125), Math.min(40, Math.floor(a / 20))) : 50 * ri(r, Math.ceil(a / 125), Math.floor(a * 0.015));
  const [n1, n2] = vol ? shuffle(r, ["Jug A", "Jug B", "Bottle", "Pot", "Tank"]).slice(0, 2) : shuffle(r, ["Box", "Bag", "Parcel", "Basket", "Sack"]).slice(0, 2);
  const what = vol ? "how much water they hold" : "their masses";
  if (k <= 1) {
    const total = a + b, askTotal = k === 0;
    const image = barModelPicture({ kind: "parts", names: [vol ? "Water" : "Flour"], a, b, la: f(a), lb: askTotal ? f(b) : "?", lt: askTotal ? "?" : f(total) });
    return askTotal
      ? ask(r, mode, { prompt: `The bar model shows two amounts of ${vol ? "water" : "flour"}. What is the total?`, image, solution: `The two parts make the whole: $${N(a)} + ${N(b)} = ${N(total)}$, so the total is ${F(total)}.` }, total, [Math.abs(a - b), total + 100, total - 100], F, { unit: u, step: 50 })
      : ask(r, mode, { prompt: `The bar model shows two amounts of ${vol ? "water" : "flour"} and the total. What is the missing part?`, image, solution: `Whole minus the known part: $${N(total)} - ${N(a)} = ${N(b)}$, so the missing part is ${F(b)}.` }, b, [total + a, a, b + 100], F, { unit: u, step: 50 });
  }
  const big = Math.max(a, b), small = Math.min(a, b), d = big - small;
  if (k === 2) return ask(r, mode, {
    prompt: `The bar model compares ${what}. How much more is ${n1} than ${n2}?`,
    image: barModelPicture({ kind: "compare", names: [n1, n2], a: big, b: small, la: f(big), lb: f(small), ld: "?" }),
    solution: `The difference is the longer bar minus the shorter bar: $${N(big)} - ${N(small)} = ${N(d)}$, so ${F(d)} more.`,
  }, d, [big + small, big, d + 100], F, { unit: u, step: 50 });
  return ask(r, mode, {
    prompt: `${n1} is ${F(d)} more than ${n2}, as the bar model shows. How much is ${n2}?`,
    image: barModelPicture({ kind: "compare", names: [n1, n2], a: big, b: small, la: f(big), lb: "?", ld: f(d) }),
    solution: `${n2} is the shorter bar: ${n1} minus the extra part. $${N(big)} - ${N(d)} = ${N(small)}$, so ${F(small)}. (Adding would give ${F(big + d)}, but ${n2} is less, not more.)`,
  }, small, [big + d, big, small + 100], F, { unit: u, step: 50 });
});
const capQ = generator(4, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const n = ri(r, 3, 6), book = 50 * ri(r, 4, 12), box = 50 * ri(r, 4, 14), t = n * book + box;
    return ask(r, mode, {
      prompt: `A box with ${n} identical books in it has a mass of ${kgg(t)}. The empty box has a mass of ${g$(box)}. What is the mass of one book in grams?`,
      hint: "Take away the box first, then share among the books.",
      solution: `${kgg(t)} = ${g$(t)}. Without the box: $${N(t)} - ${box} = ${N(t - box)}$ g. One book: $${N(t - box)} \\div ${n} = ${book}$ g.`,
    }, book, [Math.floor(t / n), t - box, book + 50], g$, { unit: "g", step: 50 });
  }
  if (k === 1) {
    const B = 50 * ri(r, 6, 30), D = 50 * ri(r, 2, 16), S = 2 * B + D;
    return ask(r, mode, {
      prompt: `Jug A and jug B hold ${lml(S)} of water altogether. Jug A holds ${ml$(D)} more than jug B. How much water is in jug B, in milliliters?`,
      hint: "Draw two bars. Take away the extra part of jug A, then the two bars are equal.",
      solution: `${lml(S)} = ${ml$(S)}. Take away the extra ${ml$(D)}: $${N(S)} - ${D} = ${N(2 * B)}$. That is two equal parts: $${N(2 * B)} \\div 2 = ${N(B)}$. Jug B holds ${ml$(B)}.`,
    }, B, [B + D, (S - D), S / 2 === Math.floor(S / 2) ? S / 2 : B + 50], ml$, { unit: "mL", step: 50 });
  }
  if (k === 2) {
    const L = ri(r, 2, 5), n = ri(r, 2, 5), g = pick(r, [150, 200, 250, 300]), left = L * 1000 - n * g;
    return ask(r, mode, {
      prompt: `A jug has ${L$(L)} of lemonade. ${who} fills ${n} glasses with ${ml$(g)} each. How much lemonade is left in the jug? Give the answer in liters and milliliters.`,
      solution: `Poured out: $${n} \\times ${g} = ${N(n * g)}$ mL. ${L$(L)} = ${ml$(L * 1000)}. Left: $${N(L * 1000)} - ${N(n * g)} = ${N(left)}$ mL = ${lml(left)}.`,
    }, left, [L * 1000 - g, left - 1000 > 0 ? left - 1000 : left + 1000, left + 100], lml, { fields: ["L", "mL"] });
  }
  const m = ri(r, 2, 4), B = 50 * ri(r, 4, 14), t = (m + 1) * B;
  return ask(r, mode, {
    prompt: `Bag A is ${m} times as heavy as bag B. Bag B has a mass of ${g$(B)}. What is the total mass of the two bags? Give the answer in kilograms and grams.`,
    hint: `Draw 1 unit for bag B and ${m} units for bag A.`,
    solution: `Bag A: $${m} \\times ${B} = ${N(m * B)}$ g. Together: $${N(m * B)} + ${B} = ${N(t)}$ g = ${kgg(t)}. (Bag A alone is ${g$(m * B)}; the question asks for both bags.)`,
  }, t, [m * B, t + B, Math.floor(t / 1000) * 1000 + Math.floor((t % 1000) / 10)], kgg, { fields: ["kg", "g"] });
});

export const CH08: Chapter = {
  n: 8, title: "Measurement", question: "How can you measure mass and volume?",
  lessons: [
    { id: "8.1", title: "Mass: Kilograms and Grams", objective: "Read scales and balances in kilograms and grams, convert, compare and estimate masses (1 kg = 1,000 g).", sources: [readDial, balance, convertMass, compareMass, estimateMass] },
    { id: "8.2", title: "Liquid Volume: Liters and Milliliters", objective: "Read measuring cups in liters and milliliters, convert (1 L = 1,000 mL), tell capacity from volume and estimate.", sources: [readBeaker, readBeakerL, convertVol, capacity, fillUp, estimateVol] },
    { id: "8.3", title: "Real-World Problems: One-Step Problems", objective: "Add, subtract, multiply and divide masses and volumes in word problems, using bar models.", sources: [addQ, subQ, mulQ, divQ, barQ, capQ] },
  ],
};
