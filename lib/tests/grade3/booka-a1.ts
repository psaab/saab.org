// Grade 3, Book A, Chapter A1 — Numbers to 10,000: counting, place value,
// comparing and ordering, patterns, and a Challenge lesson (enrichment-level
// thinking: digit clues, digit cards, growing patterns, spotting errors).
// Original problems; numbers, contexts and pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, Nt, M, ask, choose, digits, sum, words, PLACES, PLACE_VALUE, baseTenPicture, name } from "./pictures-booka1";

const join = (xs: (number | string)[]) => xs.map((x) => typeof x === "number" ? N(x) : x).join("\\quad ");
const seq = (xs: (number | null)[]) => `$${join(xs.map((x) => x === null ? "\\underline{\\quad\\quad}" : x))}$`;
const stepWord = (s: number) => s === 1 ? "1s" : `${Nt(s)}s`;

// ================================================================ A1.1 Counting
const STEPS = [1, 10, 100, 1000];
/** Start for a run of 5 terms with step s that usually crosses the next bigger place (e.g. 3,970 … 4,010). */
function runStart(r: Rng, s: number, back: boolean) {
  if (s === 1000 || r() < 0.25) return back ? ri(r, 1000 + 4 * s, 9999) : ri(r, 1000, 9999 - 4 * s);
  const big = s * 10, C = big * ri(r, Math.ceil((1000 + 4 * s) / big), Math.floor((9999 - 4 * s) / big));
  const sub = s > 1 ? ri(r, 0, s - 1) : 0;
  return back ? C + ri(r, 1, 3) * s - sub : C - ri(r, 1, 3) * s + sub;
}
const countOn = generator(4, (r, k, mode) => {
  const s = STEPS[k], start = runStart(r, s, false), t = [0, 1, 2, 3, 4].map((i) => start + i * s);
  const gap = ri(r, 2, 4), ans = t[gap], prev = t[gap - 1];
  const shown = t.map((x, i) => (i === gap ? null : x));
  const crossed = Math.floor(ans / (s * 10)) !== Math.floor(prev / (s * 10));
  return ask(r, mode, {
    prompt: `Count on by ${stepWord(s)}. What is the missing number?\n${seq(shown)}`,
    hint: `Each number is ${N(s)} more than the one before it.`,
    solution: `The numbers go up by ${M(s)} each time: $${N(prev)} + ${N(s)} = ${N(ans)}$.` + (crossed && s < 1000 ? ` Ten ${PLACES[STEPS.indexOf(s)]} make one ${PLACES[STEPS.indexOf(s) + 1].slice(0, -1)}, so the ${PLACES[STEPS.indexOf(s) + 1]} digit goes up too.` : ""),
  }, ans, [prev + s * 10, s > 1 ? prev + s / 10 : prev + 10, prev - s, crossed ? ans - s * 10 : ans + s]);
});
const countBack = generator(4, (r, k, mode) => {
  const s = STEPS[k], start = runStart(r, s, true), t = [0, 1, 2, 3, 4].map((i) => start - i * s);
  const gap = ri(r, 2, 4), ans = t[gap], prev = t[gap - 1];
  const crossed = Math.floor(ans / (s * 10)) !== Math.floor(prev / (s * 10));
  return ask(r, mode, {
    prompt: `Count back by ${stepWord(s)}. What is the missing number?\n${seq(t.map((x, i) => (i === gap ? null : x)))}`,
    hint: `Each number is ${N(s)} less than the one before it.`,
    solution: `The numbers go down by ${M(s)} each time: $${N(prev)} - ${N(s)} = ${N(ans)}$.` + (crossed && s < 1000 ? ` We go back past a ${PLACES[STEPS.indexOf(s) + 1].slice(0, -1)}, so that digit goes down by 1.` : ""),
  }, ans, [prev + s, prev - s * 10, s > 1 ? prev - s / 10 : prev - 10, crossed ? ans + s * 10 : ans - s]);
});
const blocks = generator(4, (r, k, mode) => {
  const d = [ri(r, 1, 9), ri(r, 1, 9), ri(r, 1, 9), ri(r, 1, 9)];
  if (k > 0) d[k] = 0; // k=1: no hundreds, 2: no tens, 3: no ones
  const [th, h, t, o] = d, v = th * 1000 + h * 100 + t * 10 + o;
  const squash = Number(d.filter((x) => x).join(""));
  return ask(r, mode, {
    prompt: "What number do the base-ten blocks show?",
    image: baseTenPicture(th, h, t, o),
    hint: "Count the thousands cubes, the hundreds flats, the tens rods and the ones.",
    solution: `There are ${th} thousands, ${h} hundreds, ${t} tens and ${o} ones: $${N(th * 1000)} + ${h * 100} + ${t * 10} + ${o} = ${N(v)}$.` + (k > 0 ? ` There are no ${PLACES[3 - k]}, so we write $0$ in the ${PLACES[3 - k]} place (not ${M(squash)}).` : ""),
  }, v, [squash, Number(`${o}${t}${h}${th}`), th * 1000 + t * 100 + h * 10 + o, v + 1000]);
});

// ================================================================ A1.2 Place value
const fourDistinct = (r: Rng) => { const ds = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4); return ds; };
const digitValue = generator(4, (r, k, mode) => {
  const ds = fourDistinct(r), v = Number(ds.join("")), p = ri(r, 0, 3), dig = ds[3 - p];
  if (k === 0 || k === 2) {
    if (k === 2) return choose(r, {
      prompt: `In ${M(v)}, what does the digit $${dig}$ stand for?`,
      solution: `The digit $${dig}$ is in the ${PLACES[p]} place, so it stands for ${dig} ${PLACES[p]} $= ${N(dig * PLACE_VALUE[p])}$.`,
    }, `$${dig}$ ${PLACES[p]}`, PLACES.filter((_, i) => i !== p).map((pl) => `$${dig}$ ${pl}`));
    return ask(r, mode, {
      prompt: `What is the value of the digit $${dig}$ in ${M(v)}?`,
      hint: "Find the place of the digit: thousands, hundreds, tens or ones.",
      solution: `$${dig}$ is in the ${PLACES[p]} place, so its value is $${dig} \\times ${N(PLACE_VALUE[p])} = ${N(dig * PLACE_VALUE[p])}$. (The digit is ${dig}; its value depends on its place.)`,
    }, dig * PLACE_VALUE[p], [0, 1, 2, 3].filter((i) => i !== p).map((i) => dig * PLACE_VALUE[i]), { orig: "mc" });
  }
  if (k === 1) {
    return ask(r, mode, {
      prompt: `Which digit is in the ${PLACES[p]} place in ${M(v)}?`,
      solution: `From the right: ones, tens, hundreds, thousands. In ${M(v)} the ${PLACES[p]} digit is $${dig}$, worth $${N(dig * PLACE_VALUE[p])}$.`,
    }, dig, [ds[p], ...ds.filter((x) => x !== dig)]);
  }
  const hundreds = ri(r, 11, 99), w = hundreds * 100;
  return ask(r, mode, {
    prompt: `${M(w)} is how many hundreds in all?`,
    hint: "$10$ hundreds make $1$ thousand.",
    solution: `${M(w)} is ${Math.floor(hundreds / 10)} thousands ${hundreds % 10} hundreds. Each thousand is $10$ hundreds, so that is $${Math.floor(hundreds / 10) * 10} + ${hundreds % 10} = ${hundreds}$ hundreds. (The hundreds digit alone, ${hundreds % 10}, is only the hundreds left over.)`,
  }, hundreds, [hundreds % 10, w / 10, Math.floor(hundreds / 10)]);
});
const expanded = generator(4, (r, k, mode) => {
  const ds = [ri(r, 1, 9), ri(r, 0, 9), ri(r, 0, 9), ri(r, 1, 9)];
  if (r() < 0.6) ds[ri(r, 1, 2)] = 0;
  const v = Number(ds.join("")), parts = ds.map((d, i) => d * PLACE_VALUE[3 - i]).filter((x) => x);
  const exp = parts.map(N).join(" + ");
  if (k === 0) {
    return ask(r, mode, {
      prompt: `Write as a number: $${exp}$`,
      solution: `${ds.map((d, i) => `${d} ${PLACES[3 - i]}`).join(", ")}: the number is ${M(v)}.` + (ds.includes(0) ? " Write $0$ for each missing place." : ""),
    }, v, [Number(ds.filter((x) => x).join("")), Number(ds.join("")) * 10, ds[0] * 1000 + Number(ds.slice(1).filter((x) => x).join("") || "0")]);
  }
  if (k === 1) {
    const all = ds.map((d, i) => d * PLACE_VALUE[3 - i]);
    const wrong1 = ds.map((d, i) => d * PLACE_VALUE[Math.max(0, 2 - i)]).filter((x) => x).map(N).join(" + ");
    const wrong2 = ds.filter((d) => d).map(String).join(" + ");
    const sw = [...all]; [sw[1], sw[2]] = [ds[2] * 100, ds[1] * 10];
    const wrong3 = sw.filter((x) => x).map(N).join(" + ");
    return choose(r, {
      prompt: `Which is the expanded form of ${M(v)}?`,
      solution: `${M(v)} has ${ds.map((d, i) => `${d} ${PLACES[3 - i]}`).join(", ")}, so ${M(v)} $= ${exp}$.`,
    }, `$${exp}$`, [`$${wrong1}$`, `$${wrong3}$`, `$${wrong2}$`, `$${all.map((x) => N(x * 10)).filter((x) => x !== "0").join(" + ")}$`]);
  }
  if (k === 2) {
    const nz = ds.map((d, i) => i).filter((i) => ds[i] && i > 0), miss = pick(r, nz.length ? nz : [3]);
    const shown = ds.map((d, i) => (i === miss ? "\\underline{\\quad\\quad}" : d ? N(d * PLACE_VALUE[3 - i]) : "")).filter((x) => x).join(" + ");
    const ans = ds[miss] * PLACE_VALUE[3 - miss];
    return ask(r, mode, {
      prompt: `Fill in the blank: $${N(v)} = ${shown}$`,
      solution: `The ${PLACES[3 - miss]} digit of ${M(v)} is $${ds[miss]}$, so the missing part is ${ds[miss]} ${PLACES[3 - miss]} $= ${N(ans)}$.`,
    }, ans, [ds[miss], ans * 10, ans / 10]);
  }
  // regrouped place-value names: e.g. 4 thousands 13 hundreds 6 tens 2 ones
  const th = ri(r, 1, 7), h = ri(r, 10, 19), t = ri(r, 0, 9), o = ri(r, 1, 9), w = th * 1000 + h * 100 + t * 10 + o;
  return ask(r, mode, {
    prompt: `What number is ${th} thousands, ${h} hundreds, ${t} tens and ${o} ones?`,
    hint: "$10$ hundreds make $1$ thousand.",
    solution: `${h} hundreds is $${N(h * 100)}$ = 1 thousand and ${h - 10} hundreds. So the number is $${N(th * 1000)} + ${N(h * 100)} + ${t * 10} + ${o} = ${N(w)}$.`,
  }, w, [Number(`${th}${h}${t}${o}`), th * 1000 + (h - 10) * 100 + t * 10 + o, w + 1000]);
});
const wordsQ = generator(3, (r, k, mode) => {
  const ds = [ri(r, 1, 9), ri(r, 0, 9), ri(r, 0, 9), ri(r, 1, 9)];
  if (r() < 0.5) ds[ri(r, 1, 2)] = 0;
  const v = Number(ds.join("")), w = words(v);
  if (k === 0) {
    const noZero = Number(ds.filter((x) => x).join(""));
    return ask(r, mode, {
      prompt: `Write the number in numerals: ${w}.`,
      solution: `"${w.split(", ")[0]}" is $${N(ds[0] * 1000)}$, and "${w.split(", ")[1]}" is $${v % 1000}$. Together: ${M(v)}.` + (v % 1000 < 100 ? " The hundreds place is empty, so it gets a $0$." : ""),
    }, v, [noZero, ds[0] * 10000 + (v % 1000), Number(`${ds[0]}${v % 1000}0`), v + 1000 * (ds[0] < 9 ? 1 : -1)]);
  }
  if (k === 1) {
    const swap = Number(`${ds[0]}${ds[2]}${ds[1]}${ds[3]}`), other = [swap, v + 100 * (ds[1] < 9 ? 1 : -1), Number(`${ds[0]}${ds[1]}${ds[3]}${ds[2]}`), Number(`${ds[1] || 1}${ds[0]}${ds[2]}${ds[3]}`), v + 10, v + 1000 * (ds[0] < 9 ? 1 : -1)];
    return choose(r, {
      prompt: `How do you write ${M(v)} in words?`,
      solution: `${M(v)} is ${ds[0]} thousands and $${v % 1000}$: "${w}".`,
    }, w, other.filter((x) => x !== v && x >= 1000).map(words));
  }
  const near = [Number(`${ds[0]}${ds[2]}${ds[1]}${ds[3]}`), Number(ds.filter((x) => x).join("")), ds[0] * 1000 + ds[3] * 100 + ds[2] * 10 + ds[1], v + 10, v - 1];
  return ask(r, mode, {
    prompt: `Which number is ${w}?`,
    solution: `${w} $= ${N(ds[0] * 1000)} + ${v % 1000} = ${N(v)}$.`,
  }, v, near, { orig: "mc" });
});

// ================================================================ A1.3 Comparing and ordering
/** Four-digit numbers that share their leading digits so the comparison needs care. */
function similar(r: Rng, n: number): number[] {
  const out = new Set<number>(), base = ri(r, 1, 9) * 1000 + ri(r, 0, 9) * 100;
  while (out.size < n) {
    const kind = ri(r, 0, 2);
    const x = kind === 0 ? base + ri(r, 0, 99) : kind === 1 ? base + 1000 * ri(r, -1, 1) + ri(r, 0, 99) : base + 100 * ri(r, -2, 2) + ri(r, 0, 99);
    if (x >= 1000 && x <= 9999) out.add(x);
  }
  return [...out];
}
const firstDiff = (a: number, b: number) => { const x = digits(a), y = digits(b); const i = x.findIndex((d, j) => d !== y[j]); return i < 0 ? -1 : i; };
const compareSign = generator(3, (r, k) => {
  let [a, b] = similar(r, 2);
  if (k === 2) {
    // swapped digits: 4,627 vs 4,672
    const ds = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4);
    a = Number(ds.join("")); const i = ri(r, 1, 2); [ds[i], ds[i + 1]] = [ds[i + 1], ds[i]]; b = Number(ds.join(""));
  }
  const i = firstDiff(a, b), sign = a > b ? ">" : "<";
  return choose(r, {
    prompt: `Which sign makes this true? $${N(a)} \\;\\square\\; ${N(b)}$`,
    hint: "Compare the digits from the left: thousands first, then hundreds, then tens, then ones.",
    solution: `The digits are the same until the ${PLACES[3 - i]} place, where $${digits(a)[i]} ${sign} ${digits(b)[i]}$. So $${N(a)} ${sign} ${N(b)}$. (The first place where the digits differ decides; the ones digits do not.)`,
  }, `$${sign}$`, [`$${sign === ">" ? "<" : ">"}$`, "$=$"]);
});
const extreme = generator(4, (r, k, mode) => {
  const xs = similar(r, 4), sorted = [...xs].sort((a, b) => b - a);
  const which = ["greatest", "least", "second greatest", "second least"][k], ans = [sorted[0], sorted[3], sorted[1], sorted[2]][k];
  return ask(r, mode, {
    prompt: `Which number is the ${which}?\n$${join(xs)}$`,
    hint: "Compare thousands first. If they are the same, compare hundreds, and so on.",
    solution: `From greatest to least: $${join(sorted)}$. The ${which} is ${M(ans)}.`,
  }, ans, sorted.filter((x) => x !== ans), { orig: "mc" });
});
const order = generator(2, (r, k) => {
  const xs = similar(r, 4), up = [...xs].sort((a, b) => a - b), want = k === 0 ? up : [...up].reverse();
  const byOnes = [...xs].sort((a, b) => (k === 0 ? 1 : -1) * ((a % 100) - (b % 100)) || a - b);
  const others = [[...want].reverse(), byOnes, [want[1], want[0], want[2], want[3]], [want[0], want[2], want[1], want[3]], [want[0], want[1], want[3], want[2]]];
  return choose(r, {
    prompt: `Order the numbers from ${k === 0 ? "least to greatest" : "greatest to least"}: $${join(shuffle(r, xs))}$`,
    hint: "Line the numbers up by place value and compare from the left.",
    solution: `Compare from the thousands place down. ${k === 0 ? "Least to greatest" : "Greatest to least"}: $${join(want)}$.`,
  }, `$${join(want)}$`, others.map((o) => `$${join(o)}$`));
});
const between = generator(3, (r, k, mode) => {
  const lo = ri(r, 1, 9) * 1000 + ri(r, 0, 8) * 100 + ri(r, 0, 9) * 10, hi = lo + [100, 50, 1000][k];
  const ans = ri(r, lo + 1, hi - 1);
  const ds = digits(ans);
  const wrong = [hi + ri(r, 1, 40), lo - ri(r, 1, 40), Number(`${ds[0]}${ds[2]}${ds[1]}${ds[3]}`), ans + 1000, ans - 1000].filter((x) => x <= lo || x >= hi);
  return ask(r, mode, {
    prompt: `Which number is greater than ${M(lo)} but less than ${M(hi)}?`,
    solution: `${M(ans)} is more than ${M(lo)} and less than ${M(hi)}. Check the other numbers by comparing digits from the left: each is either at most ${M(lo)} or at least ${M(hi)}.`,
  }, ans, wrong.filter((x) => x >= 0), { orig: "mc" });
});

// ================================================================ A1.4 Patterns, more and less
const moreLess = generator(8, (r, k, mode) => {
  const p = k % 4, more = k < 4, s = PLACE_VALUE[p];
  let v = ri(r, 1100, 8900);
  // make the next place change often (e.g. 3,958 + 100)
  if (r() < 0.6 && p < 3) { const ds = digits(v); ds[3 - p] = more ? 9 : 0; v = Number(ds.join("")); if (v < 1000) v += 1000; }
  const ans = more ? v + s : v - s, ds = digits(v);
  const noCarry = Number(ds.map((d, i) => (i === 3 - p ? (d + (more ? 1 : 9)) % 10 : d)).join(""));
  return ask(r, mode, {
    prompt: `What is ${M(s)} ${more ? "more" : "less"} than ${M(v)}?`,
    hint: `${more ? "Add" : "Subtract"} ${M(s)}: the ${PLACES[p]} digit changes${p < 3 ? ", and maybe the place to its left" : ""}.`,
    solution: `$${N(v)} ${more ? "+" : "-"} ${N(s)} = ${N(ans)}$.` + (noCarry !== ans ? ` The ${PLACES[p]} digit is ${ds[3 - p]}, so ${more ? "adding" : "taking away"} one ${PLACES[p].slice(0, -1)} ${more ? "makes ten" : "needs regrouping"}: the ${PLACES[p + 1]} digit changes too (not ${M(noCarry)}).` : ""),
  }, ans, [noCarry, more ? v - s : v + s, more ? v + s * 10 : v - s * 10, p > 0 ? (more ? v + s / 10 : v - s / 10) : v + 100]);
});
const RULES = [10, 20, 50, 100, 200, 250, 500, 1000, 30, 300];
const patternMissing = generator(RULES.length, (r, k, mode) => {
  const s = RULES[k] * (r() < 0.5 ? 1 : -1), len = 6;
  const start = s > 0 ? ri(r, 1000, 9999 - len * s) : ri(r, 1000 - (len - 1) * s, 9999);
  const t = Array.from({ length: len }, (_, i) => start + i * s), gap = ri(r, 0, len - 1), ans = t[gap];
  const prevOrNext = gap > 0 ? `$${N(t[gap - 1])} ${s > 0 ? "+" : "-"} ${N(Math.abs(s))} = ${N(ans)}$` : `$${N(t[1])} ${s > 0 ? "-" : "+"} ${N(Math.abs(s))} = ${N(ans)}$ (going backward from the second number)`;
  return ask(r, mode, {
    prompt: `Find the missing number in the pattern.\n${seq(t.map((x, i) => (i === gap ? null : x)))}`,
    hint: "Find how much the numbers change from one to the next.",
    solution: `Each number is ${M(Math.abs(s))} ${s > 0 ? "more" : "less"} than the one before. ${prevOrNext}.`,
  }, ans, [ans + s, ans - s, ans + (s > 0 ? 1 : -1) * Math.abs(s) * 10, ans + (s > 0 ? -1 : 1) * Math.abs(s) / 2].filter(Number.isInteger));
});
const patternRule = generator(RULES.length, (r, k) => {
  const a = RULES[k], s = a * (r() < 0.5 ? 1 : -1), start = s > 0 ? ri(r, 1000, 9999 - 4 * s) : ri(r, 1000 - 3 * s, 9999);
  const t = [0, 1, 2, 3].map((i) => start + i * s);
  const rule = (x: number) => (x > 0 ? `Add ${M(x)}` : `Subtract ${M(-x)}`);
  return choose(r, {
    prompt: `What is the rule of the pattern?\n$${join(t)}$`,
    solution: `From ${M(t[0])} to ${M(t[1])} the numbers ${s > 0 ? "go up" : "go down"} by ${M(a)}, and the same for every step. Rule: ${rule(s).toLowerCase()}.`,
  }, rule(s), [rule(-s), rule(s * 10), rule(s / 10), rule(-s * 10)]);
});

// ================================================================ A1.C Challenge
type Clue = { text: string; ok: (d: number[], v: number) => boolean };
/** Clues about a 4-digit number (digits d[0] = thousands … d[3] = ones). Only clues true for `v` are offered. */
function clues(v: number): Clue[] {
  const d = digits(v), all: Clue[] = [];
  const P = ["thousands", "hundreds", "tens", "ones"];
  all.push({ text: `My digits add up to ${sum(d)}.`, ok: (x) => sum(x) === sum(d) });
  all.push({ text: v % 2 === 0 ? "I am an even number." : "I am an odd number.", ok: (x) => x[3] % 2 === d[3] % 2 });
  if (new Set(d).size === 4) all.push({ text: "All my digits are different.", ok: (x) => new Set(x).size === 4 });
  const lo = Math.floor(v / 1000) * 1000;
  if (v % 1000) all.push({ text: `I am between ${Nt(lo)} and ${Nt(lo + 1000)}.`, ok: (_, w) => w > lo && w < lo + 1000 });
  if (v % 1000 === 500) { /* exactly halfway: no "closer to" clue */ } else if (v % 1000 > 500) all.push({ text: `I am closer to ${Nt(lo + 1000)} than to ${Nt(lo)}.`, ok: (_, w) => w % 1000 > 500 }); else all.push({ text: `I am closer to ${Nt(lo)} than to ${Nt(lo + 1000)}.`, ok: (_, w) => w % 1000 < 500 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    if (i === j) continue;
    if (d[i] === 2 * d[j] && d[j]) all.push({ text: `My ${P[i]} digit is twice my ${P[j]} digit.`, ok: (x) => x[i] === 2 * x[j] });
    if (d[i] - d[j] >= 2 && d[i] - d[j] <= 6 && i < j) all.push({ text: `My ${P[i]} digit is ${d[i] - d[j]} more than my ${P[j]} digit.`, ok: (x) => x[i] - x[j] === d[i] - d[j] });
    if (d[i] === d[j] && i < j) all.push({ text: `My ${P[i]} digit and my ${P[j]} digit are the same.`, ok: (x) => x[i] === x[j] });
  }
  for (let i = 0; i < 4; i++) {
    if (d.every((x, j) => j === i || x < d[i])) all.push({ text: `My ${P[i]} digit is my greatest digit.`, ok: (x) => x.every((y, j) => j === i || y < x[i]) });
    if (d[i] === 0) all.push({ text: `My ${P[i]} digit is 0.`, ok: (x) => x[i] === 0 });
  }
  for (let i = 1; i < 4; i++) for (let j = i + 1; j < 4; j++) if (d[0] === d[i] + d[j]) all.push({ text: `My thousands digit is the sum of my ${P[i]} and ${P[j]} digits.`, ok: (x) => x[0] === x[i] + x[j] });
  return all.filter((c) => c.ok(d, v));
}
const NUMS4 = Array.from({ length: 9000 }, (_, i) => 1000 + i);
const D4 = NUMS4.map(digits);
const clueNumber = generator(4, (r, _k, mode) => {
  for (;;) {
    const v = ri(r, 1000, 9999), cs = shuffle(r, clues(v));
    let cand = NUMS4.map((_, i) => i), used: Clue[] = [];
    for (const c of cs) {
      const next = cand.filter((i) => c.ok(D4[i], NUMS4[i]));
      if (next.length < cand.length) { cand = next; used.push(c); }
      if (cand.length === 1 || used.length >= 5) break;
    }
    if (cand.length !== 1 || used.length < 3) continue;
    // near misses: numbers that satisfy every clue but one
    const near = NUMS4.filter((w, i) => w !== v && used.filter((c) => !c.ok(D4[i], w)).length === 1);
    const wrong = shuffle(r, near).slice(0, 3);
    used = shuffle(r, used);
    return ask(r, mode, {
      prompt: `I am a 4-digit number. Who am I?\n${used.map((c, i) => `Clue ${i + 1}: ${c.text}`).join("\n")}`,
      hint: "Start with the clue that tells you the most, list the numbers that fit, then cross out with the other clues.",
      solution: `Use the clues one at a time to cross out numbers. Only ${M(v)} is left: check that it fits every clue. ${wrong.length ? `Numbers such as ${wrong.map(M).join(", ")} fit all the clues but one.` : "Every other 4-digit number breaks at least one clue."}`,
    }, v, wrong);
  }
});
/** All 4-digit numbers made from the cards (each card used at most once), no leading 0. */
function fromCards(cards: number[]): number[] {
  const out = new Set<number>();
  const go = (used: number[], cur: number[]) => {
    if (cur.length === 4) { if (cur[0] !== 0) out.add(Number(cur.join(""))); return; }
    cards.forEach((c, i) => { if (!used.includes(i)) go([...used, i], [...cur, c]); });
  };
  go([], []);
  return [...out];
}
const digitCards = generator(6, (r, k, mode) => {
  for (;;) {
    const n = k < 3 ? 4 : 5, cards = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n);
    if (k % 3 !== 1 && !cards.includes(0) && r() < 0.6) cards[0] = 0;
    const all = fromCards(cards);
    const target = ri(r, 3, 7) * 1000 + ri(r, 0, 9) * 100;
    const conds: [string, (x: number) => boolean, "max" | "min" | "near"][] = [
      ["the greatest even number", (x) => x % 2 === 0, "max"],
      ["the least odd number", (x) => x % 2 === 1, "min"],
      [`the greatest number less than ${Nt(target)}`, (x) => x < target, "max"],
      [`the least number greater than ${Nt(target)}`, (x) => x > target, "min"],
      [`the number closest to ${Nt(target)}`, () => true, "near"],
      ["the least number with an odd tens digit", (x) => Math.floor(x / 10) % 2 === 1, "min"],
    ];
    const [label, ok, how] = conds[k], fit = all.filter(ok);
    if (!fit.length) continue;
    const score = (x: number) => how === "max" ? -x : how === "min" ? x : Math.abs(x - target);
    fit.sort((a, b) => score(a) - score(b));
    if (fit.length > 1 && score(fit[0]) === score(fit[1])) continue; // a tie: no single answer
    const ans = fit[0], s = [...all].sort((a, b) => a - b);
    const wrong = [fit[1], how === "max" ? s[s.length - 1] : s[0], fit[2], Number(cards.slice().sort((a, b) => a - b).slice(0, 4).join(""))].filter((x) => x !== undefined && x !== ans);
    return ask(r, mode, {
      prompt: `Use ${n === 4 ? "all four" : "four of these"} digit cards, each card at most once, to make a 4-digit number:  $${cards.join(" \\quad ")}$\nWhat is ${label} you can make?`,
      hint: "A 4-digit number cannot start with 0. Fill the biggest place first.",
      solution: `${how === "near" ? "Try thousands digits next to the target first, then the closest hundreds, tens and ones." : how === "max" ? "Put the biggest digits you can in the biggest places, keeping to the condition." : "Put the smallest digits you can in the biggest places (but not 0 first), keeping to the condition."} The answer is ${M(ans)}${fit[1] !== undefined ? `; the next best is ${M(fit[1])}` : ""}.`,
    }, ans, wrong);
  }
});
const digitSum = generator(4, (r, k, mode) => {
  for (;;) {
    const S = ri(r, 10, 26), no = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 2);
    const fit = NUMS4.filter((v, i) => sum(D4[i]) === S && new Set(D4[i]).size === 4 && !D4[i].some((d) => no.includes(d)));
    if (fit.length < 2) continue;
    const least = k % 2 === 0, ans = least ? fit[0] : fit[fit.length - 1];
    const wrong = [least ? fit[1] : fit[fit.length - 2], least ? fit[fit.length - 1] : fit[0],
      ...NUMS4.filter((v, i) => sum(D4[i]) === S && new Set(D4[i]).size === 4).slice(least ? 0 : -1).slice(0, 1)];
    return ask(r, mode, {
      prompt: `${name(r)} thinks of a 4-digit number.\n• Its four digits are all different.\n• The digits add up to ${S}.\n• It has no ${no[0]}s and no ${no[1]}s.\nWhat is the ${least ? "least" : "greatest"} number it can be?`,
      hint: least ? "Make the thousands digit as small as possible, then the hundreds, and so on — but the digits must still add up." : "Make the thousands digit as big as possible, then the hundreds, and so on.",
      solution: `Choose the digits place by place, ${least ? "smallest" : "biggest"} first, leaving enough for the rest to add up to ${S}: ${M(ans)} (${digits(ans).join(" + ")} $= ${S}$, all different, no ${no[0]} or ${no[1]}).`,
    }, ans, wrong);
  }
});
const growing = generator(4, (r, k, mode) => {
  const start = ri(r, 1000, 3000);
  let t: number[], rule: string;
  if (k === 0) { const d = pick(r, [10, 20, 100]), inc = pick(r, [10, 20, 100].filter((x) => x <= d)); t = [start]; for (let i = 0; i < 5; i++) t.push(t[i] + d + i * inc); rule = `the jumps grow by ${N(inc)} each time ($${N(d)}, ${N(d + inc)}, ${N(d + 2 * inc)}, \\dots$)`; }
  else if (k === 1) { const d = pick(r, [5, 10, 20, 50]); t = [start]; for (let i = 0; i < 5; i++) t.push(t[i] + d * 2 ** i); rule = `the jump doubles each time ($${d}, ${2 * d}, ${4 * d}, \\dots$)`; }
  else if (k === 2) { const a = pick(r, [300, 500, 200, 1000]), b = pick(r, [100, 20, 50, 10]); t = [start]; for (let i = 0; i < 5; i++) t.push(t[i] + (i % 2 === 0 ? a : -b)); rule = `add ${N(a)}, then subtract ${N(b)}, again and again`; }
  else { const d = pick(r, [10, 20, 100]); t = [start + 6000]; for (let i = 0; i < 5; i++) t.push(t[i] - d * (i + 1)); rule = `the numbers go down by $${d}, ${2 * d}, ${3 * d}, \\dots$`; }
  const gap = ri(r, 3, 5), ans = t[gap], prev = t[gap - 1], d1 = t[gap - 1] - t[gap - 2];
  return ask(r, mode, {
    prompt: `Find the missing number. Look at how the jumps change!\n${seq(t.map((x, i) => (i === gap ? null : x)))}`,
    hint: "Write the difference between each pair of neighbours. Then look for a pattern in the differences.",
    solution: `The rule: ${rule}. So the missing number is ${M(ans)}. (Using the same jump as last time, $${N(prev)} ${d1 >= 0 ? "+" : "-"} ${N(Math.abs(d1))}$, gives ${M(prev + d1)} — but the jumps change.)`,
  }, ans, [prev + d1, prev - d1, ans + 10, gap < 5 ? t[gap + 1] - d1 : ans - 100]);
});
const patternError = generator(4, (r, k) => {
  const s = pick(r, [110, 120, 210, 150, 250, 1010, 1100, 90, 190]) * (k % 2 ? -1 : 1), len = 6;
  const start = s > 0 ? ri(r, 1000, 9999 - len * s) : ri(r, 1000 - len * s, 9999);
  const t = Array.from({ length: len }, (_, i) => start + i * s), bad = ri(r, 1, 4);
  const slip = pick(r, [10, 100, -10, -100, 1000]);
  const shown = [...t]; shown[bad] = t[bad] + slip;
  if (shown[bad] < 1000 || shown[bad] > 9999) shown[bad] = t[bad] - slip;
  const opts = shuffle(r, [0, 1, 2, 3, 4, 5].filter((i) => i !== bad)).slice(0, 3);
  return choose(r, {
    prompt: `${name(r)} wrote a number pattern with one mistake. Which number is wrong?\n$${join(shown)}$`,
    hint: "Find the differences between neighbours. Most of them are the same.",
    solution: `The rule is to ${s > 0 ? "add" : "subtract"} ${M(Math.abs(s))}. Every step follows it except around ${M(shown[bad])}: it should be $${N(t[bad - 1])} ${s > 0 ? "+" : "-"} ${N(Math.abs(s))} = ${N(t[bad])}$.`,
  }, M(shown[bad]), opts.map((i) => M(shown[i])));
});

export const A1: Chapter = {
  n: 0, key: "a1", title: "Numbers to 10,000", question: "How do you count, read, write, compare and order numbers to 10,000?",
  lessons: [
    { id: "A1.1", title: "Counting", objective: "Count on and back by 1s, 10s, 100s and 1,000s, and read numbers shown with base-ten blocks.", sources: [countOn, countBack, blocks] },
    { id: "A1.2", title: "Place Value", objective: "Find the value of each digit, and move between standard form, expanded form and words.", sources: [digitValue, expanded, wordsQ] },
    { id: "A1.3", title: "Comparing and Ordering Numbers", objective: "Compare and order 4-digit numbers using place value.", sources: [compareSign, extreme, order, between] },
    { id: "A1.4", title: "Number Patterns", objective: "Find 1, 10, 100 or 1,000 more or less, complete patterns and name their rules.", sources: [moreLess, patternMissing, patternRule] },
    { id: "A1.C", title: "Challenge", objective: "Reason with clues, digit cards and changing patterns.", sources: [clueNumber, digitCards, digitSum, growing, patternError] },
  ],
};
