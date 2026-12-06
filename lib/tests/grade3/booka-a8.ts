// Grade 3, Book A Chapter 8 — Division: odd and even numbers, division with
// remainders, long division of 2- and 3-digit numbers by a 1-digit number,
// checking with multiplication, and word problems (how many boxes are needed:
// round up; how many full: round down; how many left over); then a Challenge
// lesson (remainder puzzles, clue numbers, missing digits in a division,
// two-step packing problems). Original problems; numbers and pictures are
// generated.
import { pick, ri, shuffle, lcm, type Rng } from "../../rng";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { longDivisionWork } from "../elementary/division";
import { N, D, ask, choose, askFields, askQR, name, twoRows, groupsPic, dotColor, type Base } from "./pictures-booka2";
import type { Problem } from "../../problem";

const parity = (n: number) => (n % 2 ? "odd" : "even");
/** Odd or even: typed as a word, or chosen. */
function oddEven(r: Rng, mode: AnswerMode, base: Base, n: number, extra: string[] = []): Problem {
  const right = parity(n);
  if (mode === "typed") return { ...base, accept: [right], placeholder: "odd or even", answerLabel: right };
  return choose(r, base, right, [right === "odd" ? "even" : "odd", ...extra]);
}

// ================================================================ A8.1 odd and even
const pairsPic = generator(2, (r, k, mode) => {
  const n = ri(r, 7, 29), col = dotColor(r), what = pick(r, ["counters", "buttons", "marbles", "beads"]);
  const solution = `Line them up in pairs (two rows): there are $${n}$ ${what}. ${n % 2 ? `One ${what.replace(/s$/, "")} has no partner, so $${n}$ is odd.` : `Every ${what.replace(/s$/, "")} has a partner, so $${n}$ is even.`} Even numbers end in 0, 2, 4, 6 or 8; odd numbers end in 1, 3, 5, 7 or 9.`;
  if (k === 0) return oddEven(r, mode, { prompt: `Is the number of ${what} odd or even?`, image: twoRows(n, col), solution, hint: "Can every one be put in a pair?" }, n, ["neither"]);
  const fmt = ([v, e]: number[]) => `$${v}$, ${e ? "even" : "odd"}`;
  return askFields(r, mode, {
    prompt: `How many ${what} are there? Is the number odd or even?`, image: twoRows(n, col), solution, hint: "Count, then see if every one has a partner.",
  }, [{ label: `number of ${what}`, answer: n }, { label: "1 if even, 0 if odd", answer: n % 2 ? 0 : 1 }], fmt, [[n, n % 2], [n + 1, n % 2 ? 1 : 0], [n - 1, n % 2 ? 1 : 0]], "mc");
});
const whichOdd = generator(2, (r, k, mode) => {
  const want = k === 0 ? "odd" : "even";
  if (mode === "typed") {
    const n = ri(r, 21, 999);
    return oddEven(r, mode, { prompt: `Is $${N(n)}$ odd or even?`, hint: "Look at the ones digit.", solution: `The ones digit of $${N(n)}$ is $${n % 10}$, which is ${parity(n % 10)}, so $${N(n)}$ is ${parity(n)}.` }, n);
  }
  const right = ri(r, 10, 98) * 10 + (want === "odd" ? pick(r, [1, 3, 5, 7, 9]) : pick(r, [0, 2, 4, 6, 8]));
  const others = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => parity(d) !== want)).slice(0, 3).map((d) => ri(r, 10, 98) * 10 + d);
  const all = shuffle(r, [right, ...others]);
  return choose(r, {
    prompt: `Look at the numbers ${all.map((x) => `$${N(x)}$`).join(", ")}. Which one is ${want}?`, hint: "Only the ones digit matters.",
    solution: `A number is ${want} when its ones digit is ${want === "odd" ? "1, 3, 5, 7 or 9" : "0, 2, 4, 6 or 8"}. $${N(right)}$ ends in $${right % 10}$, so it is ${want}. The others end in ${others.map((o) => o % 10).join(", ")}, so they are ${want === "odd" ? "even" : "odd"}. (The other digits do not matter.)`,
  }, `$${N(right)}$`, others.map((o) => `$${N(o)}$`));
});
const countParity = generator(3, (r, k, mode) => {
  if (k === 2) {
    const n = ri(r, 25, 990), want = pick(r, ["odd", "even"]), up = r() < 0.5;
    let ans = up ? n + 1 : n - 1;
    if (parity(ans) !== want) ans += up ? 1 : -1;
    return ask(r, mode, {
      prompt: `What is the ${up ? "smallest" : "greatest"} ${want} number ${up ? "greater" : "less"} than $${N(n)}$?`, hint: `${want === "odd" ? "Odd" : "Even"} numbers ${want === "odd" ? "end in 1, 3, 5, 7, 9" : "end in 0, 2, 4, 6, 8"}.`,
      solution: `${up ? "Count up" : "Count down"} from $${N(n)}$: ${[1, 2].map((s) => `$${N(n + (up ? s : -s))}$ is ${parity(n + (up ? s : -s))}`).join(", ")}. The answer is $${N(ans)}$.`,
    }, ans, [n, ans + (up ? 2 : -2), ans + (up ? 1 : -1)]);
  }
  const a = ri(r, 10, 60), b = a + ri(r, 7, 20), want = k === 0 ? "even" : "odd";
  const list: number[] = [];
  for (let x = a + 1; x < b; x++) if (parity(x) === want) list.push(x);
  return ask(r, mode, {
    prompt: `How many ${want} numbers are there between $${a}$ and $${b}$? (Do not count $${a}$ and $${b}$.)`, hint: `List them: every other number is ${want}.`,
    solution: `The ${want} numbers between $${a}$ and $${b}$ are $${list.join(", ")}$. That is ${list.length}.`,
  }, list.length, [list.length + 1, list.length - 1, b - a - 1]);
});
const sumParity = generator(3, (r, k, mode) => {
  const p = k === 2 ? ri(r, 11, 99) : ri(r, 250, 499), q = k === 2 ? ri(r, 3, 9) : ri(r, 21, 249);
  const op = ["+", "-", "\\times"][k], v = k === 0 ? p + q : k === 1 ? p - q : p * q;
  const rule = k === 2 ? "A product is odd only when both numbers are odd; if either is even, the product is even." : `${k === 0 ? "A sum" : "A difference"} of two even numbers or of two odd numbers is even; of one odd and one even number it is odd.`;
  return oddEven(r, mode, {
    prompt: `Without working it out, is $${p} ${op} ${q}$ odd or even?`, hint: "Look only at whether each number is odd or even.",
    solution: `$${p}$ is ${parity(p)} and $${q}$ is ${parity(q)}. ${rule} So the answer is ${parity(v)}. (Check: $${p} ${op} ${q} = ${N(v)}$.)`,
  }, v, ["you cannot tell without working it out"]);
});

// ================================================================ A8.2 division with remainders
const THINGS: [string, string][] = [["apples", "bags"], ["stickers", "rows"], ["crayons", "boxes"], ["cookies", "plates"], ["shells", "buckets"], ["eggs", "cartons"]];
const groupsLeft = generator(THINGS.length, (r, k, mode) => {
  const s = ri(r, 2, 6), g = ri(r, 2, 9), left = ri(r, 1, s - 1), n = g * s + left, [what, box] = THINGS[k];
  return askQR(r, mode, {
    prompt: `${n} ${what} are put into ${box} of ${s}. How many full ${box} are there, and how many ${what} are left over?`, image: groupsPic(g, s, dotColor(r), left),
    hint: `How many ${s}s are in ${n}? What is left?`,
    solution: `$${g} \\times ${s} = ${g * s}$ and $${n} - ${g * s} = ${left}$, so $${n} \\div ${s} = ${g}$ R $${left}$: ${g} full ${box} and ${left} left over. The ${left} left over is less than ${s}, so no more ${box} can be filled.`,
  }, g, left, [[g, 0], [g - 1, left + s], [left, g]], [`full ${box}`, "left over"]);
});
const qrFacts = generator(3, (r, k, mode) => {
  const d = ri(r, 3, 9), q = ri(r, 2, 10), rem = ri(r, 1, d - 1), n = d * q + rem;
  const prompt = k === 0 ? `$${n} \\div ${d} = ?$ Give the quotient and the remainder.` : k === 1 ? `Divide $${n}$ by $${d}$. What are the quotient and the remainder?` : `Find the quotient and remainder when $${n}$ is divided by $${d}$.`;
  return askQR(r, mode, {
    prompt, hint: `Find the greatest number in the ${d} times table that is not more than ${n}.`,
    solution: `$${q} \\times ${d} = ${q * d}$ and $${q + 1} \\times ${d} = ${(q + 1) * d}$ is too big. $${n} - ${q * d} = ${rem}$. So $${n} \\div ${d} = ${q}$ R $${rem}$. Check: $${q} \\times ${d} + ${rem} = ${n}$ ✓. (The remainder must be less than ${d}.)`,
  }, q, rem, [[q, 0], [q - 1, rem + d], [q + 1, 0]]);
});
const checkMul = generator(2, (r, k, mode) => {
  const d = ri(r, 3, 9), q = ri(r, 4, 30), rem = ri(r, 1, d - 1), n = d * q + rem;
  if (k === 0) return ask(r, mode, {
    prompt: `$${n} \\div ${d} = ${q}$ R $${rem}$. To check, work out $${q} \\times ${d} + ${rem}$. What do you get?`, hint: "Multiply first, then add the remainder.",
    solution: `$${q} \\times ${d} = ${q * d}$, and $${q * d} + ${rem} = ${n}$. That is the number we divided, so the division is right.`,
  }, n, [q * d, q * (d + rem), n + 1]);
  return ask(r, mode, {
    prompt: `What number goes in the box?$$\\square \\div ${d} = ${q} \\text{ R } ${rem}$$`, hint: "Multiply the quotient by the divisor, then add the remainder.",
    solution: `The number is $${q} \\times ${d} + ${rem} = ${q * d} + ${rem} = ${n}$. Check: $${n} \\div ${d} = ${q}$ R $${rem}$ ✓. (Forgetting the remainder gives $${q * d}$.)`,
  }, n, [q * d, q * d - rem, q * (d + rem)]);
});
const remRule = generator(2, (r, k, mode) => {
  const d = ri(r, 3, 9);
  if (k === 1) return ask(r, mode, {
    prompt: `A number is divided by $${d}$. What is the greatest remainder there can be?`, hint: `If the remainder were ${d} or more, you could make one more group.`,
    solution: `A remainder must be less than the number you divide by. The greatest remainder when dividing by ${d} is $${d - 1}$. (A remainder of ${d} would make one more group of ${d}.)`,
  }, d - 1, [d, d + 1, 1]);
  const ok = Array.from({ length: 3 }, () => { const dd = ri(r, 3, 9), q = ri(r, 3, 12), rr = ri(r, 0, dd - 1); return [dd * q + rr, dd, q, rr]; });
  const q = ri(r, 3, 9), bad = [d * q + d + ri(r, 0, 2), d, q, 0];
  bad[3] = bad[0] - d * q;
  const fmt = ([n, dd, qq, rr]: number[]) => `$${n} \\div ${dd} = ${qq} \\text{ R } ${rr}$`;
  return choose(r, {
    prompt: `Each of these divisions has the right total, but one answer is not finished: ${shuffle(r, [bad, ...ok]).map(fmt).join(", ")}. Which one is it?`, hint: "Compare each remainder with the number divided by.",
    solution: `In ${fmt(bad)} the remainder $${bad[3]}$ is not less than $${d}$, so one more group of ${d} fits: $${bad[0]} \\div ${d} = ${q + 1}$ R $${bad[3] - d}$. In the others the remainder is less than the divisor.`,
  }, fmt(bad), ok.map(fmt));
});

// ================================================================ A8.3 long division
const ld = (n: number, d: number) => { const w = longDivisionWork(n, d); return `${w.layout}${w.steps.join(" ")}`; };
const ldPrompt = (n: number, d: number) => `$$${d}\\,\\overline{)\\,${n}}$$`;
const longNoRem = generator(2, (r, k, mode) => {
  let d: number, q: number;
  do { d = ri(r, 2, 9); q = k === 0 ? ri(r, 11, Math.max(11, Math.floor(99 / d))) : ri(r, Math.max(12, Math.ceil(100 / d)), Math.floor(999 / d)); } while (q * d > 999 || (k === 0 && q * d > 99));
  const n = q * d;
  return ask(r, mode, {
    prompt: `Divide. ${ldPrompt(n, d)}What is $${n} \\div ${d}$?`, hint: "Divide the biggest place first; regroup what is left into the next place.",
    solution: `${ld(n, d)} So $${n} \\div ${d} = ${q}$. Check: $${q} \\times ${d} = ${n}$ ✓.`,
  }, q, [q + 1, q - 1, q * 10, n - d]);
});
const longRem = generator(3, (r, k, mode) => {
  let d: number, q: number;
  do {
    d = ri(r, 2, 9);
    q = k === 0 ? ri(r, 10, 49) : k === 1 ? ri(r, 20, 199) : ri(r, 1, 9) * 100 + ri(r, 1, 9); // k 2: a 0 in the tens of the quotient
  } while (q * d + d > 999 || (k === 0 && q * d + d > 99) || (k === 1 && q * d < 100));
  const rem = ri(r, 1, d - 1), n = q * d + rem;
  return askQR(r, mode, {
    prompt: `Divide. ${ldPrompt(n, d)}`, hint: "Divide, multiply, subtract, bring down — then repeat.",
    solution: `${ld(n, d)} So $${n} \\div ${d} = ${q}$ R $${rem}$. Check: $${q} \\times ${d} + ${rem} = ${q * d} + ${rem} = ${n}$ ✓.${k === 2 ? ` (When a place cannot be divided, write $0$ in the quotient; forgetting it gives $${String(q).replace("0", "")}$.)` : ""}`,
  }, q, rem, [[q, 0], k === 2 ? [Number(String(q).replace("0", "")), rem] : [q - 1, rem + d], [q + 1, rem]]);
});
const divTens = generator(3, (r, k, mode) => {
  const d = ri(r, 2, 9), q = ri(r, 2, 9), place = k === 2 ? 100 : 10, n = d * q * place;
  return ask(r, mode, {
    prompt: k === 0 ? `$${N(n)} \\div ${d} = ?$` : k === 1 ? `Think of tens: $${d * q}$ tens $\\div ${d} = ?$ tens. What is $${N(n)} \\div ${d}$?` : `$${N(n)} \\div ${d} = ?$ (Think of hundreds.)`,
    hint: `${N(n)} is ${d * q} ${place === 10 ? "tens" : "hundreds"}.`.replace("{,}", ","),
    solution: `$${N(n)}$ is $${d * q}$ ${place === 10 ? "tens" : "hundreds"}. $${d * q} \\div ${d} = ${q}$, so $${N(n)} \\div ${d} = ${q}$ ${place === 10 ? "tens" : "hundreds"} $= ${N(q * place)}$. (Forgetting the zeros gives $${q}$.)`,
  }, q * place, [q, q * place * 10, n - d]);
});

// ================================================================ A8.4 word problems
const BOXES: [string, string, string][] = [["books", "boxes", "Each box holds"], ["children", "vans", "Each van takes"], ["cupcakes", "trays", "Each tray holds"], ["photos", "pages", "Each page holds"], ["players", "teams", "Each team has"], ["muffins", "bags", "Each bag holds"]];
const roundUp = generator(BOXES.length, (r, k, mode) => {
  const [what, box, each] = BOXES[k], s = ri(r, 3, 9), q = ri(r, 4, 15), rem = ri(r, 1, s - 1), n = s * q + rem;
  return ask(r, mode, {
    prompt: `There are ${n} ${what}. ${each} ${s}. How many ${box} are needed for all the ${what}?`, hint: "Divide. If anything is left over, it still needs a place.",
    solution: `$${n} \\div ${s} = ${q}$ R $${rem}$. ${q} ${box} are full and ${rem} ${what} are left over, and they need one more ${box.replace(/s$/, "")}. So $${q} + 1 = ${q + 1}$ ${box} are needed. (${q} is not enough: ${rem} ${what} would be left out.)`,
  }, q + 1, [q, rem, q + rem]);
});
const roundDown = generator(3, (r, k, mode) => {
  const s = ri(r, 3, 9), q = ri(r, 4, 15), rem = ri(r, 1, s - 1), n = s * q + rem, who = name(r);
  const P = [
    [`${who} has ${D(n)}. A book costs ${D(s)}. How many books can ${who} buy?`, "books", `${who} cannot buy part of a book, so the ${D(rem)} left is not enough for another.`],
    [`A ribbon is ${n} cm long. ${who} cuts it into pieces ${s} cm long. How many whole pieces can ${who} cut?`, "pieces", `The last ${rem} cm is too short for another piece.`],
    [`${n} flowers are put into bunches of ${s}. How many full bunches can be made?`, "bunches", `The ${rem} flowers left over cannot make a full bunch.`],
  ][k];
  return ask(r, mode, {
    prompt: P[0], hint: "Divide. Can the leftover make one more?",
    solution: `$${n} \\div ${s} = ${q}$ R $${rem}$. ${P[2]} The answer is ${q} ${P[1]}. (Rounding up to ${q + 1} would need ${s * (q + 1) - n} more.)`,
  }, q, [q + 1, rem, q + rem]);
});
const leftOver = generator(3, (r, k, mode) => {
  const s = ri(r, 3, 9), q = ri(r, 4, 20), rem = ri(r, 1, s - 1), n = s * q + rem, who = name(r);
  const P = [`${who} shares ${n} marbles equally among ${s} friends, giving each friend as many as possible. How many marbles are left over?`, `${n} chairs are set out in rows of ${s}. How many chairs are left over after making as many full rows as possible?`, `A baker packs ${n} rolls into bags of ${s}. How many rolls are not in a full bag?`][k];
  return ask(r, mode, {
    prompt: P, hint: "The left over part is the remainder.",
    solution: `$${n} \\div ${s} = ${q}$ R $${rem}$, because $${q} \\times ${s} = ${q * s}$ and $${n} - ${q * s} = ${rem}$. So ${rem} are left over. (${q} is the quotient, not what is left.)`,
  }, rem, [q, s - rem, q + 1]);
});
const share = generator(2, (r, k, mode) => {
  const d = ri(r, 2, 9), q = ri(r, 12, 99), rem = k === 0 ? 0 : ri(r, 1, d - 1), n = d * q + rem, who = name(r);
  if (k === 0) return ask(r, mode, {
    prompt: `${who} pays ${D(n)} for ${d} tickets that cost the same. How much does one ticket cost?`, hint: "Share the total equally.",
    solution: `$${n} \\div ${d} = ${q}$:${longDivisionWork(n, d).layout}One ticket costs ${D(q)}. Check: $${q} \\times ${d} = ${n}$ ✓.`,
  }, q, [n - d, q + 1, n * d], { fmt: D, label: D(q) });
  return askQR(r, mode, {
    prompt: `${n} stickers are shared equally among ${d} children. How many stickers does each child get, and how many are left over?`, hint: "Divide; the remainder is what is left over.",
    solution: `$${n} \\div ${d} = ${q}$ R $${rem}$:${longDivisionWork(n, d).layout}Each child gets ${q} stickers and ${rem} ${rem === 1 ? "is" : "are"} left over. Check: $${q} \\times ${d} + ${rem} = ${n}$ ✓.`,
  }, q, rem, [[q + 1, 0], [q, 0]], ["each child", "left over"]);
});

// ================================================================ A8.5 challenge
const remainders = generator(3, (r, k, mode) => {
  for (;;) {
    const [a, b] = pick(r, [[3, 4], [4, 5], [3, 5], [5, 6], [4, 7], [3, 7], [5, 7], [6, 7], [5, 9], [4, 9]]);
    const ra = ri(r, 1, a - 1), rb = k === 0 ? ra : ri(r, 0, b - 1);
    if (k === 0 && ra >= b) continue;
    const lo = k === 2 ? ri(r, 20, 60) : b, hi = k === 2 ? lo + a * b - 1 : 0;
    let n = lo + 1;
    while (!(n % a === ra && n % b === rb)) n++; // brute force: the first that works
    if (k === 2 && n > hi) continue;
    const L = lcm(a, b), cand: number[] = [];
    for (let x = ra; x <= n; x += a) if (x > lo) cand.push(x);
    const prompt = `When a number is divided by $${a}$, the remainder is $${ra}$. When it is divided by $${b}$, the remainder is $${rb}$. ${k === 2 ? `The number is between $${lo}$ and $${hi + 1}$. What is the number?` : `What is the least number greater than $${b}$ that does this?`}`;
    return ask(r, mode, {
      prompt, hint: `List numbers that leave remainder ${ra} when divided by ${a}, and test each one with ${b}.`,
      solution: `Numbers with remainder $${ra}$ when divided by $${a}$: $${cand.slice(-8).join(", ")}, \\dots$ (each is ${a} more than the one before; start above $${lo}$). Test each with $${b}$: $${n} \\div ${b} = ${Math.floor(n / b)}$ R $${rb}$ ✓, and the smaller ones do not work. So the number is $${n}$. Check: $${n} \\div ${a} = ${Math.floor(n / a)}$ R $${ra}$ ✓.${k === 2 ? ` (The next one, $${n + L}$, is outside the range.)` : ""}`,
    }, n, [k === 0 ? L : n + L, a * b + ra, n - 1, L + rb]);
  }
});
type NClue = { s: string; ok: (x: number) => boolean };
/** A secret number (or an age) from clues; clues are added until exactly one number in the range fits. */
const clueNumber = generator(3, (r, k, mode) => {
  for (;;) {
    const top = k === 0 ? 12 : k === 1 ? 50 : 100, x = ri(r, 3, top - 1), who = name(r);
    const age = k === 0;
    const pool: NClue[] = [];
    pool.push({ s: age ? `${who}'s age now is ${parity(x)}.` : `The number is ${parity(x)}.`, ok: (y) => y % 2 === x % 2 });
    for (const d of shuffle(r, [3, 4, 5, 6, 7])) {
      if ((x - 1) % d === 0 && age) pool.push({ s: `Last year, ${who}'s age could be divided by ${d} with no remainder.`, ok: (y) => (y - 1) % d === 0 });
      else if ((x + 1) % d === 0 && age) pool.push({ s: `Next year, ${who}'s age will divide by ${d} with no remainder.`, ok: (y) => (y + 1) % d === 0 });
      else if (x % d === 0) pool.push({ s: age ? `${who}'s age can be divided by ${d} with no remainder.` : `The number is in the ${d} times table.`, ok: (y) => y % d === 0 });
      else pool.push({ s: age ? `When ${who}'s age is divided by ${d}, the remainder is ${x % d}.` : `When the number is divided by ${d}, the remainder is ${x % d}.`, ok: (y) => y % d === x % d });
    }
    const digitSum = (y: number) => String(y).split("").reduce((s, c) => s + +c, 0);
    if (!age && x >= 10) pool.push({ s: `The digits of the number add up to ${digitSum(x)}.`, ok: (y) => digitSum(y) === digitSum(x) });
    const range = Array.from({ length: top - 1 }, (_, i) => i + 1);
    const used: NClue[] = [];
    const fits = () => range.filter((y) => used.every((c) => c.ok(y)));
    for (const c of [pool[0], ...shuffle(r, pool.slice(1))]) { const f = fits(); if (f.length === 1) break; if (f.some((y) => !c.ok(y))) used.push(c); }
    const f = fits();
    if (f.length !== 1 || used.length < 2 || used.length > 4) continue;
    const later = age ? ri(r, 2, 5) : 0, ans = x + later;
    const intro = age ? `${who} is less than ${top} years old.` : `I am thinking of a whole number less than ${top}.`;
    const q = age ? `How old will ${who} be in ${later} years?` : "What is the number?";
    const steps = used.map((c) => { const now = range.filter((y) => used.slice(0, used.indexOf(c) + 1).every((u) => u.ok(y))); return `${c.s.replace(/\.$/, "")}: ${now.length <= 12 ? `$${now.join(", ")}$` : `${now.length} numbers`}`; });
    return ask(r, mode, {
      prompt: `${intro} ${used.map((c) => c.s).join(" ")} ${q}`, hint: "List the numbers that fit the first clue, then cross out the ones that fail each other clue.",
      solution: `Narrow it down clue by clue (numbers from $1$ to $${top - 1}$). ${steps.join(". ")}. ${age ? `${who} is ${x} now, so in ${later} years ${who} will be $${x} + ${later} = ${ans}$. (${x} is the age now.)` : `The number is $${x}$.`}`,
    }, ans, age ? [x, x + later + 1, x - later] : [x + 1, x - 1, x + 2]);
  }
});
/** A division with one missing digit in the dividend and one in the quotient; all digit pairs are tried, and only puzzles with exactly one answer are kept. */
const divPuzzle = generator(2, (r, k, mode) => {
  for (;;) {
    const d = ri(r, 3, 9), q = k === 0 ? ri(r, 11, Math.floor(98 / d)) : ri(r, Math.ceil(100 / d), Math.floor(998 / d)), rem = ri(r, 0, d - 1), n = q * d + rem;
    if (q < 10 || n > (k ? 999 : 99) || n < (k ? 100 : 10)) continue;
    const ns = String(n), qs = String(q), i = ri(r, 0, ns.length - 1), j = ri(r, 0, qs.length - 1);
    const sols: [number, number][] = [];
    for (let a = 0; a <= 9; a++) for (let b = 0; b <= 9; b++) {
      const N2 = ns.slice(0, i) + a + ns.slice(i + 1), Q2 = qs.slice(0, j) + b + qs.slice(j + 1);
      if (N2[0] === "0" || Q2[0] === "0") continue;
      if (Math.floor(+N2 / d) === +Q2 && +N2 % d === rem) sols.push([a, b]);
    }
    if (sols.length !== 1) continue;
    const show = (s: string, at: number, L: string) => s.slice(0, at) + `\\boxed{\\text{${L}}}` + s.slice(at + 1);
    const A = +ns[i], B = +qs[j];
    return askFields(r, mode, {
      prompt: `Find the missing digits A and B.$$${show(ns, i, "A")} \\div ${d} = ${show(qs, j, "B")} \\text{ R } ${rem}$$`,
      hint: `Use multiplication: the number is ${d} × (quotient) + ${rem}.`,
      solution: `Dividing by $${d}$ with remainder $${rem}$ means the number is $${d} \\times \\text{quotient} + ${rem}$. Try each digit for B, work out $${d} \\times \\text{quotient} + ${rem}$, and see if it matches the number with A: only $\\text{A} = ${A}$, $\\text{B} = ${B}$ works, since $${d} \\times ${q} + ${rem} = ${n}$.${longDivisionWork(n, d).layout}`,
    }, [{ label: "A", answer: A }, { label: "B", answer: B }], ([a, b]) => `$\\text{A} = ${a}$, $\\text{B} = ${b}$`, [[B, A], [(A + 1) % 10, B], [A, (B + 1) % 10], [(A + 9) % 10, (B + 9) % 10]]);
  }
});
const PACK: [string, string][] = [["eggs", "cartons"], ["apples", "bags"], ["pencils", "packs"], ["oranges", "crates"], ["cookies", "tins"]];
const twoGroups = generator(4, (r, k, mode) => {
  for (;;) {
    const m = k % 2 ? 3 : 2, u = ri(r, 12, 40), T = (m + 1) * u, [what, box] = pick(r, PACK), a = ri(r, 4, 9), b = ri(r, 3, 8);
    if (a === b || (m * u) % a === 0 || u % b === 0) continue;
    const left = (m * u) % a + u % b, full = Math.floor((m * u) / a) + Math.floor(u / b);
    const askLeft = k < 2, who = name(r);
    return ask(r, mode, {
      prompt: `${who} has ${T} ${what} and splits them into two groups. One group has ${m === 2 ? "twice" : "three times"} as many as the other. ${who} packs the larger group into ${box} of ${a} and the smaller group into ${box} of ${b}, filling as many ${box} as possible. ${askLeft ? `How many ${what} are not packed?` : `How many ${box} are filled in all?`}`,
      hint: `Draw ${m + 1} equal units: the larger group is ${m} units, the smaller is 1 unit.`,
      solution: `${m + 1} units $= ${T}$, so 1 unit $= ${T} \\div ${m + 1} = ${u}$. Smaller group: $${u}$; larger group: $${m} \\times ${u} = ${m * u}$. Larger: $${m * u} \\div ${a} = ${Math.floor(m * u / a)}$ R $${(m * u) % a}$. Smaller: $${u} \\div ${b} = ${Math.floor(u / b)}$ R $${u % b}$. ${askLeft ? `Not packed: $${(m * u) % a} + ${u % b} = ${left}$ ${what}. (Dividing all ${T} by one box size mixes up the groups.)` : `${box[0].toUpperCase() + box.slice(1)} filled: $${Math.floor(m * u / a)} + ${Math.floor(u / b)} = ${full}$.`}`,
    }, askLeft ? left : full, askLeft ? [T % a, (m * u) % a, u % b, left + 1] : [full + 1, full + 2, Math.floor(T / a)]);
  }
});

export const A8: Chapter = {
  n: 0, key: "a8", title: "Division", question: "How do you divide, and what do you do with a remainder?",
  lessons: [
    { id: "A8.1", title: "Odd and Even Numbers", objective: "Tell odd from even numbers by pairing and by the ones digit; odd and even sums, differences and products.", sources: [pairsPic, whichOdd, countParity, sumParity] },
    { id: "A8.2", title: "Division With Remainders", objective: "Divide with a remainder using equal groups and multiplication facts; check with multiplication; know the remainder is less than the divisor.", sources: [groupsLeft, qrFacts, checkMul, remRule] },
    { id: "A8.3", title: "Dividing 2- and 3-Digit Numbers", objective: "Use long division to divide 2- and 3-digit numbers by a 1-digit number, with and without remainders, and divide tens and hundreds mentally.", sources: [longNoRem, longRem, divTens] },
    { id: "A8.4", title: "Real-World Problems: Division", objective: "Decide what to do with a remainder: round up (boxes needed), round down (full groups), or give the remainder; share money and things.", sources: [roundUp, roundDown, leftOver, share] },
    { id: "A8.5", title: "Challenge", objective: "Numbers from remainder conditions, secret numbers and ages from clues, missing digits in a division, and two-step packing problems.", sources: [remainders, clueNumber, divPuzzle, twoGroups] },
  ],
};
