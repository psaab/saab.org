// Grade 3 supplementary topic — Metric Length (cf. Workbook 3B, 2018,
// Chapter 11 lessons 1–2 and Chapter 12): meters and centimeters, kilometers
// and meters, choosing units and estimating, and two-step measurement word
// problems mixing length, mass (kg, g) and liquid volume (L, mL).
// Original problems: numbers, names, contexts and pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { ask, choose, name, names2, N, tapePicture, ORANGE, GREEN, BLUE, RED } from "./pictures-extra";

/** "2 m 35 cm" (LaTeX body) from a count of small units; `per` small units per big unit. */
const two = (v: number, big: string, small: string, per: number) => {
  const a = Math.floor(v / per), b = v % per, out: string[] = [];
  if (a) out.push(`${N(a)}\\ \\text{${big}}`);
  if (b || !a) out.push(`${N(b)}\\ \\text{${small}}`);
  return out.join("\\ ");
};
const mcm = (v: number) => `$${two(v, "m", "cm", 100)}$`;
const kmm = (v: number) => `$${two(v, "km", "m", 1000)}$`;
const kgg = (v: number) => `$${two(v, "kg", "g", 1000)}$`;
const lml = (v: number) => `$${two(v, "L", "mL", 1000)}$`;
const u = (unit: string) => (v: number) => `$${N(v)}\\ \\text{${unit}}$`;
const cm = u("cm"), m = u("m"), g = u("g"), mL = u("mL"), kg = u("kg");
const disp = (s: string) => `$$${s}$$`;
const F_MCM = ["m", "cm", 100] as [string, string, number], F_KMM = ["km", "m", 1000] as [string, string, number];
const F_KGG = ["kg", "g", 1000] as [string, string, number], F_LML = ["L", "mL", 1000] as [string, string, number];

// ================================================================ L.1 Meters and centimeters
const mToCm = generator(3, (r, k, mode) => {
  const a = ri(r, 1, 9), b = k === 0 ? ri(r, 11, 99) : k === 1 ? ri(r, 1, 9) : 0, v = a * 100 + b;
  const what = pick(r, ["A rope", "A ribbon", "A garden hose", "A bench", "A rug", "A wall", "A banner", "A kite string"]);
  return ask(r, mode, {
    prompt: b ? `${what} is ${mcm(v)} long. How many centimeters is that?` : `How many centimeters are in ${m(a)}?`,
    hint: "$1\\ \\text{m} = 100\\ \\text{cm}$.",
    solution: `$1\\ \\text{m} = 100\\ \\text{cm}$, so $${a}\\ \\text{m} = ${a} \\times 100 = ${a * 100}\\ \\text{cm}$.` + (b ? ` Then add the $${b}\\ \\text{cm}$: $${a * 100} + ${b} = ${v}$. So ${mcm(v)} = ${cm(v)}.${b < 10 ? ` (Not $${a}${b}\\ \\text{cm}$ — the $${b}$ cm belongs in the ones place: $${v}$.)` : ""}` : ` (Not $${a * 10}$: a meter is $100$ cm, not $10$ cm.)`),
  }, v, [a * 10 + b, Number(`${a}${b || ""}`), a * 1000 + b, v + 10], cm, { unit: "cm" });
});

const cmToM = generator(3, (r, k, mode) => {
  const a = ri(r, 1, 9), b = k === 0 ? ri(r, 11, 99) : k === 1 ? ri(r, 1, 9) : 0, v = a * 100 + b;
  const who = name(r), what = pick(r, ["jumped", "threw a beanbag", "rolled a ball", "kicked a ball", "slid a puck"]);
  return ask(r, mode, {
    prompt: pick(r, [`Write ${cm(v)} in meters and centimeters.`, `${who} ${what} ${cm(v)}. Write this distance in meters and centimeters.`]),
    hint: "Every $100\\ \\text{cm}$ make $1\\ \\text{m}$.",
    solution: (b ? `$${v}\\ \\text{cm} = ${a * 100}\\ \\text{cm} + ${b}\\ \\text{cm}$. ` : "") + `Since $100\\ \\text{cm} = 1\\ \\text{m}$, $${a * 100}\\ \\text{cm} = ${a}\\ \\text{m}$. So ${cm(v)} = ${mcm(v)}.`,
  }, v, [Math.floor(v / 10) * 100 + (v % 10), b < 10 ? a * 100 + 10 * b : v + 100, v - 100, a * 100 + (b % 10) * 10 + Math.floor(b / 10)], mcm, { fields: F_MCM });
});

const tape = generator(2, (r, k, mode) => {
  const max = k === 0 ? 200 : 300, v = k === 0 ? 5 * ri(r, 21, max / 5 - 1) : 10 * ri(r, 11, max / 10 - 1);
  const thing = pick(r, ["piece of rope", "ribbon", "string of flags", "jump rope", "strip of paper", "garden hose"]);
  return ask(r, mode, {
    prompt: `How long is the ${thing}? Give the length in meters and centimeters.`,
    image: tapePicture(v, max, pick(r, [ORANGE, GREEN, BLUE, RED])),
    hint: "The tape is marked in centimeters. Every long mark is $10\\ \\text{cm}$; $100\\ \\text{cm} = 1\\ \\text{m}$.",
    solution: `The ${thing} starts at $0$ and ends at ${cm(v)} on the tape. $${v}\\ \\text{cm} = ${Math.floor(v / 100) * 100}\\ \\text{cm} + ${v % 100}\\ \\text{cm} = ${two(v, "m", "cm", 100)}$.`,
  }, v, [Math.floor(v / 100) * 100 + Math.floor((v % 100) / 10), v + 10, v - 10, v + 5], mcm, { fields: F_MCM, step: 5 });
});

const compareMcm = generator(3, (r, k) => {
  if (k === 0) {
    const a = ri(r, 2, 8), b = ri(r, 1, 9), x = a * 100 + b, y = a * 100 + b * 10 === x ? x + 40 : a * 100 + b * 10;
    const [p, q] = shuffle(r, [mcm(x), cm(y)]);
    const longer = x > y ? mcm(x) : cm(y);
    return choose(r, {
      prompt: `Which is longer: ${p} or ${q}?`, hint: "Change both to centimeters, then compare.",
      solution: `${mcm(x)} = $${a * 100} + ${b} = ${x}\\ \\text{cm}$. Compare $${x}$ cm with $${y}$ cm: ${longer} is longer. (The $${b}$ in ${mcm(x)} means $${b}$ cm, not $${b}0$ cm.)`,
    }, longer, [x > y ? cm(y) : mcm(x), "They are the same length."]);
  }
  if (k === 1) {
    const a = ri(r, 1, 6), set = shuffle(r, [a * 100 + ri(r, 11, 49), a * 100 + ri(r, 51, 99), (a + 1) * 100 + ri(r, 1, 9), a * 100 + ri(r, 1, 9)]);
    const show = set.map((v, i) => (i % 2 ? cm(v) : mcm(v))), best = Math.max(...set), i = set.indexOf(best);
    return choose(r, {
      prompt: `Which length is the longest: ${show.slice(0, 3).join(", ")} or ${show[3]}?`, hint: "Write all of them in centimeters.",
      solution: `In centimeters: ${set.map((v, j) => (j % 2 ? cm(v) : `${show[j]} = ${cm(v)}`)).join(", ")}. The longest is ${show[i]}.`,
    }, show[i], show.filter((_, j) => j !== i));
  }
  const a = ri(r, 1, 9), b = ri(r, 1, 99), v = a * 100 + b;
  return choose(r, {
    prompt: `Which length is the same as ${mcm(v)}?`, hint: "$1\\ \\text{m} = 100\\ \\text{cm}$.",
    solution: `$${a}\\ \\text{m} = ${a * 100}\\ \\text{cm}$, and $${a * 100} + ${b} = ${v}$. So ${mcm(v)} = ${cm(v)}.`,
  }, cm(v), [...new Set([a * 10 + b, Number(`${a}${b}`) === v ? v + 90 : Number(`${a}${b}`), v * 10, a * 1000 + b])].filter((w) => w !== v).map(cm));
});

const addSubMcm = generator(3, (r, k, mode) => {
  if (k === 0) {
    const x = ri(r, 1, 4) * 100 + ri(r, 45, 95), y = ri(r, 0, 3) * 100 + ri(r, 30, 90), s = x + y;
    return ask(r, mode, {
      prompt: `Add: ${mcm(x)} $+$ ${mcm(y)}`, hint: "Add the meters, add the centimeters, then regroup $100$ cm as $1$ m.",
      solution: `Meters: $${Math.floor(x / 100)} + ${Math.floor(y / 100)} = ${Math.floor(x / 100) + Math.floor(y / 100)}$. Centimeters: $${x % 100} + ${y % 100} = ${(x % 100) + (y % 100)}$.` + ((x % 100) + (y % 100) >= 100 ? ` $${(x % 100) + (y % 100)}\\ \\text{cm} = 1\\ \\text{m}\\ ${(x % 100) + (y % 100) - 100}\\ \\text{cm}$, so add $1$ more meter.` : "") + ` The total is ${mcm(s)}.`,
    }, s, [Math.floor(x / 100) * 100 + Math.floor(y / 100) * 100 + ((x % 100) + (y % 100)) % 100, s + 100, s - 10], mcm, { fields: F_MCM });
  }
  if (k === 1) {
    let x: number, y: number;
    do { x = ri(r, 3, 8) * 100 + ri(r, 5, 60); y = ri(r, 1, 2) * 100 + ri(r, 20, 95); } while (y % 100 <= x % 100);
    const d = x - y, swap = (Math.floor(x / 100) - Math.floor(y / 100)) * 100 + (y % 100) - (x % 100);
    return ask(r, mode, {
      prompt: `Subtract: ${mcm(x)} $-$ ${mcm(y)}`, hint: "Not enough centimeters? Regroup $1$ m as $100$ cm.",
      solution: `You cannot take $${y % 100}$ cm from $${x % 100}$ cm, so regroup: ${mcm(x)} = $${Math.floor(x / 100) - 1}\\ \\text{m}\\ ${(x % 100) + 100}\\ \\text{cm}$. Centimeters: $${(x % 100) + 100} - ${y % 100} = ${d % 100}$. Meters: $${Math.floor(x / 100) - 1} - ${Math.floor(y / 100)} = ${Math.floor(d / 100)}$. The answer is ${mcm(d)}.`,
    }, d, [swap, d + 100, d - 10], mcm, { fields: F_MCM });
  }
  const who = name(r), x = ri(r, 3, 6) * 100 + ri(r, 0, 9) * 10, y = ri(r, 60, 180), d = x - y;
  return ask(r, mode, {
    prompt: `${who} has ${mcm(x)} of ribbon. ${who} uses ${cm(y)} of it to wrap a present. How much ribbon is left? Give the answer in meters and centimeters.`,
    hint: "Change the meters and centimeters to centimeters first.",
    solution: `${mcm(x)} = ${cm(x)}. $${x} - ${y} = ${d}$, and ${cm(d)} = ${mcm(d)}.`,
  }, d, [x + y, d + 100, d - 10], mcm, { fields: F_MCM });
});

// ================================================================ L.2 Kilometers and meters
const kmToM = generator(3, (r, k, mode) => {
  const a = ri(r, 1, 9), b = k === 0 ? ri(r, 101, 999) : k === 1 ? ri(r, 11, 99) : ri(r, 1, 9), v = a * 1000 + b;
  const place = pick(r, ["the zoo", "the beach", "the library", "Grandma's house", "the lake", "the museum", "the stadium", "the farm"]);
  return ask(r, mode, {
    prompt: pick(r, [`The distance to ${place} is ${kmm(v)}. How many meters is that?`, `${kmm(v)} = ___ m`]),
    hint: "$1\\ \\text{km} = 1{,}000\\ \\text{m}$.",
    solution: `$${a}\\ \\text{km} = ${a} \\times 1{,}000 = ${N(a * 1000)}\\ \\text{m}$. Add the $${b}$ m: $${N(a * 1000)} + ${b} = ${N(v)}$. So ${kmm(v)} = ${m(v)}.` + (b < 100 ? ` (The $${b}$ m goes in the ${b < 10 ? "ones place" : "tens and ones places"}: $${N(v)}$, not $${N(Number(`${a}${b}`))}$.)` : ""),
  }, v, [Number(`${a}${b}`), a * 100 + b, b < 100 ? a * 1000 + b * 10 : a * 10000 + b, v + 100], m, { unit: "m" });
});

const mToKm = generator(3, (r, k, mode) => {
  const a = ri(r, 1, 9), b = k === 0 ? ri(r, 101, 999) : k === 1 ? ri(r, 11, 99) : ri(r, 1, 9), v = a * 1000 + b;
  const who = name(r);
  return ask(r, mode, {
    prompt: pick(r, [`Write ${m(v)} in kilometers and meters.`, `${who} rode a bike ${m(v)}. How far is that in kilometers and meters?`]),
    hint: "Every $1{,}000$ m make $1$ km.",
    solution: `$${N(v)}\\ \\text{m} = ${N(a * 1000)}\\ \\text{m} + ${b}\\ \\text{m} = ${a}\\ \\text{km}\\ ${b}\\ \\text{m}$.`,
  }, v, [Math.floor(v / 100) * 1000 + (v % 100), b < 100 ? a * 1000 + b * 10 : v + 1000, v - 1000, Math.floor(v / 10) * 1000 + (v % 10)], kmm, { fields: F_KMM });
});

const distance = generator(3, (r, k, mode) => {
  const who = name(r), [A, B, C] = shuffle(r, ["school", "the park", "the library", "the pool", "the bakery", "the post office", "the station"]);
  if (k === 0) {
    const x = ri(r, 1, 3) * 1000 + ri(r, 450, 950), y = ri(r, 300, 900), s = x + y;
    return ask(r, mode, {
      prompt: `${who} walks ${kmm(x)} from home to ${A}, then ${m(y)} more to ${B}. How far does ${who} walk in all?`,
      hint: "Add the meters; $1{,}000$ m make $1$ km.",
      solution: `Meters: $${x % 1000} + ${y} = ${N((x % 1000) + y)}$.${(x % 1000) + y >= 1000 ? ` $${N((x % 1000) + y)}\\ \\text{m} = 1\\ \\text{km}\\ ${(x % 1000) + y - 1000}\\ \\text{m}$.` : ""} So the total is ${kmm(s)}.`,
    }, s, [Math.floor(x / 1000) * 1000 + ((x % 1000) + y) % 1000, s + 1000, s - 100], kmm, { fields: F_KMM });
  }
  if (k === 1) {
    const x = ri(r, 2, 6) * 1000 + ri(r, 10, 400), y = ri(r, 1, Math.floor(x / 1000) - 1) * 1000 + ri(r, 450, 990), d = x - y;
    return ask(r, mode, {
      prompt: `It is ${kmm(x)} from ${A} to ${B} and ${kmm(y)} from ${A} to ${C}. How much farther is ${B} than ${C}?`,
      hint: "Find the difference. Regroup $1$ km as $1{,}000$ m if you need to.",
      solution: `${kmm(x)} = ${m(x)} and ${kmm(y)} = ${m(y)}. $${N(x)} - ${N(y)} = ${N(d)}$${d >= 1000 ? `, and ${m(d)} = ${kmm(d)}` : " m"}.`,
    }, d, [(Math.floor(x / 1000) - Math.floor(y / 1000)) * 1000 + (y % 1000) - (x % 1000), d + 1000, x + y], kmm, { fields: F_KMM });
  }
  const x = ri(r, 1, 3) * 1000 + 50 * ri(r, 3, 19), s = 2 * x;
  return ask(r, mode, {
    prompt: `${who} cycles from home to ${A} and back home again by the same road. Home to ${A} is ${kmm(x)}. How far does ${who} cycle altogether?`,
    hint: "There and back is the same distance twice.",
    solution: `${kmm(x)} + ${kmm(x)}: meters $${x % 1000} + ${x % 1000} = ${N(2 * (x % 1000))}$${2 * (x % 1000) >= 1000 ? ` = $1\\ \\text{km}\\ ${2 * (x % 1000) - 1000}\\ \\text{m}$` : ""}; kilometers $${Math.floor(x / 1000)} + ${Math.floor(x / 1000)}${2 * (x % 1000) >= 1000 ? " + 1" : ""} = ${Math.floor(s / 1000)}$. Altogether ${kmm(s)}.`,
  }, s, [x, Math.floor(x / 1000) * 2000 + (2 * (x % 1000)) % 1000, s + 1000], kmm, { fields: F_KMM });
});

const compareKm = generator(2, (r, k) => {
  const a = ri(r, 1, 5);
  const set = shuffle(r, [a * 1000 + ri(r, 1, 9) * 10, a * 1000 + ri(r, 101, 899), (a + 1) * 1000 + ri(r, 1, 9), a * 1000 + 900 + ri(r, 1, 99)]);
  const show = set.map((v, i) => (i % 2 ? m(v) : kmm(v)));
  const best = k === 0 ? Math.max(...set) : Math.min(...set), i = set.indexOf(best);
  return choose(r, {
    prompt: `Which distance is the ${k === 0 ? "longest" : "shortest"}: ${show.slice(0, 3).join(", ")} or ${show[3]}?`, hint: "Write every distance in meters, then compare.",
    solution: `In meters: ${set.map((v, j) => (j % 2 ? m(v) : `${show[j]} = ${m(v)}`)).join(", ")}. The ${k === 0 ? "longest" : "shortest"} is ${show[i]}.`,
  }, show[i], show.filter((_, j) => j !== i));
});

// ================================================================ L.3 Choosing units and estimating
const UNIT_THINGS: Record<"cm" | "m" | "km", string[]> = {
  cm: ["a crayon", "a spoon", "your thumb", "a pencil case", "a toothbrush", "a leaf", "a postcard", "a shoe", "a fork", "a paper clip"],
  m: ["a classroom", "a swimming pool", "a school bus", "a soccer field", "a flagpole", "a hallway", "a tree", "a whale"],
  km: ["the road between two cities", "a marathon race", "a long river", "a train trip", "the trip to the airport", "a bike trail through the forest", "a flight between two countries"],
};
const UNIT_NAME = { cm: "centimeters (cm)", m: "meters (m)", km: "kilometers (km)" };
const chooseUnit = generator(3, (r, k) => {
  const key = (["cm", "m", "km"] as const)[k], thing = pick(r, UNIT_THINGS[key]);
  const how = /flagpole|tree/.test(thing) ? "height" : "length";
  return choose(r, {
    prompt: pick(r, [`Which unit would you use to measure the ${how} of ${thing}?`, `${name(r)} wants to measure the ${how} of ${thing}. Which unit is best?`]),
    hint: "Centimeters for small things, meters for big things and rooms, kilometers for long distances.",
    solution: `${thing[0].toUpperCase() + thing.slice(1)} is ${k === 0 ? "small, so use centimeters" : k === 1 ? "too long for centimeters but much shorter than a long walk, so use meters" : "a long distance, so use kilometers"}.`,
  }, UNIT_NAME[key], Object.values(UNIT_NAME).filter((x) => x !== UNIT_NAME[key]));
});

const ESTIMATES: [string, number, "cm" | "m" | "km", "long" | "tall"][] = [
  ["a new pencil", 18, "cm", "long"], ["a door", 2, "m", "tall"], ["a school bus", 12, "m", "long"], ["a teacher's desk", 150, "cm", "long"], ["a paper clip", 3, "cm", "long"],
  ["a bed", 2, "m", "long"], ["a soccer field", 100, "m", "long"], ["a car", 4, "m", "long"], ["a walk across a small town", 3, "km", "long"], ["a math book", 28, "cm", "long"],
  ["a baseball bat", 80, "cm", "long"], ["a giraffe", 5, "m", "tall"], ["a 20-minute car ride on the highway", 30, "km", "long"], ["a basketball court", 28, "m", "long"], ["a crayon", 9, "cm", "long"],
  ["a bicycle", 170, "cm", "long"], ["a swimming pool for races", 50, "m", "long"], ["a classroom", 9, "m", "long"], ["a house key", 5, "cm", "long"], ["a grown-up", 170, "cm", "tall"],
  ["a bus trip to the next town", 15, "km", "long"], ["a playground slide", 3, "m", "long"], ["a sheet of paper", 28, "cm", "long"], ["a school hallway", 40, "m", "long"], ["a tennis racket", 70, "cm", "long"],
  ["a two-story house", 8, "m", "tall"],
];
const RANK = { cm: 0, m: 1, km: 2 };
const estimate = generator(ESTIMATES.length, (r, k) => {
  const [thing, v, un, dim] = ESTIMATES[k], others = (["cm", "m", "km"] as const).filter((x) => x !== un);
  const f = (n: number, x: string) => `$${N(n)}\\ \\text{${x}}$`;
  const right = f(v, un), wrong = [f(v, others[0]), f(v, others[1]), f(v * 10, un)];
  return choose(r, {
    prompt: pick(r, [`About how ${dim} is ${thing}?`, `Which is the best estimate of how ${dim} ${thing} is?`]), hint: "Picture it: $1$ cm is about the width of your finger, $1$ m is about one big step, and $1$ km takes about $15$ minutes to walk.",
    solution: `${thing[0].toUpperCase() + thing.slice(1)} is about ${right} ${dim}. ${others.map((o) => `${f(v, o)} would be far too ${RANK[o] < RANK[un] ? "short" : "long"}`).join(" and ")}, and ${f(v * 10, un)} is ten times too much.`,
  }, right, wrong);
});

const pieces = generator(2, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const p = pick(r, [10, 20, 25, 50]), mm = ri(r, 1, 4), n = (mm * 100) / p;
    const thing = pick(r, ["ribbon", "rope", "strip of paper", "string", "wire"]);
    return ask(r, mode, {
      prompt: `${who} cuts a ${m(mm)} ${thing} into pieces that are each ${cm(p)} long. How many pieces does ${who} get?`,
      hint: "Change meters to centimeters first.",
      solution: `${m(mm)} = $${mm * 100}$ cm. $${mm * 100} \\div ${p} = ${n}$, so ${who} gets $${n}$ pieces. (Using $1$ m = $10$ cm would give the wrong answer.)`,
    }, n, [(mm * 10) / p >= 1 && Number.isInteger((mm * 10) / p) ? (mm * 10) / p : n + 2, n - 1, n * 10, n + 1], (v) => `$${v}$`, { unit: "pieces" });
  }
  const lap = pick(r, [100, 200, 250, 500]), km = ri(r, 1, 3), n = (km * 1000) / lap;
  return ask(r, mode, {
    prompt: `A running track is ${m(lap)} around. How many laps make ${kmm(km * 1000)}?`,
    hint: "$1$ km = $1{,}000$ m.",
    solution: `${kmm(km * 1000)} = $${N(km * 1000)}$ m. $${N(km * 1000)} \\div ${lap} = ${n}$ laps.`,
  }, n, [(km * 100) / lap >= 1 && Number.isInteger((km * 100) / lap) ? (km * 100) / lap : n + 2, n * 10, n - 1, n + 1], (v) => `$${v}$`, { unit: "laps" });
});

// ================================================================ L.4 Two-step measurement problems
const massTwo = generator(3, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const [x, y] = shuffle(r, ["pumpkin", "watermelon", "bag of rice", "box of books", "sack of potatoes", "cabbage"]);
    const a = ri(r, 8, 25) * 50, d = ri(r, 4, 18) * 50, b = a + d, t = a + b;
    return ask(r, mode, {
      prompt: `A ${x} has a mass of ${g(a)}. A ${y} is ${g(d)} heavier than the ${x}. What is the total mass of the two? Give the answer in kilograms and grams.`,
      hint: "Step 1: find the mass of the heavier one. Step 2: add both.",
      solution: `Step 1: the ${y} is $${N(a)} + ${N(d)} = ${N(b)}$ g. Step 2: together $${N(a)} + ${N(b)} = ${N(t)}$ g = ${kgg(t)}.`,
    }, t, [b, a + d, t + 1000, t - 100], kgg, { fields: F_KGG });
  }
  if (k === 1) {
    const a = ri(r, 12, 45), b = 2 * a, c = ri(r, 5, a - 2), cc = b - c;
    return ask(r, mode, {
      prompt: `Box A has a mass of ${kg(a)}. Box B is twice as heavy as Box A. Box C is ${kg(c)} lighter than Box B. What is the mass of Box C?`,
      hint: "Find Box B first.",
      solution: `Box B: $2 \\times ${a} = ${b}$ kg. Box C: $${b} - ${c} = ${cc}$ kg.`,
    }, cc, [b, a - c, b + c, a + c], kg, { unit: "kg" });
  }
  const start = ri(r, 2, 4) * 1000, u1 = ri(r, 3, 9) * 50, u2 = ri(r, 3, 9) * 50, left = start - u1 - u2;
  const food = pick(r, ["flour", "sugar", "rice", "oats", "dog food", "bird seed"]);
  return ask(r, mode, {
    prompt: `${who} has a ${kg(start / 1000)} bag of ${food}. ${who} uses ${g(u1)} on Monday and ${g(u2)} on Tuesday. How much ${food} is left? Give the answer in kilograms and grams.`,
    hint: "Change kilograms to grams. Find how much was used, then subtract.",
    solution: `Used: $${u1} + ${u2} = ${u1 + u2}$ g. ${kg(start / 1000)} = $${N(start)}$ g. Left: $${N(start)} - ${u1 + u2} = ${N(left)}$ g = ${kgg(left)}.`,
  }, left, [start / 1000 * 100 - u1 - u2 > 0 ? left + 1000 : left + 100, u1 + u2, left - 100], kgg, { fields: F_KGG });
});

const volumeTwo = generator(3, (r, k, mode) => {
  const who = name(r), drink = pick(r, ["juice", "water", "milk", "lemonade", "soup", "iced tea"]);
  if (k === 0) {
    const jug = ri(r, 1, 3) * 1000, cup = pick(r, [150, 200, 250, 300]), n = ri(r, 2, Math.floor(jug / cup) - 1), left = jug - n * cup;
    return ask(r, mode, {
      prompt: `A jug holds ${lml(jug)} of ${drink}. ${who} pours ${n} cups of ${drink}, each with ${mL(cup)}. How much ${drink} is left in the jug, in milliliters?`,
      hint: "Step 1: how much was poured? Step 2: subtract from the jug.",
      solution: `Poured: $${n} \\times ${cup} = ${N(n * cup)}$ mL. The jug: ${lml(jug)} = $${N(jug)}$ mL. Left: $${N(jug)} - ${N(n * cup)} = ${N(left)}$ mL.`,
    }, left, [n * cup, jug - cup, left + 100], mL, { unit: "mL" });
  }
  if (k === 1) {
    const s = ri(r, 2, 4) * 1000 + ri(r, 1, 9) * 50, add = ri(r, 1, 2) * 1000 + ri(r, 10, 19) * 50, use = ri(r, 2, 3) * 1000 + ri(r, 2, 9) * 50, left = s + add - use;
    return ask(r, mode, {
      prompt: `A fish tank has ${lml(s)} of water. ${who} adds ${lml(add)} more. Then ${lml(use)} leaks out. How much water is in the tank now?`,
      hint: "Add first, then subtract. $1$ L = $1{,}000$ mL.",
      solution: `After adding: $${N(s)} + ${N(add)} = ${N(s + add)}$ mL = ${lml(s + add)}. After the leak: $${N(s + add)} - ${N(use)} = ${N(left)}$ mL = ${lml(left)}.`,
    }, left, [s + add, s + add + use, left + 1000], lml, { fields: F_LML });
  }
  const a = ri(r, 6, 18) * 50, d = ri(r, 2, 8) * 50, b = a + d, t = a + b;
  return ask(r, mode, {
    prompt: `A small bottle holds ${mL(a)} of ${drink}. A big bottle holds ${mL(d)} more than the small bottle. How much do the two bottles hold altogether? Give the answer in liters and milliliters.`,
    hint: "Find the big bottle first, then add both.",
    solution: `Big bottle: $${N(a)} + ${N(d)} = ${N(b)}$ mL. Together: $${N(a)} + ${N(b)} = ${N(t)}$ mL = ${lml(t)}.`,
  }, t, [b, a + d + d, t + 1000], lml, { fields: F_LML });
});

const lengthTwo = generator(3, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const L = ri(r, 2, 6), p = pick(r, [15, 20, 25, 30, 35, 40, 45]), n = ri(r, 2, Math.floor((L * 100) / p) - 1), left = L * 100 - n * p;
    return ask(r, mode, {
      prompt: `${who} has a ${m(L)} rope. ${who} cuts off ${n} pieces, each ${cm(p)} long. How many centimeters of rope are left?`,
      hint: "Change meters to centimeters. Find the length cut off, then subtract.",
      solution: `Cut off: $${n} \\times ${p} = ${n * p}$ cm. ${m(L)} = $${L * 100}$ cm. Left: $${L * 100} - ${n * p} = ${left}$ cm.`,
    }, left, [L * 10 - n * p > 0 ? L * 10 - n * p : left + 10, n * p, L * 100 - p], cm, { unit: "cm" });
  }
  if (k === 1) {
    const T = ri(r, 3, 6) * 1000, a = ri(r, 1, 2) * 1000 + ri(r, 2, 9) * 50, b = ri(r, 4, 18) * 50, left = T - a - b;
    return ask(r, mode, {
      prompt: `A hiking trail is ${kmm(T)} long. ${who} hikes ${kmm(a)} before lunch and ${m(b)} after lunch. How much farther is it to the end of the trail?`,
      hint: `Find how far ${who} has hiked, then subtract from the whole trail.`,
      solution: `Hiked: $${N(a)} + ${N(b)} = ${N(a + b)}$ m. Trail: $${N(T)}$ m. Left: $${N(T)} - ${N(a + b)} = ${N(left)}$ m${left >= 1000 ? ` = ${kmm(left)}` : ""}.`,
    }, left, [a + b, T - a, left + 1000], kmm, { fields: F_KMM });
  }
  const a = ri(r, 90, 160), d = ri(r, 12, 60), b = a + d, t = a + b;
  const [p, q] = names2(r);
  return ask(r, mode, {
    prompt: `${p} is ${cm(a)} tall. ${q} is ${cm(d)} taller than ${p}. What is the total of their heights in meters and centimeters?`,
    hint: `Find ${q}'s height first.`,
    solution: `${q}: $${a} + ${d} = ${b}$ cm. Together: $${a} + ${b} = ${t}$ cm = ${mcm(t)}.`,
  }, t, [b, a + d + d, t + 100], mcm, { fields: F_MCM });
});

const thinkTwo = generator(2, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const pail = ri(r, 4, 9) * 100, half = ri(r, 6, 14) * 100, full = pail + 2 * half, after = pail + half;
    return ask(r, mode, {
      prompt: `A pail full of water has a mass of ${kgg(full)}. ${who} pours out half of the water. Now the pail and the water left have a mass of ${kgg(after)}. What is the mass of the empty pail, in grams?`,
      hint: "The difference between the two masses is the water poured out — half the water.",
      solution: `Half the water: ${kgg(full)} $-$ ${kgg(after)} = $${N(full)} - ${N(after)} = ${N(half)}$ g. The pail with half the water is ${g(after)}, so the pail alone is $${N(after)} - ${N(half)} = ${N(pail)}$ g.`,
    }, pail, [half, after - 2 * half > 0 ? after - 2 * half + 100 : pail + half, full - after - pail > 0 ? full - after - pail : pail + 100, 2 * half], g, { unit: "g" });
  }
  const p = ri(r, 25, 60), n = ri(r, 3, 5), rest = ri(r, 10, 40), L = n * p + rest;
  return ask(r, mode, {
    prompt: `${who} cuts a piece of string that is ${mcm(L)} long into ${n} equal pieces and has ${cm(rest)} left over. How long is each piece, in centimeters?`,
    hint: "Take away the leftover part first. Then share equally.",
    solution: `${mcm(L)} = $${L}$ cm. Without the leftover: $${L} - ${rest} = ${L - rest}$ cm. Each piece: $${L - rest} \\div ${n} = ${p}$ cm.`,
  }, p, [Math.floor(L / n), L - rest, p + rest], cm, { unit: "cm" });
});

export const EX_LENGTH: Chapter = {
  n: 0, key: "length", title: "Metric Length and Measurement Problems",
  question: "How do you measure, convert and compare lengths in meters, centimeters and kilometers, and solve two-step measurement problems?",
  lessons: [
    { id: "L.1", title: "Meters and Centimeters", objective: "Read lengths in meters and centimeters, convert (1 m = 100 cm), compare, add and subtract.", sources: [mToCm, cmToM, tape, compareMcm, addSubMcm] },
    { id: "L.2", title: "Kilometers and Meters", objective: "Convert between kilometers and meters (1 km = 1,000 m), compare distances and solve distance problems.", sources: [kmToM, mToKm, distance, compareKm] },
    { id: "L.3", title: "Choosing Units and Estimating", objective: "Choose cm, m or km to measure, estimate lengths and find how many parts make a length.", sources: [chooseUnit, estimate, pieces] },
    { id: "L.4", title: "Two-Step Measurement Problems", objective: "Solve two-step word problems with length, mass and liquid volume.", sources: [massTwo, volumeTwo, lengthTwo, thinkTwo] },
  ],
};
