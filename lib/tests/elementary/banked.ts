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
    const base = { prompt: `What is the prime factorization of $${n}$?`, solution: `Notice that $${tex} = ${n}$.\nHence the answer is $${tex}$.` };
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
const COUNT_SIDES = { 17: "Count the sides.", 23: "Count the sides." };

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
    one(templates("time", [9, ...range(18, 27), ...range(29, 32)]))),
  drill("measurement", "Measurement",
    "Read a ruler to the nearest eighth, quarter or half inch, and convert kilograms, litres, kilometres and metres.",
    [["Rulers and metric units", templates("measurement", range(9, 30), MEASURE_HINTS)],
     ["Metric units only (kg, L, km, m)", templates("measurement", range(19, 30), MEASURE_HINTS)]]),
  drill("place-value", "Place Value",
    "Digits and their places, numbers in words, expanded form, abacus pictures and rounding — 19 original templates.",
    one(templates("placevalue", range(1, 19)))),
  drill("multiples-factors", "Multiples and Factors",
    "Multiples, factors, common factors, primes and composites — 22 original templates.",
    one(templates("multfact", range(1, 22)))),
  drill("primes", "Prime Numbers",
    "Spot the prime or the composite number, add or find prime factors, and pick a prime factorization.",
    one(union(templates("multfact", [12, 13, 21, 22]), fixed([primeFactorization])))),
  drill("shapes", "Shapes: Polygons and Congruence",
    "Name polygons, count regular polygons, and decide whether two shapes are congruent.",
    ([["All", [17, 23, 24, 25, 26]], ["Polygons", [17, 23, 24]], ["Regular polygons", [17, 23]], ["Congruent shapes", [25, 26]]] as [string, number[]][])
      .map(([l, ids]): [string, Sources] => [l, templates("geometry", ids, COUNT_SIDES)])),
  drill("parallel-perpendicular", "Angles, Parallel and Perpendicular Lines",
    "Right angles, angles greater or less than a right angle, parallel lines, and letters with perpendicular segments.",
    one(union(templates("geometry", range(1, 6)), fixed([perpendicularLetters(false), perpendicularLetters(true)])))),
];
