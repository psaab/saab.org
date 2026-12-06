// Grade 3, Book A, Chapter A4 — Subtraction up to 10,000: without and with
// regrouping, subtracting across zeros, checking with addition, missing
// digits, real-world problems, and a Challenge lesson (letter puzzles,
// minus signs in a digit string, digit cards for the greatest/least
// difference, sum-and-one-part reasoning, working backward).
// Original problems; numbers and contexts are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { N, M, ask, askFields, choose, digits, sum, name, names, PLACES, columnOf, columnTex } from "./pictures-booka1";
import { missingProblem, letterPuzzle, randomSplit, eachPerm } from "./booka-a3";

// ---------------------------------------------------------------- helpers
const dig = (v: number, i: number) => Math.floor(v / 10 ** i) % 10;
/** borrows[i]: does column i (0 = ones) need to regroup from the next place when finding a − b? */
export function borrows(a: number, b: number): boolean[] {
  const out: boolean[] = []; let c = 0;
  for (let i = 0; i < 4; i++) { const need = dig(a, i) - c < dig(b, i); out.push(need); c = need ? 1 : 0; }
  return out;
}
/** "Subtract the smaller digit from the bigger" in every column. */
export const smallFromBig = (a: number, b: number) => { let v = 0; for (let i = 0; i < 4; i++) v += Math.abs(dig(a, i) - dig(b, i)) * 10 ** i; return v; };
/** Regrouped but forgot to take the 1 away from the next place. */
export const forgotReduce = (a: number, b: number) => { let v = 0; for (let i = 0; i < 4; i++) v += ((dig(a, i) - dig(b, i) + 10) % 10) * 10 ** i; return v; };
function pairSub(r: Rng, da: number, db: number, want: boolean[]): [number, number] {
  for (;;) {
    const a = ri(r, 10 ** (da - 1), 10 ** da - 1), b = ri(r, 10 ** (db - 1), Math.min(10 ** db - 1, a - 1));
    if (b < 10 ** (db - 1)) continue;
    const c = borrows(a, b);
    if (want.every((w, i) => w === c[i])) return [a, b];
  }
}
function subSteps(a: number, b: number): string {
  const steps: string[] = []; let c = 0;
  for (let i = 0; i < String(a).length; i++) {
    const orig = dig(a, i), y = dig(b, i), x = orig - c, need = x < y, top = x + (need ? 10 : 0);
    if (i >= String(b).length && !c) { steps.push(`${PLACES[i]}: $${orig}$`); continue; }
    const note = top !== orig ? `$${[orig, ...(c ? [x] : []), ...(need ? [top] : [])].join(" \\to ")}$ (regrouped), ` : "";
    steps.push(`${PLACES[i]}: ${note}$${top} - ${y} = ${top - y}$`);
    c = need ? 1 : 0;
  }
  return steps.join("; ");
}
function columnSub(r: Rng, mode: AnswerMode, a: number, b: number, hint: string): Problem {
  const ans = a - b, br = borrows(a, b).some(Boolean);
  return ask(r, mode, {
    prompt: `Subtract.\n${columnOf(a, b, "-")}`,
    hint, solution: `${subSteps(a, b)}. So $${N(a)} - ${N(b)} = ${N(ans)}$. Check: $${N(ans)} + ${N(b)} = ${N(a)}$.` + (br ? ` (Taking the smaller digit from the bigger one in each column would give ${M(smallFromBig(a, b))}, which is wrong.)` : ""),
  }, ans, [smallFromBig(a, b), forgotReduce(a, b), ans + 100, ans - 10, ans + 10]);
}

// ================================================================ A4.1 Without regrouping
const SIZES: [number, number][] = [[3, 3], [4, 3], [4, 4], [4, 2]];
const subPlain = generator(4, (r, k, mode) => { const [a, b] = pairSub(r, ...SIZES[k], [false, false, false, false]); return columnSub(r, mode, a, b, "Subtract the ones, then the tens, then the hundreds, then the thousands."); });
const subHorizontal = generator(4, (r, k, mode) => {
  const [a, b] = pairSub(r, 4, [1, 2, 3, 4][k], [false, false, false, false]), ans = a - b, shifted = a - Number(String(b).padEnd(4, "0"));
  return ask(r, mode, {
    prompt: `Find the difference: $${N(a)} - ${N(b)} = \\;?$`,
    hint: "Line up the ones under the ones.",
    solution: `Line up the places and subtract: $${N(a)} - ${N(b)} = ${N(ans)}$.` + (String(b).length < 4 && shifted >= 0 ? ` (Lining $${N(b)}$ up from the left would give ${M(shifted)}, which is wrong.)` : ""),
  }, ans, [shifted, ans + 100, ans - 1, a + b].filter((x) => x >= 0));
});
const subPlaces = generator(4, (r, k, mode) => {
  const [a, b] = pairSub(r, 4, k < 2 ? 4 : 3, [false, false, false, false]), s = a - b, d = digits(s).length < 4 ? [...Array(4 - String(s).length).fill(0), ...digits(s)] : digits(s);
  const base = {
    prompt: `Subtract by place value: $${N(a)} - ${N(b)}$. How many thousands, hundreds, tens and ones are left?`,
    solution: `${subSteps(a, b)}. The difference is ${M(s)}.`,
  };
  if (mode === "mc") return ask(r, mode, { ...base, prompt: `Subtract by place value: $${N(a)} - ${N(b)} = \\;?$` }, s, [a + b <= 9999 ? a + b : s + 1000, s + 100, s - 10]);
  return { ...base, fields: ["thousands", "hundreds", "tens", "ones"].map((p, i) => ({ label: p, answer: d[i] })), answerLabel: M(s) };
});

// ================================================================ A4.2 With regrouping
const PB: boolean[][] = [[true, false, false, false], [false, true, false, false], [true, true, false, false], [false, false, true, false], [true, false, true, false], [true, true, true, false]];
const subRegroup = generator(PB.length, (r, k, mode) => { const [a, b] = pairSub(r, 4, k % 2 ? 4 : 3, PB[k]); return columnSub(r, mode, a, b, "If the top digit is smaller, regroup 1 from the next place to the left."); });
const subRegroupSmall = generator(4, (r, k, mode) => {
  const [a, b] = pairSub(r, 3, k < 2 ? 3 : 2, [[true, false, false, false], [false, true, false, false], [true, true, false, false], [true, false, false, false]][k]), ans = a - b;
  return ask(r, mode, {
    prompt: `Find the difference: $${a} - ${b} = \\;?$`,
    solution: `${subSteps(a, b)}. So $${a} - ${b} = ${ans}$.`,
  }, ans, [smallFromBig(a, b), forgotReduce(a, b), ans + 10, ans - 10]);
});
const whichBorrow = generator(5, (r, k) => {
  const PAT = [[true, false, false, false], [false, true, false, false], [true, true, false, false], [false, false, true, false], [false, false, false, false]];
  const [a, b] = pairSub(r, 4, k === 3 ? 4 : 3, PAT[k]);
  const label = (c: boolean[]) => { const w = c.slice(0, 3).map((x, i) => (x ? PLACES[i] : "")).filter(Boolean); return w.length ? `the ${w.join(" and the ")}` : "no column: there is no regrouping"; };
  const right = label(PAT[k]);
  return choose(r, {
    prompt: `To find $${N(a)} - ${N(b)}$, in which column${PAT[k].filter(Boolean).length === 1 ? "" : "s"} must you regroup before subtracting?`,
    hint: "In each column, is the top digit smaller than the bottom digit (after any regrouping)?",
    solution: `${subSteps(a, b)}. So you regroup for ${right.replace("no column: there is no regrouping", "no column")}. The difference is ${M(a - b)}.`,
  }, right, PAT.filter((_, i) => i !== k).map(label).concat(["the ones and the hundreds"]));
});

// ================================================================ A4.3 Across zeros
const ZERO_FORMS = ["X000", "X00Y", "X0Y0", "XY00", "X0YZ", "XY0Z", "X00", "X0Y"];
function zeroNumber(r: Rng, form: string) {
  return Number(form.split("").map((c) => (c === "0" ? 0 : c === "X" ? ri(r, 2, 9) : ri(r, 1, 9))).join(""));
}
/** The "every 0 becomes 10, nothing is taken from the next place" mistake. */
const zerosAsTens = (a: number, b: number) => { let v = 0, c = 0; for (let i = 0; i < 4; i++) { const x = dig(a, i); let d: number; if (x === 0 && dig(b, i) > 0) { d = 10 - dig(b, i); } else { d = x - c - dig(b, i); c = 0; if (d < 0) { d += 10; c = 1; } } v += d * 10 ** i; } return v; };
const acrossZeros = generator(ZERO_FORMS.length, (r, k, mode) => {
  for (;;) {
    const a = zeroNumber(r, ZERO_FORMS[k]), lenB = String(a).length === 4 ? pick(r, [3, 4]) : 3;
    const b = ri(r, 10 ** (lenB - 1), Math.min(10 ** lenB - 1, a - 1));
    if (b < 10 ** (lenB - 1) || borrows(a, b).filter(Boolean).length < 2 || dig(b, 0) === 0) continue;
    const ans = a - b;
    return ask(r, mode, {
      prompt: `Subtract.\n${columnOf(a, b, "-")}`,
      hint: "When the place you need to regroup from is 0, go further left: e.g. 1 thousand = 10 hundreds, 1 hundred = 10 tens, 1 ten = 10 ones.",
      solution: `${subSteps(a, b)}. So $${N(a)} - ${N(b)} = ${N(ans)}$. Check: $${N(ans)} + ${N(b)} = ${N(a)}$. (A zero has nothing to lend: regroup from the first non-zero place to its left, and every zero in between becomes $9$.)`,
    }, ans, [zerosAsTens(a, b), smallFromBig(a, b), forgotReduce(a, b), ans + 100, ans - 100].filter((x) => x >= 0 && x !== ans));
  }
});
const regroupZeros = generator(4, (r, k) => {
  const th = ri(r, 2, 9), forms: [number, string, string[]][] = [
    [th * 1000, `${th - 1} thousands, 9 hundreds, 9 tens and 10 ones`, [`${th} thousands, 9 hundreds, 9 tens and 10 ones`, `${th - 1} thousands, 10 hundreds, 10 tens and 10 ones`, `${th - 1} thousands, 9 hundreds, 9 tens and 9 ones`]],
    [th * 1000 + 5, `${th - 1} thousands, 9 hundreds, 10 tens and 5 ones`, [`${th - 1} thousands, 10 hundreds, 10 tens and 5 ones`, `${th} thousands, 9 hundreds, 10 tens and 5 ones`, `${th - 1} thousands, 9 hundreds, 9 tens and 15 ones`]],
    [th * 100, `${th - 1} hundreds, 9 tens and 10 ones`, [`${th - 1} hundreds, 10 tens and 10 ones`, `${th} hundreds, 9 tens and 10 ones`, `${th - 1} hundreds, 9 tens and 9 ones`]],
    [th * 1000 + 300, `${th} thousands, 2 hundreds, 9 tens and 10 ones`, [`${th} thousands, 3 hundreds, 9 tens and 10 ones`, `${th} thousands, 2 hundreds, 10 tens and 10 ones`, `${th - 1} thousands, 2 hundreds, 9 tens and 10 ones`]],
  ];
  const [a, right, wrong] = forms[k], b = ri(r, 101, Math.min(a - 1, 999)), tens = k === 1;
  const fix = (s: string) => s.replace(/\b1 (thousands|hundreds)\b/g, (m, p) => `1 ${p.slice(0, -1)}`);
  return choose(r, {
    prompt: `To find $${N(a)} - ${N(b)}$, ${name(r)} regroups ${M(a)} so that it has 10 ${tens ? "tens" : "ones"}. Which is the right way to write ${M(a)}?`,
    hint: "Regroup one at a time: 1 thousand = 10 hundreds, then 1 hundred = 10 tens, then 1 ten = 10 ones.",
    solution: `${M(a)} = ${fix(right)}. A zero cannot give anything, so go left to the first place that is not zero: it gives 1 to the place on its right, each zero in between becomes 10 and then gives 1 away (leaving 9), and the last place gets 10 more.`,
  }, fix(right), wrong.map(fix));
});
const zerosWord = generator(4, (r, k, mode) => {
  const [p] = names(r, 1);
  const total = pick(r, [2000, 3000, 4000, 5000, 6000, 8000, 1000, 2500, 7005, 3020]);
  const used = ri(r, 120, total - 100);
  const ctx = [
    `A water tank holds ${M(total)} liters. ${M(used)} liters are used. How many liters are left?`,
    `${p} needs ${M(total)} points to win a game. ${p} has ${M(used)} points. How many more points does ${p} need?`,
    `A printer had ${M(total)} sheets of paper. It used ${M(used)} sheets. How many sheets are left?`,
    `A puzzle has ${M(total)} pieces. ${p} has put in ${M(used)} pieces. How many pieces are still to go?`,
  ][k];
  return ask(r, mode, {
    prompt: ctx, hint: "Subtract. Regroup across the zeros.",
    solution: `$${N(total)} - ${N(used)} = ${N(total - used)}$. Check: $${N(total - used)} + ${N(used)} = ${N(total)}$.`,
  }, total - used, [zerosAsTens(total, used), smallFromBig(total, used), total - used + 100, total + used <= 9999 ? total + used : total - used - 100].filter((x) => x >= 0 && x !== total - used));
});

// ================================================================ A4.4 Checking and missing digits
const checkAdd = generator(4, (r, k) => {
  const a = ri(r, 2000, 9800), b = ri(r, 300, a - 500), c = a - b;
  if (k < 2) return choose(r, {
    prompt: `Which addition can you use to check $${N(a)} - ${N(b)} = ${N(c)}$?`,
    hint: "The difference plus the number taken away gives back the number you started with.",
    solution: `Add the answer and the number subtracted: $${N(c)} + ${N(b)} = ${N(a)}$. If you get the starting number, the subtraction is right.`,
  }, `$${N(c)} + ${N(b)} = ${N(a)}$`, [`$${N(a)} + ${N(b)} = ${N(a + b)}$`, `$${N(a)} + ${N(c)} = ${N(a + c)}$`, `$${N(c)} + ${N(a)} = ${N(a + c)}$`]);
  const slip = k === 3, shown = slip ? c + pick(r, [100, -100, 10, 1000]) : c;
  const okText = `Yes: $${N(shown)} + ${N(b)} = ${N(a)}$.`, noText = `No: $${N(shown)} + ${N(b)} = ${N(shown + b)}$, not $${N(a)}$.`;
  return choose(r, {
    prompt: `${name(r)} worked out $${N(a)} - ${N(b)} = ${N(shown)}$. Check with addition. Is it correct?`,
    solution: `$${N(shown)} + ${N(b)} = ${N(shown + b)}$. ${slip ? `That is not ${M(a)}, so the answer is wrong. The right answer is ${M(c)}.` : `That is ${M(a)}, so the answer is correct.`}`,
  }, slip ? noText : okText, [slip ? `Yes: $${N(shown)} + ${N(b)} = ${N(a)}$.` : `No: $${N(shown)} + ${N(b)} = ${N(a + 100)}$, not $${N(a)}$.`, `Yes: $${N(a)} + ${N(b)} = ${N(a + b)}$.`, `No: $${N(a)} - ${N(shown)} = ${N(b + 10)}$.`]);
});
const missingSub1 = generator(3, (r, k, mode) => missingProblem(r, mode, "-", 1, [["top"], ["bottom"], ["result"]][k] as ("top" | "bottom" | "result")[]));
const missingSub2 = generator(3, (r, k, mode) => missingProblem(r, mode, "-", 2, [["top", "bottom"], ["top", "result"], ["bottom", "result"]][k] as ("top" | "bottom" | "result")[]));

// ================================================================ A4.5 Real-world problems
const ITEMS = ["stickers", "beads", "marbles", "stamps", "cards", "shells", "buttons", "pencils"];
const wordSub = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = pick(r, ITEMS), a = ri(r, 1500, 9500), b = ri(r, 300, a - 200), c = a - b;
  const texts = [
    [`${p} had ${M(a)} ${thing}. ${p} gave away ${M(b)} ${thing}. How many ${thing} does ${p} have left?`, `$${N(a)} - ${N(b)} = ${N(c)}$ ${thing} left.`],
    [`${p} has ${M(a)} ${thing}. ${q} has ${M(b)} ${thing}. How many more ${thing} does ${p} have than ${q}?`, `"How many more" means find the difference: $${N(a)} - ${N(b)} = ${N(c)}$.`],
    [`${p} has ${M(b)} ${thing}. ${q} has ${M(a)} ${thing}. How many fewer ${thing} does ${p} have than ${q}?`, `"How many fewer" also means find the difference: $${N(a)} - ${N(b)} = ${N(c)}$.`],
    [`A shop had some ${thing}. It sold ${M(b)} of them and has ${M(c)} left. How many ${thing} did it have at first?`, `What it had at first = sold + left: $${N(b)} + ${N(c)} = ${N(a)}$.`],
  ][k];
  const ans = k === 3 ? a : c;
  return ask(r, mode, { prompt: texts[0], solution: texts[1], hint: k === 3 ? "Put back what was sold." : undefined }, ans, k === 3 ? [c - b > 0 ? c - b : c + 1, c, a + 100] : [a + b <= 9999 ? a + b : c + 1000, smallFromBig(a, b), c + 100]);
});
const wordSub2 = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = pick(r, ITEMS);
  if (k < 2) {
    const a = ri(r, 3000, 9800), b = ri(r, 300, Math.floor(a / 2)), c = ri(r, 200, a - b - 100), left = a - b - c;
    return ask(r, mode, {
      prompt: `${p} had ${M(a)} ${thing}. ${p} gave ${M(b)} to ${q} and ${M(c)} to a friend. How many ${thing} does ${p} have left?`,
      hint: "Take away both amounts (or add them first, then take away the total).",
      solution: `Given away: $${N(b)} + ${N(c)} = ${N(b + c)}$. Left: $${N(a)} - ${N(b + c)} = ${N(left)}$.`,
    }, left, [a - b, a - c, a - b + c, left + 100].filter((x) => x >= 0));
  }
  const a = ri(r, 3000, 7000), d = ri(r, 200, 1500), b = a - d;
  return ask(r, mode, {
    prompt: `A farm grew ${M(a)} apples. It grew ${M(d)} fewer pears than apples. How many apples and pears did it grow in all?`,
    hint: "Find the number of pears first.",
    solution: `Pears: $${N(a)} - ${N(d)} = ${N(b)}$. In all: $${N(a)} + ${N(b)} = ${N(a + b)}$.`,
  }, a + b, [b, a + d, a + a + d, a + b - 100].filter((x) => x <= 99999));
});

// ================================================================ A4.C Challenge
const letterSub = generator(4, (r, _k, mode) => {
  const { a, b, s, rows, ans } = letterPuzzle(r, "-");
  return askFields(r, mode, {
    prompt: `Each letter stands for a digit. The same letter is always the same digit, and different letters are different digits. Find the letters.\n${columnTex(rows[0], rows[1], rows[2], "-")}`,
    hint: "Check a subtraction by adding: the answer plus the second number gives the top number. Start with a column that has only one letter.",
    solution: `${ans.map((x) => `${x.label} = ${x.answer}`).join(", ")}: the subtraction is $${N(a)} - ${N(b)} = ${N(s)}$ (check: $${N(s)} + ${N(b)} = ${N(a)}$). No other digits work.`,
  }, ans, [ans.map((x) => (x.answer + 1) % 10), ans.map((x, i) => (i === 0 ? (x.answer + 9) % 10 : x.answer))]);
});
const minusSigns = generator(4, (r, k) => {
  for (;;) {
    const n = 7 + (k % 2), ds = Array.from({ length: n }, () => ri(r, 1, 9)), firstLen = k < 2 ? 4 : 3;
    const make = () => { const rest = randomSplit(r, ds.slice(firstLen)); return [Number(ds.slice(0, firstLen).join("")), ...rest]; };
    const right = make(), target = right[0] - sum(right.slice(1));
    if (target <= 0 || right.length < 3) continue;
    const wrong: number[][] = [];
    for (let t = 0; t < 40 && wrong.length < 3; t++) {
      const w = t % 2 ? make() : [Number(ds.slice(0, firstLen - 1).join("")), ...randomSplit(r, ds.slice(firstLen - 1))];
      const v = w[0] - sum(w.slice(1)), key = w.join("-");
      if (v > 0 && v !== target && w.length >= 3 && !wrong.some((x) => x.join("-") === key)) wrong.push(w);
    }
    if (wrong.length < 3) continue;
    const show = (xs: number[]) => `$${xs.map(N).join(" - ")}$`;
    return choose(r, {
      prompt: `Put minus signs between the digits $${ds.join("\\,")}$ (keeping them in order) to make ${M(target)}. Which way works?`,
      hint: "Work out each choice from left to right.",
      solution: `${show(right)} $= ${N(target)}$. The other choices give ${wrong.map((w) => M(w[0] - sum(w.slice(1)))).join(", ")}.`,
    }, show(right), wrong.map(show));
  }
});
const cardsDiff = generator(4, (r, k, mode) => {
  const greatest = k % 2 === 0, cards = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 8);
  if (k >= 2 && !cards.includes(0)) cards[0] = 0;
  let best = greatest ? -1 : Infinity, pr: [number, number] = [0, 0];
  eachPerm(cards, (p) => {
    if (p[0] === 0 || p[4] === 0) return;
    const x = p[0] * 1000 + p[1] * 100 + p[2] * 10 + p[3], y = p[4] * 1000 + p[5] * 100 + p[6] * 10 + p[7], d = x - y;
    if (d <= 0) return;
    if (greatest ? d > best : d < best) { best = d; pr = [x, y]; }
  });
  const desc = [...cards].sort((a, b) => b - a), naiveBig = Number(desc.slice(0, 4).join("")) - Number(desc.slice(4).join(""));
  const asc = [...cards].sort((a, b) => a - b), close = Number(asc.slice(4).join("")) - Number(asc.slice(0, 4).join(""));
  return ask(r, mode, {
    prompt: `Use each of these 8 digit cards exactly once to make two 4-digit numbers: $${cards.join(" \\quad ")}$\nThen subtract the smaller number from the greater. What is the ${greatest ? "greatest" : "least"} possible difference?`,
    hint: greatest ? "Make the first number as big as possible and the second as small as possible." : "The thousands digits should be next to each other; then make the greater number's other digits small and the smaller number's other digits big.",
    solution: greatest
      ? `Greatest number from the four biggest digits, least number (not starting with 0) from the rest: $${N(pr[0])} - ${N(pr[1])} = ${N(best)}$.`
      : `Choose thousands digits that are next to each other, then make the rest of the greater number as small as possible and the rest of the smaller number as big as possible: $${N(pr[0])} - ${N(pr[1])} = ${N(best)}$. Trying the other pairs of thousands digits gives bigger differences.`,
  }, best, [greatest ? naiveBig : close, best + 10, best + 100, Math.abs(best - 9)].filter((x) => x > 0 && x !== best));
});
const sumAndPart = generator(4, (r, k, mode) => {
  const s = ri(r, 2500, 9800), a = ri(r, Math.floor(s / 2) + 100, s - 300), b = s - a, ans = a - b;
  const [p, q] = names(r, 2);
  const prompt = k < 2
    ? `The sum of two numbers is ${M(s)}. One of the numbers is ${M(a)}. What is the difference between the two numbers?`
    : `${p} and ${q} have ${M(s)} ${pick(r, ITEMS)} altogether. ${p} has ${M(a)} of them. How many more does ${p} have than ${q}?`;
  return ask(r, mode, {
    prompt, hint: "First find the other number. Then subtract.",
    solution: `The other number is $${N(s)} - ${N(a)} = ${N(b)}$. The difference is $${N(a)} - ${N(b)} = ${N(ans)}$. (${M(b)} is the other number, not the difference.)`,
  }, ans, [b, s - b, ans + 100, ans + 10].filter((x) => x >= 0 && x !== ans));
});
const workBack = generator(4, (r, k, mode) => {
  const who = name(r), x = ri(r, 4000, 9900), m1 = ri(r, 300, 2500), m2 = ri(r, 200, 1800);
  const add = k >= 2, end = add ? x - m1 + m2 : x - m1 - m2;
  if (end <= 0) return ask(r, mode, { prompt: `${who} thinks of a number and subtracts ${M(m1)}. The answer is ${M(x - m1)}. What was the number?`, solution: `Undo: $${N(x - m1)} + ${N(m1)} = ${N(x)}$.` }, x, [x - m1 - m1, x - 100]);
  return ask(r, mode, {
    prompt: `${who} thinks of a number. ${who} subtracts ${M(m1)}, then ${add ? "adds" : "subtracts"} ${M(m2)}${add ? "" : " more"}. The answer is ${M(end)}. What number did ${who} start with?`,
    hint: "Work backward: undo the last step first. Undo subtracting by adding, and undo adding by subtracting.",
    solution: `Undo the last step: $${N(end)} ${add ? "-" : "+"} ${N(m2)} = ${N(x - m1)}$. Undo the first step: $${N(x - m1)} + ${N(m1)} = ${N(x)}$. Check: $${N(x)} - ${N(m1)} ${add ? "+" : "-"} ${N(m2)} = ${N(end)}$.`,
  }, x, [add ? end + m1 + m2 : end + m1 - m2, end - m1 - m2 > 0 ? end - m1 - m2 : x + 100, x + 100, x - 10].filter((v) => v > 0 && v !== x));
});

export const A4: Chapter = {
  n: 0, key: "a4", title: "Subtraction up to 10,000", question: "How do you subtract numbers up to 10,000, and how do you check your answer?",
  lessons: [
    { id: "A4.1", title: "Subtraction Without Regrouping", objective: "Subtract 3- and 4-digit numbers when no place needs regrouping.", sources: [subPlain, subHorizontal, subPlaces] },
    { id: "A4.2", title: "Subtraction With Regrouping", objective: "Subtract with regrouping in the ones, tens and hundreds.", sources: [subRegroup, subRegroupSmall, whichBorrow] },
    { id: "A4.3", title: "Subtracting Across Zeros", objective: "Regroup across zeros, e.g. 5,000 − 1,236.", sources: [acrossZeros, regroupZeros, zerosWord] },
    { id: "A4.4", title: "Checking and Missing Digits", objective: "Check subtraction with addition and find missing digits.", sources: [checkAdd, missingSub1, missingSub2] },
    { id: "A4.5", title: "Real-World Problems: Subtraction", objective: "Solve one- and two-step word problems by subtracting.", sources: [wordSub, wordSub2] },
    { id: "A4.C", title: "Challenge", objective: "Solve letter puzzles, place minus signs, choose digits for the greatest or least difference, and work backward.", sources: [letterSub, minusSigns, cardsDiff, sumAndPart, workBack] },
  ],
};
