// Grade 3, Book A Chapter 6 — Multiplication Tables of 6, 7, 8, and 9.
// Original problems written to each lesson's objective: facts by skip
// counting and by known facts, arrays and equal groups, multiplying by tens,
// missing factors and related division facts; then a Challenge lesson
// (common multiples, clue puzzles, buying and selling, counting arrays with a
// part missing). Numbers, contexts and pictures are generated.
import { pick, ri, shuffle, lcm, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, D, ask, choose, askFields, name, dotArray, groupsPic, jumpsLine, dotColor } from "./pictures-booka2";

const seq = (a: number, n: number) => Array.from({ length: n }, (_, i) => N(a * (i + 1))).join(", ");
const addNote = (a: number, b: number) => `(Adding gives $${a} + ${b} = ${a + b}$; multiplying counts ${b} groups of ${a}.)`;

// ================================================================ facts by skip counting
/** A fact from the given tables: as a number sentence, "times" or "product of". */
const facts = (T: number[]) => generator(4, (r, k, mode) => {
  const a = pick(r, T), b = ri(r, 3, 10), p = a * b, [x, y] = k % 2 ? [b, a] : [a, b];
  const prompt = k < 2 ? `$${x} \\times ${y} = ?$` : k === 2 ? `What is $${x}$ times $${y}$?` : `Find the product of $${x}$ and $${y}$.`;
  return ask(r, mode, {
    prompt, hint: `Count on by ${a}s, ${b} times.`,
    solution: `$${x} \\times ${y}$ is ${b} groups of ${a}. Count on by ${a}s: $${seq(a, b)}$. So $${x} \\times ${y} = ${p}$. ${addNote(a, b)}`,
  }, p, [a + b, p - a, p + a, a * (b + 1) + 1]);
});

/** Skip counting: a missing number in a count-by sequence, or a number line of jumps. */
const skip = (T: number[]) => generator(3, (r, k, mode) => {
  const a = pick(r, T);
  if (k === 0) {
    const s = ri(r, 1, 6), len = 5, blank = ri(r, 0, len - 1), terms = Array.from({ length: len }, (_, i) => a * (s + i));
    const ans = terms[blank], shown = terms.map((t, i) => (i === blank ? "\\square" : N(t))).join(",\\ ");
    return ask(r, mode, {
      prompt: `Count by ${a}s. What number goes in the box?$$${shown}$$`, hint: `Each number is ${a} more than the one before it.`,
      solution: `The numbers go up by ${a} each time. ${blank > 0 ? `$${terms[blank - 1]} + ${a} = ${ans}$` : `$${terms[1]} - ${a} = ${ans}$`}, so the missing number is $${ans}$ ($${a} \\times ${s + blank} = ${ans}$).`,
    }, ans, [ans + 1, ans + 10, ans - 1, ans + 2]);
  }
  const n = ri(r, 3, 9), p = a * n;
  if (k === 1) return ask(r, mode, {
    prompt: `A frog starts at $0$ and makes ${n} jumps of $${a}$ along the number line. Where does it land?`,
    image: jumpsLine(a, n), hint: `${n} jumps of ${a} is ${n} groups of ${a}.`,
    solution: `Count on by ${a}s: $${seq(a, n)}$. The frog lands on $${p}$, because $${n} \\times ${a} = ${p}$. (Counting the jumps gives ${n}, not where it lands.)`,
  }, p, [n, a + n, p - a, p + a]);
  return ask(r, mode, {
    prompt: `Start at $0$ and count on by ${a}s until you say $${p}$. How many numbers did you say (not counting $0$)?`, hint: `Use the ${a} times table: how many ${a}s make ${p}?`,
    solution: `$${seq(a, n)}$: that is ${n} numbers, so ${n} groups of ${a} make $${p}$, and $${n} \\times ${a} = ${p}$. (Do not count the $0$ you started from.)`,
  }, n, [n + 1, n - 1, p - a]);
});

// ================================================================ known facts
const known67 = generator(4, (r, k, mode) => {
  const a = pick(r, [6, 7]), b = ri(r, 3, 10), p = a * b;
  if (k === 0) return ask(r, mode, {
    prompt: `Fill in the box.$$${a} \\times ${b} = 5 \\times ${b} + \\square \\times ${b}$$`, hint: `${a} groups is 5 groups and ${a - 5} more.`,
    solution: `${a} groups of ${b} are 5 groups of ${b} and ${a - 5} more group${a > 6 ? "s" : ""} of ${b}: $${a} \\times ${b} = 5 \\times ${b} + ${a - 5} \\times ${b} = ${5 * b} + ${(a - 5) * b} = ${p}$. The box is $${a - 5}$.`,
  }, a - 5, [a, 5, b, a + 5]);
  if (k === 1) return ask(r, mode, {
    prompt: `$5 \\times ${b} = ${5 * b}$. Use this fact to find $${a} \\times ${b}$.`, hint: `${a} × ${b} is ${a - 5} more group${a > 6 ? "s" : ""} of ${b} than 5 × ${b}.`,
    solution: `$${a} \\times ${b} = 5 \\times ${b} + ${a - 5} \\times ${b} = ${5 * b} + ${(a - 5) * b} = ${p}$. (Adding just $${a - 5}$ to $${5 * b}$ gives $${5 * b + a - 5}$: you must add ${a - 5} group${a > 6 ? "s" : ""} of ${b}.)`,
  }, p, [5 * b + a - 5, 5 * b + b, p + b, p - b]);
  if (k === 2) {
    const c = ri(r, 6, 10);
    return ask(r, mode, {
      prompt: `Fill in the box.$$${a} \\times ${c} = ${a} \\times 5 + ${a} \\times \\square$$`, hint: `Split ${c} into 5 and another number.`,
      solution: `$${c} = 5 + ${c - 5}$, so $${a} \\times ${c} = ${a} \\times 5 + ${a} \\times ${c - 5} = ${5 * a} + ${a * (c - 5)} = ${a * c}$. The box is $${c - 5}$.`,
    }, c - 5, [c, 5, c + 5, a]);
  }
  return ask(r, mode, {
    prompt: `$${a - 1} \\times ${b} = ${(a - 1) * b}$. What is $${a} \\times ${b}$?`, hint: `One more group of ${b}.`,
    solution: `$${a} \\times ${b}$ is one more group of ${b} than $${a - 1} \\times ${b}$: $${(a - 1) * b} + ${b} = ${p}$. (Adding $1$ gives $${(a - 1) * b + 1}$, which is wrong.)`,
  }, p, [(a - 1) * b + 1, (a - 1) * b + a, p + b]);
});

const known89 = generator(4, (r, k, mode) => {
  const b = ri(r, 3, 10);
  if (k === 0) return ask(r, mode, {
    prompt: `$4 \\times ${b} = ${4 * b}$. Use doubling to find $8 \\times ${b}$.`, hint: "8 is double 4.",
    solution: `8 groups is double 4 groups: $8 \\times ${b} = ${4 * b} + ${4 * b} = ${8 * b}$. (Adding $4$ instead gives $${4 * b + 4}$.)`,
  }, 8 * b, [4 * b + 4, 4 * b + 8, 8 * b + b, 8 * b - b]);
  if (k === 1) return ask(r, mode, {
    prompt: `Fill in the box.$$9 \\times ${b} = 10 \\times ${b} - \\square$$`, hint: "9 groups is one group fewer than 10 groups.",
    solution: `$9 \\times ${b}$ is 10 groups of ${b} take away one group of ${b}: $${10 * b} - ${b} = ${9 * b}$. The box is $${b}$ (not $1$: you take away a whole group).`,
  }, b, [1, 9, 10, b + 1]);
  if (k === 2) return ask(r, mode, {
    prompt: `$10 \\times ${b} = ${10 * b}$. Use this fact to find $9 \\times ${b}$.`, hint: `Take away one group of ${b}.`,
    solution: `$9 \\times ${b} = 10 \\times ${b} - ${b} = ${10 * b} - ${b} = ${9 * b}$. (Taking away $1$ gives $${10 * b - 1}$; take away a whole group of ${b}.) Check: the digits of $${9 * b}$ add up to $9$${b === 10 ? " (for 90, 9 + 0 = 9)" : ""}.`,
  }, 9 * b, [10 * b - 1, 10 * b - 9, 10 * b + b]);
  return ask(r, mode, {
    prompt: `$7 \\times ${b} = ${7 * b}$. What is $8 \\times ${b}$?`, hint: `One more group of ${b}.`,
    solution: `$8 \\times ${b} = 7 \\times ${b} + ${b} = ${7 * b} + ${b} = ${8 * b}$. (Adding $1$ gives $${7 * b + 1}$; adding $8$ gives $${7 * b + 8}$.)`,
  }, 8 * b, [7 * b + 1, 7 * b + 8, 8 * b + 8]);
});

// ================================================================ arrays and equal groups
const GROUP_THINGS: [string, string][] = [["plates", "strawberries"], ["bags", "marbles"], ["vases", "flowers"], ["boxes", "cupcakes"], ["nests", "eggs"], ["bowls", "cherries"], ["tanks", "fish"], ["jars", "buttons"]];
const arrays = (T: number[]) => generator(2, (r, k, mode) => {
  const a = pick(r, T), b = ri(r, 3, 9), col = dotColor(r);
  if (k === 0) {
    const [R, C] = r() < 0.5 ? [a, b] : [b, a], p = R * C;
    const base = {
      image: dotArray(R, C, col), hint: "Count the rows and how many are in each row.",
      solution: `There are ${R} rows with ${C} dots in each row: $${R} \\times ${C} = ${p}$ dots. (The rows and columns are multiplied, not added: $${R} + ${C} = ${R + C}$ only counts one row and one column.)`,
    };
    if (mode === "typed") return ask(r, mode, { ...base, prompt: "How many dots are in the array?" }, p, []);
    return choose(r, { ...base, prompt: "Which number sentence tells how many dots are in the array?" },
      `$${R} \\times ${C} = ${p}$`, [`$${R} + ${C} = ${R + C}$`, `$${R} \\times ${C + 1} = ${R * (C + 1)}$`, `$${R - 1} \\times ${C} = ${(R - 1) * C}$`]);
  }
  const g = ri(r, 3, 9), [box, what] = pick(r, GROUP_THINGS), p = g * a;
  return ask(r, mode, {
    prompt: `There are ${g} ${box} with ${a} ${what} in each. How many ${what} are there in all?`, image: groupsPic(g, a, col),
    hint: `${g} groups of ${a}.`, solution: `${g} equal groups of ${a}: $${g} \\times ${a} = ${p}$ ${what}. ${addNote(a, g)}`,
  }, p, [g + a, p - a, p + a]);
});

// ================================================================ multiplying by tens
const tens = (T: number[]) => generator(3, (r, k, mode) => {
  const a = pick(r, T), t = ri(r, 2, 9), p = a * t * 10, x = k === 1 ? `${t * 10} \\times ${a}` : `${a} \\times ${t * 10}`;
  const prompt = k === 2 ? `Think of tens: $${a} \\times ${t}$ tens $=$ how many? Find $${a} \\times ${t * 10}$.` : `$${x} = ?$`;
  return ask(r, mode, {
    prompt, hint: `${t * 10} is ${t} tens.`,
    solution: `$${t * 10}$ is ${t} tens, so $${x}$ is $${a} \\times ${t} = ${a * t}$ tens $= ${N(p)}$. (Forgetting the zero gives $${a * t}$; adding gives $${a + t * 10}$.)`,
  }, p, [a * t, a * t * 100, a + t * 10, p + 10 * a]);
});

// ================================================================ word problems
const WORD: ((a: number, b: number, n: string) => [string, string])[] = [
  (a, b, n) => [`${n} buys ${b} packs of juice. Each pack has ${a} boxes of juice. How many boxes of juice does ${n} buy?`, "boxes"],
  (a, b, n) => [`The hall has ${b} rows of chairs with ${a} chairs in each row. How many chairs are there?`, "chairs"],
  (a, b, n) => [`${n} puts ${a} stickers on each page of an album and fills ${b} pages. How many stickers does ${n} use?`, "stickers"],
  (a, b, n) => [`A coach makes ${b} teams with ${a} players on each team. How many players are there?`, "players"],
  (a, b, n) => [`Each bracelet uses ${a} beads. ${n} makes ${b} bracelets. How many beads does ${n} use?`, "beads"],
  (a, b, n) => [`A baker fills ${b} trays with ${a} muffins on each tray. How many muffins are there?`, "muffins"],
];
const word = (T: number[]) => generator(WORD.length, (r, k, mode) => {
  const a = pick(r, T), b = ri(r, 3, 10), [prompt, unit] = WORD[k](a, b, name(r));
  return ask(r, mode, {
    prompt, hint: `${b} equal groups of ${a}: multiply.`,
    solution: `${b} groups of ${a}: $${b} \\times ${a} = ${a * b}$ ${unit}. ${addNote(a, b)}`,
  }, a * b, [a + b, a * (b - 1), a * b + a]);
});

// ================================================================ A6.3 division: missing numbers
const missingFactor = generator(3, (r, k, mode) => {
  const a = ri(r, 6, 9), b = ri(r, 2, 10), p = a * b;
  const sent = k === 0 ? `\\square \\times ${a} = ${p}` : k === 1 ? `${a} \\times \\square = ${p}` : `${p} = ${a} \\times \\square`;
  return ask(r, mode, {
    prompt: `What number goes in the box?$$${sent}$$`, hint: `How many ${a}s make ${p}? Count on by ${a}s or divide.`,
    solution: `Count on by ${a}s until you reach $${p}$: $${seq(a, b)}$. That is ${b} groups of ${a}, so the box is $${b}$. It is the same as $${p} \\div ${a} = ${b}$. (Subtracting gives $${p} - ${a} = ${p - a}$, which is wrong.)`,
  }, b, [p - a, p + a, b + 1, b - 1]);
});
const relatedDiv = generator(3, (r, k, mode) => {
  const a = ri(r, 6, 9), b = ri(r, 2, 10), p = a * b;
  const prompt = k === 0 ? `$${b} \\times ${a} = ${p}$. So $${p} \\div ${a} = ?$` : k === 1 ? `$${p} \\div ${a} = ?$` : `Divide $${p}$ by $${a}$.`;
  return ask(r, mode, {
    prompt, hint: `Think: what number times ${a} is ${p}?`,
    solution: `$${b} \\times ${a} = ${p}$, so $${p} \\div ${a} = ${b}$. Division undoes multiplication. (Check: $${b} \\times ${a} = ${p}$.)`,
  }, b, [p - a, b + 1, a, b - 1]);
});
const family = generator(2, (r, k) => {
  const a = ri(r, 6, 9), b = pick(r, [2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== a)), p = a * b;
  const right = [`$${a} \\times ${b} = ${p}$`, `$${b} \\times ${a} = ${p}$`, `$${p} \\div ${a} = ${b}$`, `$${p} \\div ${b} = ${a}$`];
  const bad = k === 0 ? pick(r, [`$${a} \\div ${p} = ${b}$`, `$${b} \\div ${a} = ${p}$`]) : pick(r, [`$${p} \\div ${a} = ${b + 1}$`, `$${a} + ${b} = ${p}$`]);
  const shown = shuffle(r, right).slice(0, 3);
  return choose(r, {
    prompt: `Which number sentence is NOT in the fact family of $${a}$, $${b}$ and $${p}$?`, hint: "In a fact family, the biggest number is the product; you divide the product by one factor to get the other.",
    solution: `The fact family is $${a} \\times ${b} = ${p}$, $${b} \\times ${a} = ${p}$, $${p} \\div ${a} = ${b}$ and $${p} \\div ${b} = ${a}$. ${bad} is not one of them${k === 0 ? `: you divide the product $${p}$, not a factor` : ""}.`,
  }, bad, shown);
});
const DIVWORD: ((p: number, a: number, n: string) => [string, string])[] = [
  (p, a, n) => [`${n} shares ${p} stickers equally among ${a} friends. How many stickers does each friend get?`, "stickers"],
  (p, a, n) => [`${p} children stand in ${a} equal lines. How many children are in each line?`, "children"],
  (p, a, n) => [`${n} puts ${p} photos into an album, ${a} photos on each page. How many pages does ${n} fill?`, "pages"],
  (p, a, n) => [`A farmer packs ${p} eggs into boxes of ${a}. How many boxes does the farmer fill?`, "boxes"],
  (p, a, n) => [`A ribbon ${p} cm long is cut into pieces ${a} cm long. How many pieces are there?`, "pieces"],
];
const divWord = generator(DIVWORD.length, (r, k, mode) => {
  const a = ri(r, 6, 9), b = ri(r, 3, 10), p = a * b, [prompt, unit] = DIVWORD[k](p, a, name(r));
  return ask(r, mode, {
    prompt, hint: `Divide: how many ${a}s make ${p}?`,
    solution: `$${p} \\div ${a} = ${b}$ ${unit}, because $${b} \\times ${a} = ${p}$. (Subtracting gives $${p - a}$; multiplying gives $${p * a}$.)`,
  }, b, [p - a, p * a, b + 1]);
});

// ================================================================ A6.4 challenge
const LCM_THINGS = ["pencils", "stickers", "marbles", "cookies", "beads", "cards"];
const lcmQ = generator(4, (r, k, mode) => {
  const sets = k === 3 ? [[4, 6, 9], [6, 8, 9], [3, 8, 9], [6, 7, 2], [4, 6, 8], [2, 6, 9]] : [[6, 8], [6, 9], [4, 6], [8, 12], [6, 10], [9, 12], [4, 10], [6, 4], [8, 6], [9, 6]];
  const ds = pick(r, sets), what = pick(r, LCM_THINGS), L = ds.reduce((x, y) => lcm(x, y));
  const rem = k === 1 ? ri(r, 1, Math.min(...ds) - 1) : 0, above = k === 2 ? L * ri(r, 1, 3) + ri(r, 1, L - 1) : 0;
  let n = 1;
  while (!(n > above && ds.every((d) => n % d === rem))) n++; // brute force: the least such number
  const who = ds.map((d) => `${d}`).join(ds.length === 2 ? " or " : ", ").replace(/, (\d+)$/, ", or $1");
  const prompt = `A bag of ${what} can be shared equally among ${who} children${rem ? `, with ${rem} left over each time` : " with none left over"}. What is the ${above ? `least number of ${what} the bag could hold if it holds more than ${above}` : `least number of ${what} the bag could hold`}?`;
  const big = Math.max(...ds), rest = ds.filter((d) => d !== big);
  const solution = `${rem ? `Take away the ${rem} left over: the rest must be` : "The number must be"} in the ${ds.join(", ")} times tables. Count by ${big}s: $${seq(big, L / big)}$. The first of these that can also be shared equally by ${rest.join(" and ")} is $${L}$, the least common multiple${above ? `; the common multiples are $${L}, ${2 * L}, ${3 * L}, ${4 * L}, \\dots$ and the first one more than ${above} is $${n - rem}$` : ""}.${rem ? ` Add the ${rem} left over: $${n - rem} + ${rem} = ${n}$.` : ""} (Multiplying $${ds.join(" \\times ")} = ${ds.reduce((x, y) => x * y)}$ gives a common multiple, but not the least.)`;
  return ask(r, mode, { prompt, hint: "List the multiples of each number and find the first one they share.", solution },
    n, [ds.reduce((x, y) => x * y) + rem, n - rem + (rem ? 0 : L), n + L, ds.reduce((x, y) => x + y) + rem]);
});

/** Two different numbers (both > 1) with a given product; clues added until only one pair fits (checked by brute force). */
type Clue = { s: string; ok: (x: number, y: number) => boolean };
const mystery = generator(4, (r, k, mode) => {
  for (;;) {
    const P = pick(r, [24, 36, 40, 42, 48, 54, 56, 60, 63, 64, 72, 80, 84, 90, 96, 108, 120]);
    const pairs: [number, number][] = [];
    for (let x = 2; x * x < P; x++) if (P % x === 0) pairs.push([x, P / x]);
    if (pairs.length < 3) continue;
    const [a, b] = pick(r, pairs), par = (x: number) => (x % 2 ? "odd" : "even"), L = b + ri(r, 1, 4), G = Math.max(1, a - ri(r, 1, 3));
    const clues: Clue[] = [
      a % 2 === b % 2 ? { s: `Both numbers are ${par(a)}.`, ok: (x, y) => x % 2 === a % 2 && y % 2 === a % 2 } : { s: "One number is odd and the other is even.", ok: (x, y) => x % 2 !== y % 2 },
      { s: `Both numbers are less than ${L}.`, ok: (_x, y) => y < L },
      { s: `Both numbers are greater than ${G}.`, ok: (x) => x > G },
    ];
    const tt = [6, 7, 8, 9].filter((t) => a % t === 0 || b % t === 0);
    if (tt.length) { const t = pick(r, tt); clues.push({ s: `At least one of the numbers is in the ${t} times table.`, ok: (x, y) => x % t === 0 || y % t === 0 }); }
    if (k === 3) clues.push({ s: `The two numbers are ${b - a} apart.`, ok: (x, y) => y - x === b - a });
    const used: Clue[] = [];
    const fits = () => pairs.filter(([x, y]) => used.every((c) => c.ok(x, y)));
    for (const c of shuffle(r, clues)) {
      const now = fits();
      if (now.length === 1) break;
      if (now.some(([x, y]) => !c.ok(x, y))) used.push(c);
    }
    if (fits().length !== 1 || used.length < (k === 0 ? 1 : 2)) continue;
    const others = pairs.filter(([x]) => x !== a);
    const why = (x: number, y: number) => used.find((c) => !c.ok(x, y))!.s.replace(/\.$/, "").replace(/^./, (m) => m.toLowerCase());
    return askFields(r, mode, {
      prompt: `Two different whole numbers, both greater than $1$, have a product of $${P}$. ${used.map((c) => c.s).join(" ")} What are the two numbers? (Smaller number first.)`,
      hint: `List every pair of numbers that multiply to ${P}, then test each pair with the clues.`,
      solution: `Pairs with product $${P}$: ${pairs.map(([x, y]) => `$${x} \\times ${y}$`).join(", ")}. ${others.map(([x, y]) => `$${x}$ and $${y}$ do not fit (the clue "${why(x, y)}" fails)`).join("; ")}. Only $${a}$ and $${b}$ fit every clue.`,
    }, [{ label: "smaller number", answer: a }, { label: "larger number", answer: b }], ([x, y]) => `$${x}$ and $${y}$`, others.map(([x, y]) => [x, y]));
  }
});

/** Buying and selling in two batches: overall gain or loss, or the least whole-dollar price that avoids a loss. */
const ITEMS = ["kites", "plants", "toy cars", "bracelets", "mugs", "picture books", "yo-yos", "caps"];
const money = generator(2, (r, k, mode) => {
  const who = name(r), it = pick(r, ITEMS), n1 = ri(r, 3, 9), c1 = ri(r, 4, 9), n2 = ri(r, 3, 9), c2 = ri(r, 4, 9);
  if (k === 0) {
    let s1: number, s2: number;
    do {
      s1 = c1 + ri(r, 1, 3); s2 = c2 - ri(r, 1, 3);
      if (r() < 0.5) { s1 = c1 - ri(r, 1, 3); s2 = c2 + ri(r, 1, 3); }
    } while (n1 * (s1 - c1) + n2 * (s2 - c2) === 0);
    const g1 = n1 * (s1 - c1), g2b = n2 * (s2 - c2), NET = g1 + g2b, amt = Math.abs(NET), word = NET > 0 ? "made" : "lost";
    const say = (v: number) => (v > 0 ? `made ${D(v)}` : `lost ${D(-v)}`);
    const solution = `First ${n1} ${it}: bought for $${n1} \\times ${c1} = ${n1 * c1}$, sold for $${n1} \\times ${s1} = ${n1 * s1}$, so ${who} ${say(g1)}. Next ${n2}: bought for $${n2} \\times ${c2} = ${n2 * c2}$, sold for $${n2} \\times ${s2} = ${n2 * s2}$, so ${who} ${say(g2b)}. In all: ${NET > 0 ? `${D(Math.max(g1, g2b))} made and ${D(-Math.min(g1, g2b))} lost` : `${D(-Math.min(g1, g2b))} lost and ${D(Math.max(g1, g2b))} made`}, so ${who} ${say(NET)}. (Just adding the two amounts, ${D(Math.abs(g1) + Math.abs(g2b))}, forgets that one was a loss.)`;
    const prompt = `${who} buys ${n1} ${it} for ${D(c1)} each and sells them for ${D(s1)} each. Then ${who} buys ${n2} more ${it} for ${D(c2)} each and sells them for ${D(s2)} each. How much money does ${who} make or lose in all?`;
    if (mode === "typed") {
      return {
        prompt: prompt + ' Type "made" or "lost" and the amount, for example "made 5".', solution, placeholder: "made 5 / lost 5",
        accept: [`${word} ${amt}`], answerLabel: `${word} ${D(amt)}`, hint: "Work out the gain or loss on each batch, then combine them.",
        check: (s: string) => {
          const t = s.toLowerCase().replace(/[,$]/g, ""), num = t.match(/\d+/g);
          const up = /(made|make|gain|earn|profit|won)/.test(t), down = /(lost|lose|loss)/.test(t);
          return !!num && num.length === 1 && +num[0] === amt && (NET > 0 ? up && !down : down && !up);
        },
      };
    }
    return choose(r, { prompt, solution, hint: "Work out the gain or loss on each batch, then combine them." }, say(NET),
      [say(-NET), say(NET > 0 ? Math.abs(g1) + Math.abs(g2b) : -(Math.abs(g1) + Math.abs(g2b))), say(g1), say(g2b)].filter((s) => s !== say(NET)));
  }
  // break-even price for the second batch after a loss on the first
  const s1 = c1 - ri(r, 1, 3), loss = n1 * (c1 - s1), need = n1 * c1 + n2 * c2 - n1 * s1, p = Math.ceil(need / n2);
  return ask(r, mode, {
    prompt: `${who} bought ${n1} ${it} for ${D(c1)} each but could only sell them for ${D(s1)} each. Then ${who} bought ${n2} more ${it} for ${D(c2)} each. What is the least price, in whole dollars, that ${who} must sell each of the ${n2} new ${it} for so that ${who} does not lose money overall?`,
    hint: "Find the loss on the first batch. The new batch must pay back its own cost and that loss.",
    solution: `Loss on the first batch: $${n1} \\times ${c1} - ${n1} \\times ${s1} = ${n1 * c1} - ${n1 * s1} = ${loss}$ dollars. The ${n2} new ${it} cost $${n2} \\times ${c2} = ${n2 * c2}$ dollars. Selling them must bring in at least $${n2 * c2} + ${loss} = ${need}$ dollars. ${need % n2 === 0 ? `$${need} \\div ${n2} = ${p}$, so each must sell for ${D(p)}.` : `$${n2} \\times ${p - 1} = ${n2 * (p - 1)}$ is not enough, but $${n2} \\times ${p} = ${n2 * p}$ is, so the least whole-dollar price is ${D(p)}.`} (Selling at ${D(c2)} only pays back the new ${it}, not the earlier loss.)`,
  }, p, [c2, p - 1, need, c2 + (c1 - s1)], { unit: "dollars", fmt: (v) => D(v), label: D(p) });
});

/** Count an array with a block missing: whole array minus the empty block. */
const holeArray = generator(3, (r, k, mode) => {
  const R = ri(r, 6, 9), C = ri(r, 6, 9), h = ri(r, 2, 3), w = ri(r, 2, 4);
  const r0 = k === 0 ? 0 : k === 1 ? R - h : ri(r, 1, R - h - 1), c0 = k === 0 ? C - w : k === 1 ? 0 : ri(r, 1, C - w - 1);
  const ans = R * C - h * w;
  return ask(r, mode, {
    prompt: "Some dots are missing from this array. How many dots are there? Use multiplication instead of counting one by one.",
    image: dotArray(R, C, dotColor(r), { r0, c0, h, w }), hint: "Count the whole array as if it were full, then take away the empty part.",
    solution: `If the array were full it would have $${R} \\times ${C} = ${R * C}$ dots. The empty part is $${h} \\times ${w} = ${h * w}$ dots. So there are $${R * C} - ${h * w} = ${ans}$ dots. (Taking away only $${h} + ${w} = ${h + w}$ gives $${R * C - h - w}$.)`,
  }, ans, [R * C, R * C - h - w, ans - R, ans + h]);
});

export const A6: Chapter = {
  n: 0, key: "a6", title: "Multiplication Tables of 6, 7, 8, and 9", question: "How can you use facts you know to multiply and divide by 6, 7, 8 and 9?",
  lessons: [
    { id: "A6.1", title: "Multiplying by 6 and 7", objective: "Find facts of 6 and 7 by skip counting and by known facts (7 × 6 = 5 × 6 + 2 × 6), with arrays, groups and tens.", sources: [facts([6, 7]), skip([6, 7]), known67, arrays([6, 7]), tens([6, 7]), word([6, 7])] },
    { id: "A6.2", title: "Multiplying by 8 and 9", objective: "Find facts of 8 and 9 by doubling, by 10 groups minus one, with arrays, groups, tens and word problems.", sources: [facts([8, 9]), skip([8, 9]), known89, arrays([8, 9]), tens([8, 9]), word([8, 9])] },
    { id: "A6.3", title: "Division: Finding the Missing Number", objective: "Find missing factors and use related multiplication facts to divide by 6, 7, 8 and 9.", sources: [missingFactor, relatedDiv, family, divWord] },
    { id: "A6.4", title: "Challenge", objective: "Common multiples, clue puzzles about factor pairs, money made or lost over two batches, and counting arrays with a part missing.", sources: [lcmQ, mystery, money, holeArray] },
  ],
};
