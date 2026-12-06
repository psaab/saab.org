// Grade 3, Book A, Chapter A2 — Mental Math and Estimation: mental addition
// and subtraction strategies, rounding to the nearest ten and hundred,
// estimating sums and differences, and a Challenge lesson (mystery-number
// chains, working back from a rounded value, rounding with conditions,
// estimate vs actual, finding the error in an estimate).
// Original problems; numbers, contexts and pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, M, ask, choose, digits, name, numberLinePicture } from "./pictures-booka1";

export const roundTo = (v: number, p: number) => Math.floor(v / p + 0.5) * p;
const placeName = (p: number) => (p === 10 ? "ten" : p === 100 ? "hundred" : "thousand");

// ================================================================ A2.1 Mental addition
const NEAR = [9, 19, 29, 99, 98, 199, 198, 299, 49, 97];
const addNear = generator(NEAR.length, (r, k, mode) => {
  const b = NEAR[k], round = b >= 90 ? Math.round(b / 100) * 100 : Math.ceil(b / 10) * 10, extra = round - b;
  const a = b >= 90 ? ri(r, 120, 899) : ri(r, 21, 79), ans = a + b;
  return ask(r, mode, {
    prompt: `Add mentally: $${N(a)} + ${b} = \\;?$`,
    hint: `$${b}$ is $${round} - ${extra}$. Add $${round}$, then take away $${extra}$.`,
    solution: `$${b} = ${round} - ${extra}$. So $${N(a)} + ${round} = ${N(a + round)}$, then $${N(a + round)} - ${extra} = ${N(ans)}$. (Adding $${round}$ adds ${extra} too many, so we take ${extra} back.)`,
  }, ans, [a + round, a + round + extra, ans - 10, ans + 10]);
});
const add2digit = generator(4, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, 13, 89); b = ri(r, 12, 89); } while (k < 3 ? (a % 10) + (b % 10) < 10 || a + b > 180 : (a % 10) + (b % 10) >= 10);
  if (k === 2) { a = ri(r, 2, 8) * 100 + a; }
  const ans = a + b, tens = b - (b % 10);
  return ask(r, mode, {
    prompt: `Add mentally: $${N(a)} + ${b} = \\;?$`,
    hint: `Add the tens of $${b}$ first, then the ones.`,
    solution: `$${N(a)} + ${tens} = ${N(a + tens)}$, then $${N(a + tens)} + ${b % 10} = ${N(ans)}$.` + ((a % 10) + (b % 10) >= 10 ? ` (The ones make more than ten, so the tens go up by one more.)` : ""),
  }, ans, [ans - 10, ans + 10, a + tens, ans + 1]);
});
const addTens = generator(4, (r, k, mode) => {
  const a = k < 2 ? ri(r, 101, 989) : ri(r, 1010, 8990), b = k % 2 === 0 ? ri(r, 2, 9) * 10 : ri(r, 2, 9) * 100;
  const ans = a + b, p = b < 100 ? 10 : 100;
  return ask(r, mode, {
    prompt: `Add mentally: $${N(a)} + ${N(b)} = \\;?$`,
    hint: `$${N(b)}$ is ${b / p} ${placeName(p)}s. Count on by ${placeName(p)}s.`,
    solution: `$${N(b)}$ is ${b / p} ${placeName(p)}s: $${N(a)} + ${N(b)} = ${N(ans)}$.` + (Math.floor(ans / (p * 10)) !== Math.floor(a / (p * 10)) ? ` The ${placeName(p)}s make more than ten, so the next place goes up.` : ""),
  }, ans, [a + b / 10, a + b * 10, ans - p * 10, ans + p * 10, a + (b % (p * 10))].filter((x) => x !== ans));
});
const addStrategy = generator(4, (r, k) => {
  const b = [98, 99, 197, 49][k], round = b >= 90 ? Math.round(b / 100) * 100 : 50, extra = round - b, a = ri(r, 120, 780);
  return choose(r, {
    prompt: `Which is a quick way to find $${a} + ${b}$ in your head?`,
    solution: `$${b}$ is ${extra} less than $${round}$. Adding $${round}$ adds ${extra} too many, so take ${extra} away: $${a} + ${round} - ${extra} = ${a + b}$.`,
  }, `$${a} + ${round} - ${extra}$`, [`$${a} + ${round} + ${extra}$`, `$${a} - ${round} + ${extra}$`, `$${a} + ${round - 10} - ${extra}$`, `$${a} - ${round} - ${extra}$`]);
});

// ================================================================ A2.2 Mental subtraction
const subNear = generator(NEAR.length, (r, k, mode) => {
  const b = NEAR[k], round = b >= 90 ? Math.round(b / 100) * 100 : Math.ceil(b / 10) * 10, extra = round - b;
  const a = b >= 90 ? ri(r, round + 20, 999) : ri(r, round + 10, 99), ans = a - b;
  return ask(r, mode, {
    prompt: `Subtract mentally: $${N(a)} - ${b} = \\;?$`,
    hint: `$${b}$ is $${round} - ${extra}$. Subtract $${round}$, then add $${extra}$ back.`,
    solution: `Take away $${round}$: $${N(a)} - ${round} = ${N(a - round)}$. That took away ${extra} too many, so add ${extra} back: $${N(a - round)} + ${extra} = ${N(ans)}$.`,
  }, ans, [a - round, a - round - extra, ans + 10, ans - 10]);
});
const sub2digit = generator(4, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, 31, 98); b = ri(r, 12, a - 5); } while (k < 3 ? a % 10 >= b % 10 : a % 10 < b % 10);
  if (k === 2) a += ri(r, 1, 8) * 100;
  const ans = a - b, tens = b - (b % 10);
  const bigSmall = Number(`${Math.floor(a / 10) - Math.floor(b / 10)}${Math.abs((a % 10) - (b % 10))}`);
  return ask(r, mode, {
    prompt: `Subtract mentally: $${N(a)} - ${b} = \\;?$`,
    hint: `Subtract the tens of $${b}$ first, then the ones.`,
    solution: `$${N(a)} - ${tens} = ${N(a - tens)}$, then $${N(a - tens)} - ${b % 10} = ${N(ans)}$.` + (a % 10 < b % 10 ? ` (Careful: you cannot take ${b % 10} from ${a % 10} ones and get ${bigSmall % 10}; subtracting the smaller digit from the bigger one gives ${M(bigSmall)}, which is wrong.)` : ""),
  }, ans, [bigSmall, ans + 10, ans - 10, a - tens]);
});
const subTens = generator(4, (r, k, mode) => {
  const b = k % 2 === 0 ? ri(r, 2, 9) * 10 : ri(r, 2, 9) * 100, a = k < 2 ? ri(r, b + 15, 999) : ri(r, 1010, 9800), ans = a - b, p = b < 100 ? 10 : 100;
  return ask(r, mode, {
    prompt: `Subtract mentally: $${N(a)} - ${N(b)} = \\;?$`,
    hint: `$${N(b)}$ is ${b / p} ${placeName(p)}s. Count back by ${placeName(p)}s.`,
    solution: `Count back ${b / p} ${placeName(p)}s from ${M(a)}: $${N(a)} - ${N(b)} = ${N(ans)}$.`,
  }, ans, [a - b / 10, a + b, ans - p * 10, ans + p * 10].filter((x) => x >= 0));
});
const subStrategy = generator(4, (r, k) => {
  const b = [99, 98, 199, 48][k], round = b >= 90 ? Math.round(b / 100) * 100 : 50, extra = round - b, a = ri(r, round + 50, 980);
  return choose(r, {
    prompt: `Which is a quick way to find $${a} - ${b}$ in your head?`,
    solution: `$${b}$ is ${extra} less than $${round}$. Taking away $${round}$ takes ${extra} too many, so add ${extra} back: $${a} - ${round} + ${extra} = ${a - b}$.`,
  }, `$${a} - ${round} + ${extra}$`, [`$${a} - ${round} - ${extra}$`, `$${a} + ${round} - ${extra}$`, `$${a} - ${round - 10} + ${extra}$`]);
});

// ================================================================ A2.3 Rounding
/** A number to round to the nearest p (10 or 100), sometimes exactly halfway; `big` = 4-digit. */
function toRound(r: Rng, p: number, big: boolean) {
  const base = p === 10 ? (big ? ri(r, 100, 999) : ri(r, 3, 99)) * 10 : (big ? ri(r, 10, 99) : ri(r, 1, 9)) * 100;
  const offs = Array.from({ length: p - 1 }, (_, i) => i + 1).filter((x) => x !== p / 2);
  return base + (r() < 0.2 ? p / 2 : pick(r, offs));
}
const roundLine = generator(4, (r, k, mode) => {
  const p = k < 2 ? 10 : 100, v = toRound(r, p, k % 2 === 1), lo = Math.floor(v / p) * p, hi = lo + p, ans = roundTo(v, p);
  const half = v - lo === p / 2;
  return ask(r, mode, {
    prompt: `Round ${M(v)} to the nearest ${placeName(p)}. Use the number line.`,
    image: numberLinePicture(lo, hi, 10, v),
    hint: `${M(v)} is between ${M(lo)} and ${M(hi)}. Which is it closer to? The middle is ${M(lo + p / 2)}.`,
    solution: half
      ? `${M(v)} is exactly halfway between ${M(lo)} and ${M(hi)}. When a number is halfway, we round up: ${M(ans)}.`
      : `${M(v)} is between ${M(lo)} and ${M(hi)}, and the halfway point is ${M(lo + p / 2)}. ${M(v)} is ${v > lo + p / 2 ? "after" : "before"} it, so it is closer to ${M(ans)}.`,
  }, ans, [ans === lo ? hi : lo, roundTo(v, p === 10 ? 100 : 1000), v - (v % p), lo - p]);
});
const roundPlain = generator(4, (r, k, mode) => {
  const p = k % 2 === 0 ? 10 : 100, v = toRound(r, p, true), ans = roundTo(v, p), lo = Math.floor(v / p) * p;
  const d = digits(v), look = d[d.length - (p === 10 ? 1 : 2)];
  return ask(r, mode, {
    prompt: `Round ${M(v)} to the nearest ${placeName(p)}.`,
    hint: `Look at the ${p === 10 ? "ones" : "tens"} digit. $5$ or more: round up. Less than $5$: round down.`,
    solution: `${M(v)} is between ${M(lo)} and ${M(lo + p)}. The ${p === 10 ? "ones" : "tens"} digit is ${look}, ${look >= 5 ? "5 or more, so round up" : "less than 5, so round down"}: ${M(ans)}.`,
  }, ans, [ans === lo ? lo + p : lo, roundTo(v, p === 10 ? 100 : 10), roundTo(v, 1000), ans + p]);
});
const whichRounds = generator(4, (r, k, mode) => {
  const p = k < 2 ? 100 : 10, target = p === 100 ? ri(r, 2, 9) * 100 + (k === 1 ? ri(r, 1, 8) * 1000 : 0) : ri(r, 11, 99) * 10 + (k === 3 ? ri(r, 1, 8) * 1000 : 0);
  const ans = ri(r, target - p / 2, target + p / 2 - 1);
  const wrong = shuffle(r, [target + p / 2, target - p / 2 - 1, target + p / 2 + ri(r, 1, p / 2 - 1), target - p - ri(r, 0, p / 2 - 1), target + p * 10 - ri(r, 0, 4)]).slice(0, 3);
  return ask(r, mode, {
    prompt: `Which number rounds to ${M(target)} when rounded to the nearest ${placeName(p)}?`,
    hint: `Numbers from ${M(target - p / 2)} up to ${M(target + p / 2 - 1)} round to ${M(target)}.`,
    solution: `${M(ans)} rounds to ${M(target)}. The numbers that round to ${M(target)} go from ${M(target - p / 2)} to ${M(target + p / 2 - 1)}; ${M(target + p / 2)} already rounds up to ${M(target + p)}.`,
  }, ans, wrong, { orig: "mc" });
});

// ================================================================ A2.4 Estimation
const estimate = generator(6, (r, k, mode) => {
  const add = k % 2 === 0, big = k >= 2, p = k >= 4 ? 10 : 100;
  let a: number, b: number;
  do {
    a = p === 10 ? ri(r, 21, 98) : big ? ri(r, 1050, 6950) : ri(r, 120, 890);
    b = p === 10 ? ri(r, 12, 89) : big ? ri(r, 1050, 2950) : ri(r, 110, 690);
    if (!add && b > a) [a, b] = [b, a];
  } while (a % (p / 10 * 10) === 0 || roundTo(a, p) === roundTo(b, p) || a % p === p / 2 || b % p === p / 2);
  const ra = roundTo(a, p), rb = roundTo(b, p), ans = add ? ra + rb : ra - rb, exact = add ? a + b : a - b;
  const op = add ? "+" : "-", ctx = add ? "sum" : "difference";
  return ask(r, mode, {
    prompt: `Estimate the ${ctx} by rounding each number to the nearest ${placeName(p)}: $${N(a)} ${op} ${N(b)}$`,
    hint: "Round each number first, then add or subtract the rounded numbers.",
    solution: `$${N(a)}$ rounds to $${N(ra)}$ and $${N(b)}$ rounds to $${N(rb)}$. $${N(ra)} ${op} ${N(rb)} = ${N(ans)}$. (The exact ${ctx} is $${N(exact)}$, which is close to the estimate.)`,
  }, ans, [exact, roundTo(exact, p) === ans ? ans + p : roundTo(exact, p), add ? Math.floor(a / p) * p + Math.floor(b / p) * p : Math.floor(a / p) * p - Math.floor(b / p) * p, add ? ans + p : ans - p].filter((x) => x >= 0));
});
const frontEnd = generator(4, (r, k, mode) => {
  const add = k !== 3, big = k >= 1;
  let a = big ? ri(r, 1100, 6999) : ri(r, 110, 699), b = big ? ri(r, 1100, 2999) : ri(r, 110, 299);
  if (!add && b > a) [a, b] = [b, a];
  const p = big ? 1000 : 100, fa = Math.floor(a / p) * p, fb = Math.floor(b / p) * p, ans = add ? fa + fb : fa - fb, op = add ? "+" : "-";
  return ask(r, mode, {
    prompt: `Use front-end estimation to estimate $${N(a)} ${op} ${N(b)}$.`,
    hint: `Keep only the front digit of each number (the ${placeName(p)}s) and make the other digits zeros.`,
    solution: `Front digits only: $${N(a)} \\to ${N(fa)}$ and $${N(b)} \\to ${N(fb)}$. $${N(fa)} ${op} ${N(fb)} = ${N(ans)}$. (Front-end estimation does not round: ${M(a)} becomes ${M(fa)} even if it is closer to ${M(fa + p)}.)`,
  }, ans, [add ? roundTo(a, p) + roundTo(b, p) : roundTo(a, p) - roundTo(b, p), add ? a + b : a - b, add ? ans + p : ans - p, ans + 2 * p].filter((x) => x >= 0));
});
const reasonable = generator(4, (r, k) => {
  const add = k % 2 === 0, slip = k >= 2;
  let a: number, b: number;
  do { a = ri(r, 210, 790); b = ri(r, 110, 490); } while (a % 100 === 50 || b % 100 === 50);
  if (!add && b > a) [a, b] = [b, a];
  const exact = add ? a + b : a - b, est = add ? roundTo(a, 100) + roundTo(b, 100) : roundTo(a, 100) - roundTo(b, 100);
  const shown = slip ? exact + pick(r, [300, 400]) * (exact > 450 && r() < 0.5 ? -1 : 1) : exact, who = name(r), op = add ? "+" : "-";
  const yes = `Yes: the estimate is $${est}$, which is close to $${shown}$.`, small = `No: the estimate is $${est}$, so $${shown}$ is too small.`, big = `No: the estimate is $${est}$, so $${shown}$ is too big.`;
  return choose(r, {
    prompt: `${who} worked out $${a} ${op} ${b} = ${shown}$. Use rounding to the nearest hundred to check. Is the answer reasonable?`,
    hint: "Round both numbers to the nearest hundred and compare the estimate with the answer.",
    solution: `Estimate: $${roundTo(a, 100)} ${op} ${roundTo(b, 100)} = ${est}$. ${slip ? `$${shown}$ is far from $${est}$, so it is not reasonable. The exact answer is $${exact}$.` : `$${shown}$ is close to $${est}$, so it is reasonable.`}`,
  }, !slip ? yes : shown > exact ? big : small, [yes, small, big, `Yes: any ${shown >= 100 ? "3-digit" : "2-digit"} answer is reasonable.`]);
});

// ================================================================ A2.C Challenge
const mysteryChain = generator(4, (r, k, mode) => {
  const ops: [string, number][] = [];
  let v = ri(r, 120, 480);
  const start = v, steps = k < 2 ? 2 : 3;
  const pool: [string, number][] = [["+", 99], ["-", 99], ["+", 98], ["-", 49], ["+", 199], ["-", 198], ["+", 51], ["-", 101], ["+", 39], ["-", 29], ["+", 201], ["-", 61]];
  for (const [op, n] of shuffle(r, pool)) {
    if (ops.length === steps) break;
    const w = op === "+" ? v + n : v - n;
    if (w < 10 || w > 999) continue;
    ops.push([op, n]); v = w;
  }
  const say = ([op, n]: [string, number]) => (op === "+" ? `add $${n}$` : `subtract $${n}$`);
  const trail: string[] = []; let x = start;
  for (const [op, n] of ops) { const y = op === "+" ? x + n : x - n; trail.push(`$${x} ${op} ${n} = ${y}$`); x = y; }
  const forgot = ops.reduce((acc, [op, n]) => (op === "+" ? acc + Math.round(n / 10) * 10 : acc - Math.round(n / 10) * 10), start);
  return ask(r, mode, {
    prompt: `Mystery number! Start with $${start}$, ${ops.map(say).join(", then ")}. What number do you end with? Use mental math.`,
    hint: "Numbers like 99, 49 or 201 are close to a round number: use the round number, then fix it.",
    solution: `${trail.join(", ")}. The mystery number is ${M(v)}.`,
  }, v, [forgot, v + 10, v - 2, v + 2]);
});
const reverseRound = generator(4, (r, k, mode) => {
  const add = k < 2, least = k % 2 === 0, p = pick(r, [10, 100]), n = p === 100 ? ri(r, 11, 89) : ri(r, 3, 9);
  const target = p === 100 ? ri(r, 4, 9) * 100 : ri(r, 20, 99) * 10;
  const fits = (x: number) => roundTo(add ? x + n : x - n, p) === target;
  const all: number[] = []; for (let x = 0; x <= 2000; x++) if (fits(x)) all.push(x);
  const ans = least ? all[0] : all[all.length - 1], who = name(r);
  const lo = target - p / 2, hi = target + p / 2 - 1;
  return ask(r, mode, {
    prompt: `${who} thinks of a whole number. ${add ? `After adding $${n}$` : `After subtracting $${n}$`}, the answer rounded to the nearest ${placeName(p)} is ${M(target)}. What is the ${least ? "least" : "greatest"} number ${who} could be thinking of?`,
    hint: `First find the ${least ? "least" : "greatest"} number that rounds to ${M(target)}. Then undo the ${add ? "adding" : "subtracting"}.`,
    solution: `Numbers from ${M(lo)} to ${M(hi)} round to ${M(target)}. The ${least ? "least" : "greatest"} is ${M(least ? lo : hi)}. Undo the ${add ? `adding: $${N(least ? lo : hi)} - ${n}` : `subtracting: $${N(least ? lo : hi)} + ${n}`} = ${N(ans)}$.`,
  }, ans, [add ? target - n : target + n, least ? lo : hi, add ? (least ? lo : hi) + n : (least ? lo : hi) - n, least ? ans - 1 : ans + 1]);
});
const roundCond = generator(4, (r, k, mode) => {
  const p = pick(r, [10, 100]), target = p === 100 ? ri(r, 2, 9) * 100 : ri(r, 15, 98) * 10, greatest = r() < 0.5;
  const conds: [string, string, string, (x: number) => boolean][] = [
    ["even ", "", "even", (x) => x % 2 === 0], ["odd ", "", "odd", (x) => x % 2 === 1],
    ["", " with all its digits different", "has all its digits different", (x) => new Set(String(x)).size === String(x).length],
    ["", " whose digits add up to an even number", "has digits that add up to an even number", (x) => digits(x).reduce((a, b) => a + b, 0) % 2 === 0],
  ];
  const [pre, post, desc, ok] = conds[k];
  const fit: number[] = [];
  for (let x = 100; x <= 999; x++) if (roundTo(x, p) === target && ok(x)) fit.push(x);
  const ans = greatest ? fit[fit.length - 1] : fit[0];
  const all = Array.from({ length: p }, (_, i) => target - p / 2 + i);
  return ask(r, mode, {
    prompt: `What is the ${greatest ? "greatest" : "least"} ${pre}3-digit number${post} that rounds to ${M(target)} when rounded to the nearest ${placeName(p)}?`,
    hint: `First write the ${greatest ? "greatest" : "least"} number that rounds to ${M(target)}. Then move ${greatest ? "down" : "up"} until the condition is true.`,
    solution: `The numbers that round to ${M(target)} go from ${M(all[0])} to ${M(all[all.length - 1])}. Starting from ${M(greatest ? all[all.length - 1] : all[0])} and moving ${greatest ? "down" : "up"}, the first one that ${desc.startsWith("has") ? desc : `is ${desc}`} is ${M(ans)}.`,
  }, ans, [greatest ? target + p / 2 : target - p / 2 - 1, greatest ? all[all.length - 1] : all[0], greatest ? target + p / 2 + (ok(target + p / 2) ? 0 : 1) : target - p / 2 - 2, greatest ? fit[fit.length - 2] : fit[1]].filter((x) => x !== undefined && x !== ans));
});
const TRIPS: [string, string, string][] = [
  ["A bus trip has three parts", "km", "How far is the whole trip"],
  ["A school collected cans on three days", "cans", "How many cans in all"],
  ["A bakery sold loaves in three weeks", "loaves", "How many loaves in all"],
  ["Three classes read pages over the holiday", "pages", "How many pages in all"],
];
const estimateGap = generator(4, (r, k, mode) => {
  const [ctx, unit] = TRIPS[k];
  let xs: number[];
  do xs = [ri(r, 110, 690), ri(r, 110, 690), ri(r, 110, 690)]; while (xs.some((x) => x % 100 === 50 || x % 100 === 0) || Math.abs(xs.reduce((s, x) => s + roundTo(x, 100) - x, 0)) < 20);
  const est = xs.reduce((s, x) => s + roundTo(x, 100), 0), act = xs.reduce((s, x) => s + x, 0), ans = Math.abs(est - act);
  return ask(r, mode, {
    prompt: `${ctx}: $${xs.join(`$ ${unit}, $`)}$ ${unit}. ${name(r)} estimates the total by rounding each number to the nearest hundred. How far is the estimate from the exact total?`,
    hint: "Find the estimate and the exact total, then subtract the smaller from the greater.",
    solution: `Estimate: $${xs.map((x) => roundTo(x, 100)).join(" + ")} = ${N(est)}$. Exact: $${xs.join(" + ")} = ${N(act)}$. The difference is $${N(Math.max(est, act))} - ${N(Math.min(est, act))} = ${ans}$ ${unit}.`,
  }, ans, [est, act, ans + 10, Math.abs(est - roundTo(act, 100)) || ans + 100], { unit });
});
const findError = generator(4, (r, k) => {
  let a: number, b: number;
  do { a = ri(r, 1100, 6900); b = ri(r, 1100, 2900); } while (a % 100 === 50 || b % 100 === 50 || a % 100 === 0 || b % 100 === 0);
  const add = k % 2 === 0, op = add ? "+" : "-", who = name(r);
  if (!add && b > a) [a, b] = [b, a];
  const ra = roundTo(a, 100), rb = roundTo(b, 100), right = add ? ra + rb : ra - rb;
  let wa = ra, wb = rb, why: string;
  if (k < 2) {
    // rounded one number the wrong way
    if (roundTo(a, 100) !== Math.floor(a / 100) * 100) { wa = Math.floor(a / 100) * 100; why = `rounded $${N(a)}$ down to $${N(wa)}$; it should round up to $${N(ra)}$`; }
    else { wa = ra + 100; why = `rounded $${N(a)}$ up to $${N(wa)}$; it should round down to $${N(ra)}$`; }
  } else {
    wa = roundTo(a, 1000); wb = roundTo(b, 1000);
    why = `rounded to the nearest thousand, not the nearest hundred`;
  }
  const wrongEst = add ? wa + wb : wa - wb;
  if (wrongEst === right) { wa = ra; wb = rb + 100; why = `rounded $${N(b)}$ to $${N(wb)}$; it should be $${N(rb)}$`; }
  const shownEst = add ? wa + wb : wa - wb;
  return choose(r, {
    prompt: `${who} estimated $${N(a)} ${op} ${N(b)}$ by rounding to the nearest hundred and wrote:\n$${N(wa)} ${op} ${N(wb)} = ${N(shownEst)}$\nWhat went wrong?`,
    hint: "Round each number to the nearest hundred yourself and compare.",
    solution: `$${N(a)} \\to ${N(ra)}$ and $${N(b)} \\to ${N(rb)}$, so the estimate should be $${N(ra)} ${op} ${N(rb)} = ${N(right)}$. ${who} ${why}.`,
  }, `${who} ${why}. The estimate should be $${N(right)}$.`, [
    `Nothing: the estimate $${N(shownEst)}$ is right.`,
    `${who} should have used the exact answer, $${N(add ? a + b : a - b)}$.`,
    `${who} should have ${add ? "subtracted" : "added"}: the estimate should be $${N(add ? Math.abs(ra - rb) : ra + rb)}$.`,
  ]);
});

export const A2: Chapter = {
  n: 0, key: "a2", title: "Mental Math and Estimation", question: "How can you add and subtract in your head, and how do you estimate?",
  lessons: [
    { id: "A2.1", title: "Mental Addition", objective: "Add mentally by adding tens then ones and by adding a round number and adjusting.", sources: [addNear, add2digit, addTens, addStrategy] },
    { id: "A2.2", title: "Mental Subtraction", objective: "Subtract mentally by subtracting tens then ones and by subtracting a round number and adjusting.", sources: [subNear, sub2digit, subTens, subStrategy] },
    { id: "A2.3", title: "Rounding Numbers", objective: "Round numbers to the nearest ten and hundred using a number line and place value.", sources: [roundLine, roundPlain, whichRounds] },
    { id: "A2.4", title: "Estimating Sums and Differences", objective: "Estimate by rounding and by front-end estimation, and use estimates to check answers.", sources: [estimate, frontEnd, reasonable] },
    { id: "A2.C", title: "Challenge", objective: "Chain mental steps, work backward from rounded values and find errors in estimates.", sources: [mysteryChain, reverseRound, roundCond, estimateGap, findError] },
  ],
};
