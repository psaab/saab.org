// Grade 3, Book A of the 2020 edition: chapters 1–6. The chapter titles and
// several lesson titles are confirmed from the EdReports review of the
// 2020/2021 edition (1 Numbers to 10,000; 2 Addition Within 10,000 with
// 2.1 Addition Patterns and 2.3 Adding Fluently Within 1,000; 3.2 Subtracting
// Fluently Within 1,000; 4.1 Multiplying by 6 … 4.8 Dividing Using
// Multiplication Facts, with facts of 11 and 12; 5 Multiplication; 6 Using Bar
// Models: The Four Operations). The rest of the lesson split is ours.
//
// Most question types are the Book A ones (booka-a*.ts) regrouped; new here:
// addition and subtraction patterns, and the 11 and 12 tables.
import { ri, pick, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode, type Source } from "../../suite";
import type { Chapter, Lesson } from "./types";
import { ask, choose, M, N, name } from "./pictures-booka1";
import { A1 } from "./booka-a1";
import { A2 } from "./booka-a2";
import { A3 } from "./booka-a3";
import { A4 } from "./booka-a4";
import { A5 } from "./booka-a5";
import { A6 } from "./booka-a6";
import { A7 } from "./booka-a7";
import { A9 } from "./booka-a9";

const lesson = (ch: Chapter, id: string) => {
  const l = ch.lessons.find((x) => x.id === id);
  if (!l) throw new Error(`no lesson ${id} in ${ch.key}`);
  return l;
};
/** A lesson made of other lessons' question types (deduplicated). */
const from = (id: string, title: string, objective: string, ...parts: (Lesson | Source[])[]): Lesson => ({
  id, title, objective,
  sources: [...new Set(parts.flatMap((p) => Array.isArray(p) ? p : p.sources))],
});

// ---------------------------------------------------------------- 2.1 / 3.1 patterns
// "Use a basic fact": 6 + 7 = 13 -> 60 + 70, 600 + 700, 6,000 + 7,000.
const PLACE = [[1, "ones"], [10, "tens"], [100, "hundreds"], [1000, "thousands"]] as const;
function factPattern(op: "+" | "-") {
  return generator(4, (r: Rng, k: number, mode: AnswerMode): Problem => {
    const a = ri(r, op === "+" ? 2 : 6, 9), b = op === "+" ? ri(r, 2, 9) : ri(r, 1, a - 1);
    const fact = op === "+" ? a + b : a - b, sign = op === "+" ? "+" : "-";
    const [p, unit] = PLACE[1 + (k % 3)];
    if (k === 3) {
      // Fill a whole pattern: which line is NOT part of it?
      const lines = PLACE.map(([q]) => `$${N(a * q)} ${sign} ${N(b * q)} = ${N(fact * q)}$`);
      const wrongQ = pick(r, [10, 100, 1000]);
      const bad = `$${N(a * wrongQ)} ${sign} ${N(b * wrongQ)} = ${N(fact * wrongQ + (op === "+" ? wrongQ / 10 * pick(r, [1, 10]) : wrongQ))}$`;
      return choose(r, {
        prompt: `${op === "+" ? "Addition" : "Subtraction"} pattern: three of these follow from $${a} ${sign} ${b} = ${fact}$. Which one is NOT right?`,
        hint: `Each line uses the same fact, just with ${op === "+" ? "tens, hundreds or thousands" : "tens, hundreds or thousands"} instead of ones.`,
        solution: `From $${a} ${sign} ${b} = ${fact}$: ${lines.slice(1).join(", ")}. So ${bad} is not right.`,
      }, bad, lines.slice(1));
    }
    const ans = fact * p;
    const base = {
      prompt: `You know $${a} ${sign} ${b} = ${fact}$. What is $${N(a * p)} ${sign} ${N(b * p)}$?`,
      hint: `$${N(a * p)}$ is ${a} ${unit} and $${N(b * p)}$ is ${b} ${unit}.`,
      solution: `$${N(a * p)}$ is ${a} ${unit} and $${N(b * p)}$ is ${b} ${unit}. $${a}$ ${unit} $${sign}$ $${b}$ ${unit} $= ${fact}$ ${unit}, so $${N(a * p)} ${sign} ${N(b * p)} = ${N(ans)}$.`,
    };
    // Misconceptions: the basic fact itself, one place too far / too short, adding instead of subtracting.
    return ask(r, mode, base, ans, [fact * p * 10, fact * (p / 10), op === "+" ? (a - b) * p : (a + b) * p, fact], { orig: "typed" });
  });
}
const patternWords = (op: "+" | "-") => generator(4, (r: Rng, _k: number, mode: AnswerMode): Problem => {
  const who = name(r), p = pick(r, [10, 100, 1000]), a = ri(r, op === "+" ? 2 : 6, 9), b = op === "+" ? ri(r, 2, 9) : ri(r, 1, a - 1);
  const thing = pick(r, ["stickers", "beads", "stamps", "marbles", "cards"]);
  const fact = op === "+" ? a + b : a - b, ans = fact * p;
  const prompt = op === "+"
    ? `${who} has ${M(a * p)} ${thing}. A friend gives ${who} ${M(b * p)} more. How many ${thing} does ${who} have now?`
    : `${who} has ${M(a * p)} ${thing} and gives away ${M(b * p)}. How many ${thing} are left?`;
  return ask(r, mode, {
    prompt, hint: `Use the fact $${a} ${op} ${b} = ${fact}$.`,
    solution: `$${a} ${op} ${b} = ${fact}$, so $${N(a * p)} ${op} ${N(b * p)} = ${N(ans)}$. ${who} has ${M(ans)} ${thing}${op === "+" ? " now" : " left"}.`,
  }, ans, [op === "+" ? (a - b) * p : (a + b) * p, fact, fact * p * 10], { orig: "typed" });
});

// ---------------------------------------------------------------- 4.x tables of 11 and 12
const multiply1112 = generator(6, (r: Rng, k: number, mode: AnswerMode): Problem => {
  const t = k % 2 ? 12 : 11, b = ri(r, 2, 10);
  const ans = t * b;
  if (k >= 4) {
    // Missing factor.
    return ask(r, mode, {
      prompt: `$${t} \\times \\square = ${ans}$. What number goes in the box?`,
      hint: `Count by ${t}s until you reach ${ans}.`,
      solution: `$${t} \\times ${b} = ${ans}$, so the missing number is $${b}$.`,
    }, b, [b + 1, b - 1, ans - t, t], { orig: "typed" });
  }
  const way = t === 11 ? `$11 \\times ${b} = 10 \\times ${b} + 1 \\times ${b} = ${10 * b} + ${b} = ${ans}$` : `$12 \\times ${b} = 10 \\times ${b} + 2 \\times ${b} = ${10 * b} + ${2 * b} = ${ans}$`;
  return ask(r, mode, {
    prompt: k < 2 ? `What is $${t} \\times ${b}$?` : `What is $${b} \\times ${t}$?`,
    hint: `Split ${t} into 10 and ${t - 10}.`,
    solution: `${way}.`,
  }, ans, [ans + t, ans - t, 10 * b + t - 10, t + b], { orig: "typed" });
});
const divide1112 = generator(4, (r: Rng, k: number, mode: AnswerMode): Problem => {
  const t = k % 2 ? 12 : 11, b = ri(r, 2, 10), total = t * b;
  if (k >= 2) {
    const who = name(r), thing = pick(r, ["eggs", "pencils", "cookies", "muffins", "crayons"]);
    return ask(r, mode, {
      prompt: `${who} packs ${M(total)} ${thing} into boxes of ${M(t)}. How many boxes does ${who} fill?`,
      hint: `Which multiplication fact with ${t} gives ${total}?`,
      solution: `$${t} \\times ${b} = ${total}$, so $${total} \\div ${t} = ${b}$. ${who} fills ${M(b)} boxes.`,
    }, b, [b + 1, b - 1, total - t, total + t], { orig: "typed" });
  }
  return ask(r, mode, {
    prompt: `What is $${total} \\div ${t}$?`,
    hint: `Think: ${t} times what number is ${total}?`,
    solution: `$${t} \\times ${b} = ${total}$, so $${total} \\div ${t} = ${b}$.`,
  }, b, [b + 1, b - 1, t, total - t], { orig: "typed" });
});
const words1112 = generator(4, (r: Rng, k: number, mode: AnswerMode): Problem => {
  const t = k % 2 ? 12 : 11, b = ri(r, 3, 9), who = name(r);
  const ctx = t === 12 ? pick(r, [["boxes of eggs", "eggs", "a dozen"], ["packs of pens", "pens", "12"]]) : pick(r, [["soccer teams", "players", "11"], ["rows of chairs", "chairs", "11"]]);
  const ans = t * b, extra = k >= 2 ? ri(r, 3, 15) : 0;
  return ask(r, mode, {
    prompt: `${who} has ${M(b)} ${ctx[0]}. Each has ${ctx[2] === "a dozen" ? "a dozen (12)" : ctx[2]} ${ctx[1]}.${extra ? ` ${who} also has ${M(extra)} more ${ctx[1]}.` : ""} How many ${ctx[1]} does ${who} have${extra ? " in all" : ""}?`,
    hint: extra ? `Multiply first, then add the extra ${ctx[1]}.` : `Multiply the number of ${ctx[0]} by ${t}.`,
    solution: `$${b} \\times ${t} = ${ans}$${extra ? ` and $${ans} + ${extra} = ${ans + extra}$` : ""}. ${who} has ${M(ans + extra)} ${ctx[1]}.`,
  }, ans + extra, [ans, b + t + extra, ans + t + extra, ans - t + extra], { orig: "typed" });
});

// ---------------------------------------------------------------- the chapters
const L = {
  count: lesson(A1, "A1.1"), place: lesson(A1, "A1.2"), compare: lesson(A1, "A1.3"), patterns: lesson(A1, "A1.4"), c1: lesson(A1, "A1.C"),
  mentalAdd: lesson(A2, "A2.1"), mentalSub: lesson(A2, "A2.2"), round: lesson(A2, "A2.3"), estimate: lesson(A2, "A2.4"),
  add0: lesson(A3, "A3.1"), add1: lesson(A3, "A3.2"), add2: lesson(A3, "A3.3"), addMissing: lesson(A3, "A3.4"), addWords: lesson(A3, "A3.5"), c3: lesson(A3, "A3.C"),
  sub0: lesson(A4, "A4.1"), sub1: lesson(A4, "A4.2"), subZero: lesson(A4, "A4.3"), subCheck: lesson(A4, "A4.4"), subWords: lesson(A4, "A4.5"), c4: lesson(A4, "A4.C"),
  partWhole: lesson(A5, "A5.1"), compareBars: lesson(A5, "A5.2"), twoStepAS: lesson(A5, "A5.3"), readBars: lesson(A5, "A5.4"), c5: lesson(A5, "A5.C"),
  t67: lesson(A6, "A6.1"), t89: lesson(A6, "A6.2"), divFacts: lesson(A6, "A6.3"), c6: lesson(A6, "A6.4"),
  m0: lesson(A7, "A7.1"), m1: lesson(A7, "A7.2"), m3: lesson(A7, "A7.3"), c7: lesson(A7, "A7.4"),
  units: lesson(A9, "A9.1"), times: lesson(A9, "A9.2"), twoStepMD: lesson(A9, "A9.3"), c9: lesson(A9, "A9.4"),
};

const CH1: Chapter = { n: 1, key: "2020a-1", title: "Numbers to 10,000", question: "How can you read, write, compare and round numbers to 10,000?", lessons: [
  from("1.1", "Counting", L.count.objective, L.count),
  from("1.2", "Place Value", L.place.objective, L.place),
  from("1.3", "Comparing and Ordering Numbers", L.compare.objective, L.compare),
  from("1.4", "Number Patterns", L.patterns.objective, L.patterns),
  from("1.5", "Rounding Numbers to the Nearest Ten and Hundred", L.round.objective, L.round),
  from("1.C", "Challenge", L.c1.objective, L.c1),
] };
const CH2: Chapter = { n: 2, key: "2020a-2", title: "Addition Within 10,000", question: "How do you use patterns, mental math and place value to add?", lessons: [
  from("2.1", "Addition Patterns", "Use basic facts and place value to add tens, hundreds and thousands.", [factPattern("+"), patternWords("+")]),
  from("2.2", "Mental Addition and Estimating Sums", "Add mentally and estimate sums by rounding.", L.mentalAdd, L.estimate),
  from("2.3", "Adding Fluently Within 1,000", "Add 3-digit numbers with and without regrouping.", L.add0, L.add1),
  from("2.4", "Adding Within 10,000", "Add 4-digit numbers with regrouping and find missing digits.", L.add2, L.addMissing),
  from("2.5", "Real-World Problems: Addition", L.addWords.objective, L.addWords),
  from("2.C", "Challenge", L.c3.objective, L.c3),
] };
const CH3: Chapter = { n: 3, key: "2020a-3", title: "Subtraction Within 10,000", question: "How do you use patterns, mental math and place value to subtract?", lessons: [
  from("3.1", "Subtraction Patterns", "Use basic facts and place value to subtract tens, hundreds and thousands.", [factPattern("-"), patternWords("-")]),
  from("3.2", "Subtracting Fluently Within 1,000", "Subtract 3-digit numbers with and without regrouping.", L.sub0, L.sub1),
  from("3.3", "Mental Subtraction and Estimating Differences", "Subtract mentally and estimate differences by rounding.", L.mentalSub, L.estimate),
  from("3.4", "Subtracting Within 10,000", "Subtract across zeros, check with addition, and find missing digits.", L.subZero, L.subCheck),
  from("3.5", "Real-World Problems: Subtraction", L.subWords.objective, L.subWords),
  from("3.C", "Challenge", L.c4.objective, L.c4),
] };
const CH4: Chapter = { n: 4, key: "2020a-4", title: "Multiplication Tables of 6, 7, 8, 9, 11, and 12", question: "How can you use facts you know to find new multiplication and division facts?", lessons: [
  from("4.1", "Multiplying by 6 and 7", L.t67.objective, L.t67),
  from("4.2", "Multiplying by 8 and 9", L.t89.objective, L.t89),
  from("4.3", "Multiplying by 11 and 12", "Find facts of 11 and 12 by splitting into 10 and 1 or 10 and 2, and solve problems.", [multiply1112, words1112]),
  from("4.4", "Dividing Using Multiplication Facts", "Use related multiplication facts, including 11s and 12s, to divide.", L.divFacts, [divide1112]),
  from("4.C", "Challenge", L.c6.objective, L.c6),
] };
const CH5: Chapter = { n: 5, key: "2020a-5", title: "Multiplication", question: "How do you multiply a 2- or 3-digit number by a 1-digit number?", lessons: [
  from("5.1", "Multiplying Without Regrouping", L.m0.objective, L.m0),
  from("5.2", "Multiplying With Regrouping", "Multiply with regrouping in the ones and tens.", L.m1),
  from("5.3", "Multiplying 3-Digit Numbers", L.m3.objective, L.m3),
  from("5.C", "Challenge", L.c7.objective, L.c7),
] };
const CH6: Chapter = { n: 6, key: "2020a-6", title: "Using Bar Models: The Four Operations", question: "How can bar models help you solve real-world problems?", lessons: [
  from("6.1", "Bar Models: Addition and Subtraction", "Use part-whole and comparison bar models to add and subtract.", L.partWhole, L.compareBars, L.readBars),
  from("6.2", "Bar Models: Multiplication and Division", "Use equal-unit and times-as-many bar models to multiply and divide.", L.units, L.times),
  from("6.3", "Real-World Problems: Four Operations", "Solve two-step problems with any of the four operations.", L.twoStepAS, L.twoStepMD),
  from("6.C", "Challenge", "Reason with bar models about totals, differences, units and changes.", L.c5, L.c9),
] };

export const BOOK_A_2020: Chapter[] = [CH1, CH2, CH3, CH4, CH5, CH6];
/** The new question types only (tests/grade3-2020a.test.ts runs checkChapter on these). */
export const NEW_2020A: Chapter = { n: 0, key: "2020a-new", title: "New 2020 Book A question types", question: "", lessons: [
  CH2.lessons[0], CH3.lessons[0], CH4.lessons[2], from("4.4n", "Facts of 11 and 12", "", [divide1112, multiply1112]),
] };
