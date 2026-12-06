// Grade 3, Book A, Chapter A3 — Addition up to 10,000: without and with
// regrouping (ones, tens, hundreds), missing digits, real-world problems,
// and a Challenge lesson (letter puzzles, plus signs in a digit string,
// digit cards, clever pairing, choosing numbers from a list).
// Original problems; numbers and contexts are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { N, M, ask, askFields, choose, digits, sum, name, names, PLACES, columnOf, columnTex, solveColumn, type Cell } from "./pictures-booka1";

// ---------------------------------------------------------------- helpers
/** carries[i]: does column i (0 = ones) make a ten when adding a and b? */
export function carries(a: number, b: number): boolean[] {
  const out: boolean[] = []; let c = 0;
  for (let i = 0; i < 4; i++) { const s = Math.floor(a / 10 ** i) % 10 + Math.floor(b / 10 ** i) % 10 + c; c = s >= 10 ? 1 : 0; out.push(!!c); }
  return out;
}
/** Adding each column but never regrouping (the "forgot to carry" answer). */
export const noCarry = (a: number, b: number) => { let v = 0; for (let i = 0; i < 4; i++) v += ((Math.floor(a / 10 ** i) % 10 + Math.floor(b / 10 ** i) % 10) % 10) * 10 ** i; return v; };
/** Random a (da digits) + b (db digits) whose regrouping pattern is exactly `want` (ones, tens, hundreds), sum ≤ 9,999. */
function pair(r: Rng, da: number, db: number, want: boolean[]): [number, number] {
  for (;;) {
    const a = ri(r, 10 ** (da - 1), 10 ** da - 1), b = ri(r, 10 ** (db - 1), 10 ** db - 1);
    if (a + b > 9999) continue;
    const c = carries(a, b);
    if (want.every((w, i) => w === c[i])) return [a, b];
  }
}
const carryNote = (a: number, b: number) => {
  const c = carries(a, b), where = c.slice(0, 3).map((x, i) => (x ? PLACES[i] : "")).filter(Boolean);
  return where.length ? ` Regroup in the ${where.join(" and ")}: 10 ${where[0]} make 1 ${PLACES[PLACES.indexOf(where[0] as typeof PLACES[number]) + 1].slice(0, -1)}${where.length > 1 ? ", and so on" : ""}.` : " No column makes ten, so there is no regrouping.";
};
/** Column-by-column working for a + b. */
function addSteps(a: number, b: number): string {
  const steps: string[] = []; let c = 0;
  const len = String(a + b).length;
  for (let i = 0; i < Math.max(String(a).length, String(b).length); i++) {
    const x = Math.floor(a / 10 ** i) % 10, y = Math.floor(b / 10 ** i) % 10, s = x + y + c;
    steps.push(`${PLACES[i]}: $${x} + ${y}${c ? " + 1" : ""} = ${s}$${s >= 10 ? ` → write $${s % 10}$, regroup $1$` : ""}`);
    c = s >= 10 ? 1 : 0;
  }
  if (c && len > Math.max(String(a).length, String(b).length)) steps.push(`${PLACES[len - 1]}: $1$`);
  return steps.join("; ");
}
function columnAdd(r: Rng, mode: AnswerMode, a: number, b: number, hint: string): Problem {
  const ans = a + b, shift = String(b).length < String(a).length ? a + b * 10 : ans + 1000;
  return ask(r, mode, {
    prompt: `Add.\n${columnOf(a, b, "+")}`,
    hint, solution: `${addSteps(a, b)}. So $${N(a)} + ${N(b)} = ${N(ans)}$.${carryNote(a, b)}`,
  }, ans, [noCarry(a, b), shift, ans + 100, ans - 10]);
}

// ================================================================ A3.1 Without regrouping
const SIZES: [number, number][] = [[3, 3], [4, 3], [4, 4], [4, 2]];
const addPlain = generator(4, (r, k, mode) => { const [a, b] = pair(r, ...SIZES[k], [false, false, false]); return columnAdd(r, mode, a, b, "Add the ones, then the tens, then the hundreds, then the thousands."); });
const addPlaces = generator(4, (r, k, mode) => {
  const [a, b] = pair(r, 4, k < 2 ? 4 : 3, [false, false, false]), s = a + b, d = digits(s);
  const base = {
    prompt: `Add by place value: $${N(a)} + ${N(b)}$. How many thousands, hundreds, tens and ones are in the sum?`,
    solution: `Thousands: $${Math.floor(a / 1000)} + ${Math.floor(b / 1000)} = ${d[0]}$; hundreds: $${digits(a)[1]} + ${digits(b).at(-3)} = ${d[1]}$; tens: $${digits(a)[2]} + ${digits(b).at(-2)} = ${d[2]}$; ones: $${digits(a)[3]} + ${digits(b).at(-1)} = ${d[3]}$. The sum is ${M(s)}.`,
  };
  if (mode === "mc") return ask(r, mode, { ...base, prompt: `Add by place value: $${N(a)} + ${N(b)} = \\;?$` }, s, [s + 1000, s - 100, s + 10, noCarry(a, b) === s ? s + 1 : noCarry(a, b)]);
  return { ...base, fields: PLACES.slice().reverse().map((p, i) => ({ label: p, answer: d[i] })), answerLabel: `${M(s)}` };
});
const addHorizontal = generator(4, (r, k, mode) => {
  const [a, b] = pair(r, 4, [1, 2, 3, 4][k], [false, false, false]), ans = a + b;
  const wrongAlign = Number(String(b).padEnd(4, "0")) + a;
  return ask(r, mode, {
    prompt: `Find the sum: $${N(a)} + ${N(b)} = \\;?$`,
    hint: "Line up the ones under the ones before you add.",
    solution: `Line up the places: ones with ones, tens with tens. $${N(a)} + ${N(b)} = ${N(ans)}$.` + (String(b).length < 4 ? ` (Lining up $${N(b)}$ from the left would give ${M(wrongAlign)}, which is wrong.)` : ""),
  }, ans, [wrongAlign, ans + 100, ans + 10, ans + 1000]);
});

// ================================================================ A3.2 Regrouping ones and tens
const P2: boolean[][] = [[true, false, false], [false, true, false], [true, true, false], [true, false, false]];
const addOnesTens = generator(4, (r, k, mode) => { const [a, b] = pair(r, k === 3 ? 3 : 4, 3, P2[k]); return columnAdd(r, mode, a, b, "When a column makes 10 or more, regroup 10 of them into 1 of the next place."); });
const whichRegroup = generator(5, (r, k) => {
  const PAT: boolean[][] = [[true, false, false], [false, true, false], [true, true, false], [false, false, true], [false, false, false]];
  const [a, b] = pair(r, 4, k === 3 ? 4 : 3, PAT[k]);
  const label = (c: boolean[]) => { const w = c.map((x, i) => (x ? PLACES[i] : "")).filter(Boolean); return w.length ? `the ${w.join(" and the ")}` : "no column: there is no regrouping"; };
  const right = label(PAT[k]);
  return choose(r, {
    prompt: `In which place${PAT[k].filter(Boolean).length === 1 ? "" : "s"} do you need to regroup to find $${N(a)} + ${N(b)}$?`,
    hint: "Add each column, starting at the ones. Remember any 1 you regrouped.",
    solution: `${addSteps(a, b)}. So you regroup in ${right.replace("no column: there is no regrouping", "no column")}. The sum is ${M(a + b)}.`,
  }, right, PAT.filter((_, i) => i !== k).map(label).concat(["the ones and the hundreds"]));
});
const addSmall = generator(4, (r, k, mode) => {
  const [a, b] = pair(r, 3, k < 2 ? 3 : 2, k % 2 === 0 ? [true, false, false] : [true, true, false]), ans = a + b;
  return ask(r, mode, {
    prompt: `Find the sum: $${a} + ${b} = \\;?$`,
    solution: `${addSteps(a, b)}. So $${a} + ${b} = ${ans}$.${carryNote(a, b)}`,
  }, ans, [noCarry(a, b), ans + 10, ans - 10, ans + 100]);
});

// ================================================================ A3.3 Regrouping hundreds (and more)
const P3: boolean[][] = [[false, false, true], [true, false, true], [false, true, true], [true, true, true]];
const addHundreds = generator(4, (r, k, mode) => { const [a, b] = pair(r, 4, k === 0 ? 3 : 4, P3[k]); return columnAdd(r, mode, a, b, "10 hundreds make 1 thousand."); });
const toThousands = generator(4, (r, k, mode) => {
  const [a, b] = pair(r, 3, 3, [k % 2 === 1, k >= 2, true]), ans = a + b;
  return ask(r, mode, {
    prompt: `Find the sum: $${a} + ${b} = \\;?$`,
    hint: "The hundreds add up to more than 10 hundreds: that makes a thousand.",
    solution: `${addSteps(a, b)}. So $${a} + ${b} = ${N(ans)}$. The answer has 4 digits because the hundreds made a thousand.`,
  }, ans, [noCarry(a, b), ans - 1000, Number(`${Math.floor(a / 100) + Math.floor(b / 100)}${String(ans).slice(-2)}`), ans + 100]);
});
const addThree = generator(4, (r, k, mode) => {
  let xs: number[];
  do xs = [ri(r, 1000, 3999), ri(r, 100, 2999), k < 2 ? ri(r, 100, 999) : ri(r, 1000, 2999)]; while (sum(xs) > 9999);
  const ans = sum(xs);
  return ask(r, mode, {
    prompt: `Add: $${xs.map(N).join(" + ")} = \\;?$`,
    hint: "Add two of the numbers first, then add the third.",
    solution: `$${N(xs[0])} + ${N(xs[1])} = ${N(xs[0] + xs[1])}$, then $${N(xs[0] + xs[1])} + ${N(xs[2])} = ${N(ans)}$.`,
  }, ans, [noCarry(noCarry(xs[0], xs[1]), xs[2]), ans + 100, ans - 100, ans + 10]);
});

// ================================================================ A3.4 Missing digits
/** Hide `n` digits of a + b = s as boxes (unique answer checked by brute force). */
function hidePuzzle(r: Rng, op: "+" | "-", n: number, where: ("top" | "bottom" | "result")[]) {
  for (;;) {
    let a: number, b: number;
    if (op === "+") { a = ri(r, 1000, 8999); b = ri(r, 100, 9999 - a); } else { a = ri(r, 2000, 9999); b = ri(r, 100, a - 100); }
    const res = op === "+" ? a + b : a - b;
    const rows: Cell[][] = [digits(a), digits(b), digits(res)];
    const hidden: { row: number; col: number; answer: number }[] = [];
    const used = new Set<number>();
    for (let j = 0; j < n; j++) {
      const row = ["top", "bottom", "result"].indexOf(pick(r, where)), len = rows[row].length;
      let col = ri(r, 0, len - 1), tries = 0;
      while (used.has(len - col) && tries++ < 10) col = ri(r, 0, len - 1); // different places
      used.add(len - col);
      if (typeof rows[row][col] !== "number") continue;
      hidden.push({ row, col, answer: rows[row][col] as number });
      rows[row][col] = `?${j}`;
    }
    if (hidden.length !== n) continue;
    const sols = solveColumn(rows[0], rows[1], rows[2], op);
    if (sols.length !== 1) continue;
    return { a, b, res, rows, hidden };
  }
}
const ROWNAME = ["top number", "second number", "answer"];
function missingProblem(r: Rng, mode: AnswerMode, op: "+" | "-", n: number, where: ("top" | "bottom" | "result")[]): Problem {
  const { a, b, res, rows, hidden } = hidePuzzle(r, op, n, where);
  const lab = (h: { row: number; col: number }) => `${PLACES[rows[h.row].length - 1 - h.col]} digit of the ${ROWNAME[h.row]}`;
  const sorted = [...hidden].sort((x, y) => x.row - y.row || x.col - y.col);
  const sign = op === "+" ? "+" : "-";
  const base = {
    prompt: `Find the missing digit${n > 1 ? "s" : ""}.${n === 1 ? " What digit goes in the box?" : ""}\n${columnTex(rows[0], rows[1], rows[2], op)}`,
    hint: "Work one column at a time, starting at the ones. Remember regrouping!",
    solution: `The complete ${op === "+" ? "addition" : "subtraction"} is $${N(a)} ${sign} ${N(b)} = ${N(res)}$. ${sorted.map((h) => `The ${lab(h)} is $${h.answer}$.`).join(" ")} Check: ${op === "+" ? `$${N(a)} + ${N(b)} = ${N(res)}$` : `$${N(res)} + ${N(b)} = ${N(a)}$`}.`,
  };
  if (n === 1) {
    const h = sorted[0];
    return ask(r, mode, { ...base, }, h.answer, [(h.answer + 1) % 10, (h.answer + 9) % 10, (10 - h.answer) % 10, 9 - h.answer], { fmt: (v) => `$${v}$` });
  }
  return askFields(r, mode, base, sorted.map((h) => ({ label: lab(h), answer: h.answer })), [sorted.map((h) => (h.answer + 1) % 10), sorted.map((h, i) => (i === 0 ? (h.answer + 9) % 10 : h.answer))]);
}
export { missingProblem };
const missing1 = generator(3, (r, k, mode) => missingProblem(r, mode, "+", 1, [["top"], ["bottom"], ["result"]][k] as ("top" | "bottom" | "result")[]));
const missing2 = generator(3, (r, k, mode) => missingProblem(r, mode, "+", 2, [["top", "bottom"], ["top", "result"], ["bottom", "result"]][k] as ("top" | "bottom" | "result")[]));

// ================================================================ A3.5 Real-world problems
const THINGS: [string, string][] = [["stickers", "collected"], ["stamps", "has"], ["beads", "used"], ["marbles", "has"], ["shells", "found"], ["cards", "has"], ["points", "scored"], ["steps", "walked"]];
const PLACES2 = ["a library", "a farm", "a toy shop", "a museum", "a zoo", "a bakery"];
const wordTotal = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), [thing, verb] = pick(r, THINGS);
  if (k === 0) {
    const [a, b] = pair(r, 4, pick(r, [3, 4]), [r() < 0.5, r() < 0.6, r() < 0.5]);
    return ask(r, mode, {
      prompt: `${p} ${verb} ${M(a)} ${thing}. ${q} ${verb} ${M(b)} ${thing}. How many ${thing} do they have altogether?`,
      hint: "Altogether means add.", solution: `$${N(a)} + ${N(b)} = ${N(a + b)}$. They have ${M(a + b)} ${thing} altogether.`,
    }, a + b, [noCarry(a, b), Math.abs(a - b), a + b + 100]);
  }
  if (k === 1) {
    const [a, d] = pair(r, 4, 3, [r() < 0.5, r() < 0.5, r() < 0.5]);
    return ask(r, mode, {
      prompt: `${p} has ${M(a)} ${thing}. ${q} has ${M(d)} more ${thing} than ${p}. How many ${thing} does ${q} have?`,
      hint: `"More than" here means ${q} has ${p}'s number and ${M(d)} extra.`, solution: `$${N(a)} + ${N(d)} = ${N(a + d)}$. ${q} has ${M(a + d)} ${thing}.`,
    }, a + d, [a - d, noCarry(a, d), a + d + 10]);
  }
  if (k === 2) {
    const place = pick(r, PLACES2), [a, b] = pair(r, 4, 4, [r() < 0.5, r() < 0.5, r() < 0.5]);
    return ask(r, mode, {
      prompt: `${place[0].toUpperCase() + place.slice(1)} had ${M(a)} visitors on Saturday and ${M(b)} visitors on Sunday. How many visitors came that weekend?`,
      solution: `Add: $${N(a)} + ${N(b)} = ${N(a + b)}$ visitors.`,
    }, a + b, [noCarry(a, b), Math.abs(a - b), a + b - 1000]);
  }
  let xs: number[];
  do xs = [ri(r, 1000, 4000), ri(r, 500, 3000), ri(r, 100, 999)]; while (sum(xs) > 9999);
  return ask(r, mode, {
    prompt: `A school printed ${M(xs[0])} red tickets, ${M(xs[1])} blue tickets and ${M(xs[2])} green tickets. How many tickets did it print in all?`,
    solution: `$${N(xs[0])} + ${N(xs[1])} + ${N(xs[2])} = ${N(sum(xs))}$ tickets.`,
  }, sum(xs), [xs[0] + xs[1], noCarry(noCarry(xs[0], xs[1]), xs[2]), sum(xs) + 100]);
});
const wordTwoStep = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), [thing] = pick(r, THINGS);
  if (k < 2) {
    const a = ri(r, 1000, 4400), d = ri(r, 120, 990), b = a + d;
    return ask(r, mode, {
      prompt: `${p} has ${M(a)} ${thing}. ${q} has ${M(d)} more ${thing} than ${p}. How many ${thing} do they have in all?`,
      hint: `First find how many ${q} has. Then add both amounts.`,
      solution: `${q}: $${N(a)} + ${N(d)} = ${N(b)}$. In all: $${N(a)} + ${N(b)} = ${N(a + b)}$. (${M(b)} is only ${q}'s ${thing}.)`,
    }, a + b, [b, a + d + d, a + b + 100]);
  }
  const s1 = ri(r, 1200, 4500), s2 = ri(r, 300, 2500), s3 = ri(r, 100, 900);
  const extra = k === 3 ? ` It also baked ${M(s3)} muffins on Monday.` : "";
  return ask(r, mode, {
    prompt: `A bakery baked ${M(s1)} rolls on Monday.${extra} On Tuesday it baked ${M(s2)} more rolls than on Monday. How many rolls did it bake on the two days?`,
    hint: "Find Tuesday's number of rolls first.",
    solution: `Tuesday: $${N(s1)} + ${N(s2)} = ${N(s1 + s2)}$ rolls. Both days: $${N(s1)} + ${N(s1 + s2)} = ${N(2 * s1 + s2)}$ rolls.${k === 3 ? ` (The muffins are not rolls, so ${M(s3)} is not needed.)` : ""}`,
  }, 2 * s1 + s2, [s1 + s2, s1 + s2 + s2, 2 * s1 + s2 + (k === 3 ? s3 : 100)]);
});

// ================================================================ A3.C Challenge
/** A letter puzzle: some digits of a op b = s replaced by letters (same letter = same digit, different letters =
 *  different digits), with exactly one solution. */
export function letterPuzzle(r: Rng, op: "+" | "-") {
  for (;;) {
    let a: number, b: number;
    if (op === "+") { a = ri(r, 1000, 8999); b = ri(r, 1000, 9999 - a); } else { a = ri(r, 3000, 9999); b = ri(r, 1000, a - 1000); }
    const s = op === "+" ? a + b : a - b, rows: Cell[][] = [digits(a), digits(b), digits(s)];
    const counts = new Map<number, number>();
    for (const row of rows) for (const d of row) counts.set(d as number, (counts.get(d as number) ?? 0) + 1);
    const choicesD = shuffle(r, [...counts.keys()].filter((d) => (counts.get(d) ?? 0) >= 2));
    const nl = ri(r, 2, 3);
    if (choicesD.length < nl) continue;
    const letters = ["A", "B", "C"], map = new Map<number, string>();
    choicesD.slice(0, nl).forEach((d, i) => map.set(d, letters[i]));
    const lrows = rows.map((row) => row.map((d) => map.get(d as number) ?? d));
    const hiddenCells = lrows.flat().filter((c) => typeof c === "string").length;
    if (hiddenCells < 4 || hiddenCells > 8) continue;
    const sols = solveColumn(lrows[0], lrows[1], lrows[2], op, true);
    if (sols.length !== 1) continue;
    const ans = [...map.entries()].map(([d, l]) => ({ label: l, answer: d })).sort((x, y) => x.label.localeCompare(y.label));
    return { a, b, s, rows: lrows, ans };
  }
}
const letters = generator(4, (r, _k, mode) => {
  const { a, b, s, rows, ans } = letterPuzzle(r, "+");
  return askFields(r, mode, {
    prompt: `Each letter stands for a digit. The same letter is always the same digit, and different letters are different digits. Find the letters.\n${columnTex(rows[0], rows[1], rows[2], "+")}`,
    hint: "Find a column with only one letter in it first. Remember that a column may get a 1 regrouped from the column to its right.",
    solution: `${ans.map((x) => `${x.label} = ${x.answer}`).join(", ")}: the addition is $${N(a)} + ${N(b)} = ${N(s)}$. Work column by column from the ones, using regrouping; no other digits work.`,
  }, ans, [ans.map((x) => (x.answer + 1) % 10), ans.map((x, i) => (i === 0 ? (x.answer + 2) % 10 : x.answer))]);
});
/** Split a digit string into numbers of 1–3 digits (no leading zeros). */
function randomSplit(r: Rng, ds: number[]): number[] {
  const parts: number[] = []; let i = 0;
  while (i < ds.length) {
    const len = Math.min(ds.length - i, ri(r, 1, 3));
    if (len > 1 && ds[i] === 0) { parts.push(0); i++; continue; }
    parts.push(Number(ds.slice(i, i + len).join(""))); i += len;
  }
  return parts;
}
export { randomSplit };
const plusSigns = generator(4, (r, k) => {
  for (;;) {
    const n = 6 + (k % 3), ds = Array.from({ length: n }, () => ri(r, 1, 9));
    const right = randomSplit(r, ds);
    if (right.length < 3 || right.every((x) => x < 10)) continue;
    const target = sum(right), wrong: number[][] = [];
    for (let t = 0; t < 40 && wrong.length < 3; t++) {
      const w = randomSplit(r, ds), s = w.join("+");
      if (sum(w) !== target && w.length >= 3 && !wrong.some((x) => x.join("+") === s)) wrong.push(w);
    }
    if (wrong.length < 3) continue;
    const show = (xs: number[]) => `$${xs.join(" + ")}$`;
    return choose(r, {
      prompt: `Put plus signs between the digits $${ds.join("\\,")}$ (keeping them in order) to make a sum of ${M(target)}. Which way works?`,
      hint: "Add up each choice. Bigger numbers (two or three digits together) make the sum grow fast.",
      solution: `${show(right)} $= ${N(target)}$. The other choices make ${wrong.map((w) => M(sum(w))).join(", ")}.`,
    }, show(right), wrong.map(show));
  }
});
function perms(xs: number[]): number[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
/** Calls f with every ordering of xs (Heap's algorithm, one array reused). */
export function eachPerm(xs: number[], f: (p: number[]) => void) {
  const a = [...xs], c = new Array(a.length).fill(0);
  f(a);
  for (let i = 0; i < a.length;) {
    if (c[i] < i) { const j = i % 2 ? c[i] : 0; [a[j], a[i]] = [a[i], a[j]]; f(a); c[i]++; i = 0; } else { c[i] = 0; i++; }
  }
}
const cardsSum = generator(4, (r, k, mode) => {
  const greatest = k % 2 === 0, len = greatest ? 3 : 4, cards = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 2 * len);
  if (k >= 2 && !cards.includes(0)) cards[0] = 0;
  let best = greatest ? -1 : Infinity, pairBest: [number, number] = [0, 0];
  eachPerm(cards, (p) => {
    if (p[0] === 0 || p[len] === 0) return;
    let x = 0, y = 0;
    for (let i = 0; i < len; i++) { x = x * 10 + p[i]; y = y * 10 + p[len + i]; }
    if (greatest ? x + y > best : x + y < best) { best = x + y; pairBest = [x, y]; }
  });
  const desc = [...cards].sort((a, b) => b - a), asc = [...cards].sort((a, b) => a - b);
  const oneBig = Number(desc.slice(0, len).join("")) + Number(desc.slice(len).join(""));
  const ascNZ = [...asc.filter((d) => d), ...asc.filter((d) => !d)];
  const lowFirst = asc[0] === 0 ? [ascNZ[0], 0, ...ascNZ.slice(1)] : asc;
  const oneSmall = Number(lowFirst.slice(0, len).join("")) + Number(lowFirst.slice(len).join(""));
  const naive = greatest ? oneBig : oneSmall;
  return ask(r, mode, {
    prompt: `Use each of these ${2 * len} digit cards exactly once to make two ${len}-digit numbers: $${cards.join(" \\quad ")}$\nWhat is the ${greatest ? "greatest" : "least"} possible sum of the two numbers?`,
    hint: greatest ? "The biggest digits should go in the biggest places of BOTH numbers." : "The smallest digits should go in the biggest places of BOTH numbers (but a number cannot start with 0).",
    solution: `Put the ${greatest ? "two biggest" : "two smallest non-zero"} digits in the ${len === 3 ? "hundreds" : "thousands"} places, the next two in the next places, and so on. For example $${N(pairBest[0])} + ${N(pairBest[1])} = ${N(best)}$.${naive !== best ? ` (Making one number as ${greatest ? "big" : "small"} as possible first and using the leftover digits for the other gives ${M(naive)}, which is ${greatest ? "less" : "more"}.)` : ""}`,
  }, best, [naive, best + 9, best + 90, best - 90].filter((x) => x !== best && x > 0));
});
const pairing = generator(4, (r, k, mode) => {
  const T = k < 2 ? 1000 : 100, np = 3 + (k % 2), xs: number[] = [];
  const unit = T === 1000 ? 10 : 1;
  for (let i = 0; i < np; i++) { const x = ri(r, 1, T / unit - 1) * unit; xs.push(x, T - x); }
  if (new Set(xs).size < xs.length) return ask(r, mode, { prompt: `Add: $${xs.map(N).join(" + ")}$`, solution: `Pair numbers that make ${M(T)}: the sum is ${M(np * T)}.` }, np * T, [np * T - T, np * T + T]);
  const shown = shuffle(r, xs), ans = np * T;
  return ask(r, mode, {
    prompt: `Find the sum in a clever way:\n$${shown.map(N).join(" + ")}$`,
    hint: `Look for pairs that make ${M(T)}.`,
    solution: `Pair them: ${Array.from({ length: np }, (_, i) => `$${N(xs[2 * i])} + ${N(xs[2 * i + 1])} = ${N(T)}$`).join(", ")}. ${np} pairs of ${M(T)} make ${M(ans)}.`,
  }, ans, [ans - T, ans + T, ans - unit * 10, ans + unit * 10]);
});
const chooseFromList = generator(4, (r, k, mode) => {
  const ds = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4), xs = shuffle(r, perms(ds)).slice(0, 5).map((p) => Number(p.join("")));
  const sorted = [...xs].sort((a, b) => b - a);
  const picks: [string, number][] = [["the greatest", 0], ["the least", 4], ["the second greatest", 1], ["the second least", 3], ["the third greatest", 2]];
  const [i, j] = [[0, 4], [0, 3], [1, 4], [4, 2]][k], ans = sorted[picks[i][1]] + sorted[picks[j][1]];
  if (ans > 9999) {
    const [hi, lo] = [Math.max(sorted[picks[i][1]], sorted[picks[j][1]]), Math.min(sorted[picks[i][1]], sorted[picks[j][1]])], d = hi - lo;
    return ask(r, mode, { prompt: `These numbers use the same four digits: $${xs.map(N).join("\\quad ")}$\nFind the difference between ${picks[i][0]} and ${picks[j][0]} number.`, solution: `Greatest to least: $${sorted.map(N).join(",\\ ")}$. $${N(hi)} - ${N(lo)} = ${N(d)}$.` }, d, [d + 100, d + 10, sorted[0] - sorted[4], hi + lo - 10000]);
  }
  return ask(r, mode, {
    prompt: `These numbers use the same four digits: $${xs.map(N).join("\\quad ")}$\nFind the sum of ${picks[i][0]} number and ${picks[j][0]} number.`,
    hint: "Order the numbers first.",
    solution: `Greatest to least: $${sorted.map(N).join(",\\ ")}$. ${picks[i][0][0].toUpperCase() + picks[i][0].slice(1)} is ${M(sorted[picks[i][1]])} and ${picks[j][0]} is ${M(sorted[picks[j][1]])}: $${N(sorted[picks[i][1]])} + ${N(sorted[picks[j][1]])} = ${N(ans)}$.`,
  }, ans, [sorted[0] + sorted[4], sorted[picks[i][1]] + sorted[(picks[j][1] + 1) % 5], noCarry(sorted[picks[i][1]], sorted[picks[j][1]])]);
});

export const A3: Chapter = {
  n: 0, key: "a3", title: "Addition up to 10,000", question: "How do you add numbers up to 10,000, with and without regrouping?",
  lessons: [
    { id: "A3.1", title: "Addition Without Regrouping", objective: "Add 3- and 4-digit numbers when no place makes ten.", sources: [addPlain, addPlaces, addHorizontal] },
    { id: "A3.2", title: "Regrouping Ones and Tens", objective: "Add with regrouping in the ones and tens.", sources: [addOnesTens, whichRegroup, addSmall] },
    { id: "A3.3", title: "Regrouping Hundreds", objective: "Add with regrouping in the hundreds (and in several places), including sums past 1,000.", sources: [addHundreds, toThousands, addThree] },
    { id: "A3.4", title: "Missing Digits", objective: "Use place value and regrouping to find missing digits in additions.", sources: [missing1, missing2] },
    { id: "A3.5", title: "Real-World Problems: Addition", objective: "Solve one- and two-step word problems by adding.", sources: [wordTotal, wordTwoStep] },
    { id: "A3.C", title: "Challenge", objective: "Solve letter puzzles, place plus signs, choose digits for the greatest or least sum, and add cleverly.", sources: [letters, plusSigns, cardsSum, pairing, chooseFromList] },
  ],
};
