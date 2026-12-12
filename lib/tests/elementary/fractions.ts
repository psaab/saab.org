// Fraction drills of the elementary series: Equivalent Fractions
// (saab/equivalentfraction.cgi), Comparing Fractions (saab/cmpf.cgi),
// Fractions of a Picture (saab/fractionforab.cgi) and Mixed / Whole /
// Number-line Fractions (saab/fractionmixed.cgi — also served, unchanged,
// as saab/timeaddition.cgi — fractionwhole.cgi, fractionnumberline.cgi).
import { ri, gcd, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { TestDef } from "../types";
import { mc, unique, kindOf, byKind } from "./common";
import { fractionFormCheck } from "../drills/numbers";
import { barModelPicture, fractionPiePicture, fractionRectanglePicture, polygonSetPicture, piesPicture, numberLinePicture } from "./pictures";

const fr = (n: number | string, d: number | string) => `\\frac{${n}}{${d}}`;
const dfr = (n: number | string, d: number | string) => `\\dfrac{${n}}{${d}}`;
const BOX = "\\boxed{\\text{Number}}";

// ---------- equivalentfraction.cgi ----------
// num1/den1 = num2/den2 with den2 = m·den1; one of the four is boxed.
function equivalent(r: Rng, ch: number): Problem {
  const m = ri(r, 2, 6);
  let den1 = 1, num1 = 1;
  while (den1 === num1) { den1 = ri(r, 1, 6); num1 = ri(r, 1, den1); }
  const den2 = m * den1, num2 = m * num1;
  const eq = [dfr(ch === 1 ? BOX : num1, ch === 2 ? BOX : den1), dfr(ch === 3 ? BOX : num2, ch === 4 ? BOX : den2)].join(" = ");
  const both = `$$${dfr(num1, den1)} = ${dfr(num2, den2)}$$`;
  const onDen = ch === 1 || ch === 3, [a, b] = onDen ? [den1, den2] : [num1, num2], part = onDen ? "denominator" : "numerator";
  const hint = `What number should we multiply $${a}$ by to obtain $${b}$? Look also at the picture for help. The yellow part represents the ${part} $${a}$ and the red part represents the ${part} $${b}$. How many red boxes are under one yellow box?`;
  const intro = `Here is one way to do it. There are $${m}$ red boxes under one yellow box. From this, or from knowing the multiplication table, the number we should multiply $${a}$ by to obtain $${b}$ is $${m}$.\nLet us do that:`;
  const N = "\\text{Number}";
  const work = [
    `$$${fr(`${N} \\times ${m}`, `${den1} \\times ${m}`)} = ${fr(num2, den2)}$$This implies $${N} \\times ${m} = ${num2}$, so $${N} = ${num2} \\div ${m} = ${num1}$.`,
    `$$${fr(`${num1} \\times ${m}`, `${N} \\times ${m}`)} = ${fr(num2, den2)}$$Hence $${N} \\times ${m} = ${den2}$, so $${N} = ${den2} \\div ${m} = ${den1}$.`,
    `$$${fr(`${num1} \\times ${m}`, `${den1} \\times ${m}`)} = ${fr(N, den2)}$$This implies $${N} = ${num1} \\times ${m} = ${num2}$.`,
    `$$${fr(`${num1} \\times ${m}`, `${den1} \\times ${m}`)} = ${fr(num2, N)}$$Hence $${N} = ${den1} \\times ${m} = ${den2}$.`,
  ][ch - 1];
  const ans = [num1, den1, num2, den2][ch - 1];
  return {
    prompt: `Fill the number in the box so that the two fractions are equivalent:\n$$${eq}$$`,
    image: barModelPicture(a, b),
    answer: ans, tolerance: 0, placeholder: "The number in the box",
    hint,
    solution: `${intro}${work}\nSo the answer is $${ans}$. The two equivalent fractions are${both}`,
  };
}

// ---------- cmpf.cgi ----------
function compare(r: Rng): Problem {
  const m = ri(r, 2, 4);
  let den1 = 1, num1 = 1, den2 = 1, num2 = 1;
  while (den1 === num1) { den1 = ri(r, 1, 10); num1 = ri(r, 1, den1); }
  while (den2 === num2) { den2 = ri(r, 1, 10); num2 = ri(r, 1, den2); }
  if (den1 === den2) { den1++; num1++; }
  const cmp = Math.sign(num1 * den2 - num2 * den1);
  if (cmp === 0) { num2 *= m; den2 *= m; }
  const a = fr(num1, den1), b = fr(num2, den2), c = den1 * den2, n1 = num1 * den2, n2 = num2 * den1;
  const choices = [`$${a} < ${b}$`, `$${a} > ${b}$`, `$${a} = ${b}$`];
  const answerIndex = cmp < 0 ? 0 : cmp > 0 ? 1 : 2;
  return {
    prompt: `Compare these two fractions: $${a}$ and $${b}$`,
    choices, answerIndex,
    hint: `Write two equivalent fractions to $${a}$ and $${b}$ so that they have $${c}$ as common denominator:$$${a} = ${fr("\\phantom{12}", c)} \\text{ and } ${b} = ${fr("\\phantom{12}", c)}$$`,
    solution: `Write two equivalent fractions to $${a}$ and $${b}$ so that they have $${c}$ as common denominator:$$${a} = ${fr(`${num1} \\times ${den2}`, `${den1} \\times ${den2}`)} = ${fr(n1, c)} \\text{ and } ${b} = ${fr(`${num2} \\times ${den1}`, `${den2} \\times ${den1}`)} = ${fr(n2, c)}$$Compare now the numerators $${n1}$ and $${n2}$ and conclude that the answer is ${choices[answerIndex]}.`,
  };
}

// ---------- fractionforab.cgi ----------
// A pie, a rectangle or a set of regular polygons with num of den parts red;
// the fraction colored (or NOT colored) red, typed in lowest terms.
function pictureFraction(r: Rng, kind: number): Problem {
  const den = ri(r, 2, 15), num = ri(r, 1, den - 1), sides = ri(r, 3, 8);
  const hgb = kind > 0 ? kind : ri(r, 1, 3), not = r() < 0.5;
  const image = hgb === 1 ? fractionPiePicture(num, den) : hgb === 2 ? fractionRectanglePicture(num, den) : polygonSetPicture(num, den, sides);
  const k = not ? den - num : num, g = gcd(k, den), what = hgb === 3 ? "shapes" : "equal parts";
  return {
    prompt: `Find the fraction of the picture below ${not ? "NOT " : ""}colored in red.\nWrite your answer in simplest form as a/b.`,
    image,
    check: fractionFormCheck([k / g, den / g]), answerLabel: `${k / g}/${den / g}`, placeholder: "e.g. 3/4",
    hint: not ? "Count all the parts, then count the parts that are not red." : "Count all the parts, then count the red parts.",
    solution: `There are $${den}$ ${what} and $${num}$ of them are red${not ? `, so $${den} - ${num} = ${k}$ are not red` : ""}. The fraction is $${fr(k, den)}$${g > 1 ? `, and dividing the numerator and the denominator by $${g}$ gives $${fr(k, den)} = ${fr(k / g, den / g)}$` : ""}.\nThe answer is $${fr(k / g, den / g)}$ (typed ${k / g}/${den / g}).`,
  };
}

// ---------- fractionmixed.cgi / fractionwhole.cgi / fractionnumberline.cgi ----------
const mixedTex = (w: number, n: number, d: number) => `$${w}${fr(n, d)}$`;
// The originals' distractors: whole+1 and/or numerator+1. When numerator+1
// is the denominator ("4 3/3") the numerator goes down by one instead.
const mixedDistractors = (whole: number, mixed: number, den: number) => {
  const m2 = mixed + 1 < den ? mixed + 1 : mixed - 1;
  return [mixedTex(whole + 1, mixed, den), mixedTex(whole + 1, m2, den), mixedTex(whole, m2, den)];
};
function mixedPies(r: Rng): Problem {
  const whole = ri(r, 1, 5), den = ri(r, 3, 8), mixed = ri(r, 2, den - 1);
  const ans = mixedTex(whole, mixed, den);
  return {
    prompt: "Choose the fraction or mixed fraction that this picture represents.",
    image: piesPicture(whole, den, mixed),
    ...mc(r, ans, mixedDistractors(whole, mixed, den)),
    hint: "How many whole disks do we have? What fraction is colored in red in the last disk?",
    solution: `One way to solve this problem is to notice that there are $${whole}$ whole disks, and the last disk represents the fraction $${fr(mixed, den)}$.\nHence the answer is ${ans}.`,
  };
}
function wholePies(r: Rng): Problem {
  const whole = ri(r, 2, 5), den = ri(r, 2, 8), num = whole * den, F = (a: number, b: number) => `$${fr(a, b)}$`;
  const ans = F(num, den);
  return {
    prompt: "Choose the fraction that this picture represents.",
    image: piesPicture(whole, den),
    ...mc(r, ans, [F(whole, den), F(num, whole), F(whole, num)]),
    hint: "How many parts are in each disk? How many disks do we have? How many parts are in all the disks? Or: which fraction is equal to the number of disks?",
    solution: `A short way: there are $${whole}$ disks, and the only fraction equal to $${whole}$ is ${ans}.\nAnother way: each disk has $${den}$ equal parts. There are $${whole}$ disks, so in total we have $${whole} \\times ${den} = ${num}$ equal parts.\nSo the answer is ${ans}.`,
  };
}
function numberLine(r: Rng): Problem {
  const whole = ri(r, 1, 5), den = ri(r, 3, 5), mixed = ri(r, 1, den - 1);
  const ans = mixedTex(whole, mixed, den);
  return {
    prompt: "What fraction is represented by the length from 0 to the red point marked on the number line below?",
    image: numberLinePicture(whole, den, mixed),
    ...mc(r, ans, mixedDistractors(whole, mixed, den)),
    hint: "How many whole numbers do we have? What fraction does the red point represent of the last whole?",
    solution: `One way to solve this problem is to notice that there are $${whole}$ wholes, and the red point represents the fraction $${fr(mixed, den)}$ of the last whole.\nHence the answer is ${ans}.`,
  };
}

export const EQUIVALENT_FRACTIONS_TEST: TestDef = {
  id: "equivalent-fractions", title: "Equivalent Fractions",
  intro: "Find the missing numerator or denominator so that two fractions are equivalent, with a bar model to help.",
  options: [{ label: "Missing number", choices: ["Any", "First numerator", "First denominator", "Second numerator", "Second denominator"] }],
  gen: unique((r, [k]) => equivalent(r, kindOf(r, k, [1, 2, 3, 4]))),
};
export const COMPARE_FRACTIONS_TEST: TestDef = {
  id: "compare-fractions", title: "Comparing Fractions",
  intro: "Is the first fraction less than, greater than or equal to the second? The hint and the solution use a common denominator.",
  gen: unique((r) => compare(r)),
};
export const PICTURE_FRACTIONS_TEST: TestDef = {
  id: "fractions-of-a-picture", title: "Fractions of a Picture",
  intro: "What fraction of a pie, a rectangle or a group of shapes is colored red — or not red? Type it in simplest form, like 3/4.",
  options: [{ label: "Picture", choices: ["Any", "Pies", "Rectangles", "Groups of shapes"] }],
  gen: unique((r, [k]) => pictureFraction(r, k)),
};
const MIXED_KINDS = ["All three kinds", "Mixed numbers (disks)", "Whole numbers as fractions (disks)", "Points on a number line"];
export const MIXED_FRACTIONS_TEST: TestDef = {
  id: "mixed-whole-fractions", title: "Mixed, Whole and Number-Line Fractions",
  intro: "Which fraction or mixed number does a picture of disks, or a point on the number line, show?",
  options: [{ label: "Kind", choices: MIXED_KINDS }],
  gen: byKind(MIXED_KINDS, [1, 2, 3], (r, kind) => [mixedPies, wholePies, numberLine][kind - 1](r)),
};
