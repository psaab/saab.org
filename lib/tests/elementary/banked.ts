// One-topic elementary drills that served templates from the elementary
// bank (saab/forab/allforabtest/<topic>/pN.cgi, imported to
// data/banks/elementary/ by scripts/import-banks.py): the same template
// subsets and per-template hints as each CGI. Two templates the import had
// to leave out are ported here (geometry/p21–22, multfact/p23).
import { shuffle, ri, pick, type Rng } from "../../rng";
import type { TestDef } from "../types";
import { suite, kind, bank, fixed, union, range, type Source, type Sources } from "../../suite";
import { mc } from "./common";
import { primeFactorCheck } from "../drills/common";

// Templates of an elementary bank by number, each with its hint.
const templates = (b: string, ids: number[], hints: Record<number, string> = {}): Sources =>
  bank(`elementary/${b}`, { ids, hints: Object.fromEntries(Object.entries(hints).map(([k, v]) => [`p${k}`, v])) });

// ---------- ported templates ----------
// geometry/p21–22 (parperp.cgi): letters with / without perpendicular
// segments. The original listed G twice among the "non-perpendicular"
// letters, so a list could show G twice; here every letter is distinct.
const PERP = ["T", "L", "E", "H", "F"], NON_PERP = ["A", "B", "C", "D", "G", "I", "K", "M"];
const perpendicularLetters = (without: boolean): Source => ({
  size: 4,
  make: (r) => {
    const l1 = shuffle(r, PERP).slice(0, ri(r, 1, 4)), l2 = shuffle(r, NON_PERP).slice(0, ri(r, 3, 6)), list = shuffle(r, [...l1, ...l2]);
    const ans = without ? l2.length : l1.length;
    return {
      prompt: `How many letters ${without ? "do not have" : "have"} perpendicular segments in the list below?\n\n${list.join("  ")}`,
      hint: "Perpendicular segments meet at a right angle, like the corner of a square. Check each letter's strokes.",
      answer: ans, tolerance: 0, placeholder: "How many?",
      solution: `The letters that have perpendicular segments are ${l1.join(", ")}.\nThe letters that do not have perpendicular segments are ${l2.join(", ")}.\nSo the answer is $${ans}$.`,
    };
  },
});
// multfact/p23 (prime.cgi): which is the prime factorization of n? Five
// numbers from GenNumber(level 1 or 2): 2, 3, 5 (and 7) to powers 0–2.
function genNumber(r: Rng, primes: number[]): [number, string] {
  const e = primes.map(() => ri(r, 0, 2));
  if (e[e.length - 1] === 0) e[e.length - 1] = 1;
  const tex = primes.flatMap((p, i) => (e[i] > 1 ? [`${p}^{${e[i]}}`] : e[i] === 1 ? [`${p}`] : [])).join(" \\times ");
  return [primes.reduce((m, p, i) => m * p ** e[i], 1), tex];
}
const primeFactorization: Source = {
  size: 4,
  make: (r, _k, mode) => {
    const primes = pick(r, [[2, 3, 5], [2, 3, 5, 7]]);
    let nums: [number, string][] = [];
    do nums = Array.from({ length: 5 }, () => genNumber(r, primes)); while (new Set(nums.map((x) => x[0])).size < 5);
    const [n, tex] = nums[0];
    const base = { prompt: `What is the prime factorization of $${n}$?`, hint: "A prime factorization multiplies back to the number. Multiply each one out and compare.", solution: `Notice that $${tex} = ${n}$.\nHence the answer is $${tex}$.` };
    if (mode === "typed") return { ...base, check: primeFactorCheck(n), answerLabel: `$${tex}$`, placeholder: "e.g. 2^2 3 5" };
    return { ...base, ...mc(r, `$${tex}$`, nums.slice(1).map(([, t]) => `$${t}$`)) };
  },
};

// ---------- the drills ----------
// areaperimeter.cgi: geometry p7–20, p27–40, one hint per template.
const AREA_HINTS: Record<number, string> = {
  9: "Try to find the sum of the lengths of the four sides.", 10: "Try to find the sum of the lengths of the four sides.",
  11: "Count the number of colored squares.", 12: "Count the number of sides that form the border.",
  13: "Count the squares in the column and in the row. Be careful of the common area.", 14: "Count all the sides that form the border.",
  16: "Count the squares in the column and in the row. Be careful of the common area.", 17: "Count the sides of every polygon to decide its name.",
  18: "Count how many squares you have in each row and count how many rows.",
  19: "Count the length of the bottom, the top and the stair-like border on each side, and add them up.", 20: "Count them.",
  27: "Count all the unit squares and half unit squares, or find an easier way to do it.", 28: "Count all the unit squares and half unit squares, or find an easier way to do it.",
  29: "Count the unit squares or find an easier way.", 30: "Count the unit squares and half unit squares.",
  31: "Think about perimeter.", 32: "Think about perimeter.", 33: "Add the units in the model to proceed.", 34: "Add the units in the model to proceed.",
  35: "How many sides of the small squares form the perimeter of the big rectangle?", 36: "The square and the triangle have the same perimeter.",
  37: "How many sides are there? You know the length of each one of them. What is the length of all of them?",
  38: "How many sides are there? You know the length of all the sides together. What is the length of one of them?",
  39: "Try to split the area into two rectangles.", 40: "Add the lengths of the 6 sides.",
};
// measurement.cgi: measurement p9–30; measurementkg.cgi: p19–30.
const MEASURE_HINTS: Record<number, string> = {
  10: "Count how many eighths come after the whole inch mark.",
  ...Object.fromEntries(range(11, 15).map((i) => [i, "What is the nearest quarter inch to the red arrow?"])),
  ...Object.fromEntries(range(16, 18).map((i) => [i, "What is the nearest half inch to the red arrow?"])),
  ...Object.fromEntries(range(19, 21).map((i) => [i, "A kg is 1,000 g."])),
  ...Object.fromEntries(range(22, 24).map((i) => [i, "A L is 1,000 mL."])),
  ...Object.fromEntries(range(25, 27).map((i) => [i, "A km is 1,000 m."])),
  ...Object.fromEntries(range(28, 30).map((i) => [i, "A m is 100 cm."])),
};
const CONGRUENT = "Congruent shapes have the same shape and the same size. Turning or flipping a shape does not change either.";
const COUNT_SIDES = { 17: "Count the sides.", 23: "Count the sides.", 24: "Count the sides.", 25: CONGRUENT, 26: CONGRUENT };
// Hints written for this site (the original drills had none for these templates). A hint names
// the first step or the idea to use; it never gives the answer.
const PLACES = "From the right, the places are ones, tens, hundreds, thousands.";
const COMPARE = "Compare the digits from the left. The first place where the numbers differ decides.";
const PATTERN = "Find which digit changes from one number to the next, and by how much.";
const BY_PLACE = "Add place by place: thousands to thousands, hundreds to hundreds.";
const PLACE_HINTS: Record<number, string> = {
  1: PLACES, 3: PLACES, 2: "A digit's value depends on its place: a digit in the tens place is worth that many tens.",
  4: "Expanded form adds the value of each digit. What is the missing digit worth in its place?",
  5: "Say the largest place first, then what is left over, just as you would read it aloud.",
  6: "Write the digits place by place, starting with the largest place named.",
  7: COMPARE, 8: COMPARE, 9: "Ascending means from the smallest to the greatest.", 10: "Descending means from the greatest to the smallest.",
  11: PATTERN, 12: PATTERN, 13: BY_PLACE, 14: BY_PLACE,
  15: "Which digit is different in the two numbers? Its place tells you how much more.",
  16: "If a number is that much less than the blank, the blank is that much more than the number.",
  17: "Look at the digit just to the right of the place you are rounding to: 5 or more rounds up.",
  18: "Which numbers round down to it? The greatest one is just below halfway to the next step.",
  19: "The smallest number that rounds up to it is exactly halfway up from the step below.",
};
const PAIRS = "List the factors in pairs: 1 and the number, then try 2, 3, 4 and so on until the pairs meet.";
const LIMIT = "List the factor pairs of the product. Which pair has both numbers below the limit?";
const NTH = "The first multiple of a number is the number itself, the second is 2 times it, and so on.";
const TREE = "Break the number into a product of prime numbers, for example with a factor tree.";
const MULT_HINTS: Record<number, string> = {
  1: PAIRS, 2: PAIRS, 3: PAIRS + " Then put them in order.", 4: PAIRS + " Then put them in order.",
  5: PAIRS + " Then keep the even ones.", 6: PAIRS + " Then keep the odd ones.",
  7: "List the factors of each number. Which ones are in both lists?",
  8: "1 and the number itself are always factors. What is the smallest other factor a number can have?",
  9: LIMIT, 10: LIMIT,
  11: "List the factors of each number, then find the greatest one that is in both lists.",
  12: "A prime number has exactly two factors: 1 and itself.", 13: "A composite number has more than two factors.",
  14: "Count by that number to list its multiples, and keep the ones between the two limits.",
  15: "It must be a multiple of the largest number in the list. Try those multiples, starting just below the limit.",
  16: NTH, 17: NTH, 18: "Work backwards: undo the subtraction first, then divide.", 19: "Work backwards: undo the addition first, then divide.",
  20: "List the multiples of the larger number until one is also a multiple of the smaller number.",
  21: TREE, 22: TREE,
};
const NEXT_HOUR = "Jump to the next whole hour first, then count on from there.";
const VIA_TWELVE = "Jump to 12 o'clock first, then count on from there.";
const TIME_HINTS: Record<number, string> = {
  9: "If there are not enough minutes to take away, trade 1 hour for 60 minutes first.",
  18: NEXT_HOUR, 19: NEXT_HOUR, 20: NEXT_HOUR, 21: NEXT_HOUR, 22: NEXT_HOUR, 25: NEXT_HOUR, 31: NEXT_HOUR,
  23: VIA_TWELVE, 24: VIA_TWELVE, 26: VIA_TWELVE, 27: VIA_TWELVE, 29: VIA_TWELVE, 30: VIA_TWELVE,
  32: "Add the hours first, then the minutes. 60 minutes make one more hour.",
};
const CORNER = "Compare each angle with the corner of a sheet of paper: that corner is a right angle.";
const NEVER_MEET = "Parallel lines stay the same distance apart and never meet, however far they go.";
const ANGLE_HINTS: Record<number, string> = { 1: CORNER, 2: CORNER, 3: CORNER, 4: CORNER, 5: NEVER_MEET, 6: NEVER_MEET };

// Each drill is a suite of the generic framework (lib/suite.ts): its kinds
// are template subsets, answered as in the original, by choice or by typing.
const drill = (id: string, title: string, intro: string, kinds: [string, Sources][]): TestDef =>
  suite({ id, title, intro, counts: [5, 10, 15, 20, 30], answers: ["original", "mc", "typed"], kinds: kinds.map(([l, src]) => kind(l, src)) });
const one = (src: Sources): [string, Sources][] => [["All", src]];

export const BANKED_TESTS: TestDef[] = [
  drill("area-perimeter", "Area and Perimeter",
    "Count unit squares, find perimeters of rectangles and L-, T-, U- and stair-shaped figures, and compare shapes with equal perimeters — 28 original templates with pictures and hints.",
    one(templates("geometry", [...range(7, 20), ...range(27, 40)], AREA_HINTS))),
  drill("time-number-line", "Elapsed Time on a Number Line",
    "How much time has passed? Elapsed time across the hour, noon and midnight, worked out on a time number line.",
    one(templates("time", [9, ...range(18, 27), ...range(29, 32)], TIME_HINTS))),
  drill("measurement", "Measurement",
    "Read a ruler to the nearest eighth, quarter or half inch, and convert kilograms, litres, kilometres and metres.",
    [["Rulers and metric units", templates("measurement", range(9, 30), MEASURE_HINTS)],
     ["Metric units only (kg, L, km, m)", templates("measurement", range(19, 30), MEASURE_HINTS)]]),
  drill("place-value", "Place Value",
    "Digits and their places, numbers in words, expanded form, abacus pictures and rounding — 19 original templates.",
    one(templates("placevalue", range(1, 19), PLACE_HINTS))),
  drill("multiples-factors", "Multiples and Factors",
    "Multiples, factors, common factors, primes and composites — 22 original templates.",
    one(templates("multfact", range(1, 22), MULT_HINTS))),
  drill("primes", "Prime Numbers",
    "Spot the prime or the composite number, add or find prime factors, and pick a prime factorization.",
    one(union(templates("multfact", [12, 13, 21, 22], MULT_HINTS), fixed([primeFactorization])))),
  drill("shapes", "Shapes: Polygons and Congruence",
    "Name polygons, count regular polygons, and decide whether two shapes are congruent.",
    ([["All", [17, 23, 24, 25, 26]], ["Polygons", [17, 23, 24]], ["Regular polygons", [17, 23]], ["Congruent shapes", [25, 26]]] as [string, number[]][])
      .map(([l, ids]): [string, Sources] => [l, templates("geometry", ids, COUNT_SIDES)])),
  drill("parallel-perpendicular", "Angles, Parallel and Perpendicular Lines",
    "Right angles, angles greater or less than a right angle, parallel lines, and letters with perpendicular segments.",
    one(union(templates("geometry", range(1, 6), ANGLE_HINTS), fixed([perpendicularLetters(false), perpendicularLetters(true)])))),
];
