// primef.cgi, lcmgcd.cgi, base.cgi, fraction.cgi, probability.cgi.
import { ri, gcd, lcm, mulberry32, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { def, distinct } from "../util";
import { rotating, primeFactors, pfText, pfTex, primeFactorCheck, isPrime, Qr, qTex, type Q, type Template } from "./common";

const LEVELS = { label: "Level", choices: ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"], default: 0 };
const PRIMES = [[2, 3, 5], [2, 3, 5, 7], [2, 3, 5, 7, 11], [2, 3, 5, 7, 11, 13], [2, 3, 5, 7, 11, 13, 17]];

// GenNumber: exponents 0..2; from level 3 on, primes after the first three
// are used only half the time. `force` is the prime index whose exponent is
// at least 1 (primef: the last prime; lcmgcd: the first, so both are even).
function genNumber(r: Rng, levIdx: number, force: "last" | "first"): number {
  const ps = PRIMES[levIdx];
  for (;;) {
    const e = ps.map(() => ri(r, 0, 2));
    if (force === "first") e[0] ||= 1; else e[ps.length - 1] ||= 1;
    let n = 1;
    ps.forEach((p, i) => { if (levIdx < 2 || i <= 2 || r() < 0.5) n *= p ** e[i]; });
    if (n >= 4 && !isPrime(n)) return n; // the original could ask for 1 or a bare prime
  }
}
const divisionSteps = (n: number) => {
  const steps: string[] = []; let m = n;
  for (const [p, e] of [...primeFactors(n)].sort((a, b) => a[0] - b[0])) for (let k = 0; k < e; k++) { steps.push(`${m} \\div ${p} = ${m / p}`); m /= p; }
  return steps.join(",\\ ");
};

// ---------- primef ----------
export const PRIMEF_TEST = def({
  id: "primef",
  title: "Prime Factorization",
  intro: "Type the prime factorization, e.g. 2^2 3 5^2 (any order; 2*2*3*5*5 also works).",
  options: [LEVELS],
  gen: distinct((r, o) => {
    const lev = o[0] ?? 0, n = genNumber(r, lev, "last"), m = primeFactors(n);
    const top = [...m].sort((a, b) => b[0] - a[0])[0];
    return {
      prompt: `Find the prime factorization of ${n}.\nEnter the prime factorization below separated by a blank space. To enter the prime factorization of $300 = 2^2 \\cdot 3 \\cdot 5^2$, you can enter it in any order: 3 2^2 5^2.`,
      check: primeFactorCheck(n),
      answerLabel: `$${pfTex(m)}$ (typed ${pfText(m)})`, accept: [pfText(m)], // check() grades; accept[0] is how it is typed
      placeholder: "e.g. 2^2 3 5^2",
      hint: `Part of your answer is $${top[1] > 1 ? `${top[0]}^{${top[1]}}` : top[0]}$ (typed ${top[1] > 1 ? `${top[0]}^${top[1]}` : top[0]}).`,
      solution: `Divide by primes, smallest first: $${divisionSteps(n)}$. So $${n} = ${pfTex(m)}$, entered as ${pfText(m)}.`,
    };
  }),
});

// ---------- lcmgcd ----------
function lcmgcdProblem(r: Rng, lev: number, isLcm: boolean): Problem {
  let a = 0, b = 0; do { a = genNumber(r, lev, "first"); b = genNumber(r, lev, "first"); } while (a === b);
  const fa = primeFactors(a), fb = primeFactors(b), ans = isLcm ? lcm(a, b) : gcd(a, b);
  const all = [...new Set([...fa.keys(), ...fb.keys()])].sort((x, y) => x - y);
  const pick = all.map((p) => [p, (isLcm ? Math.max : Math.min)(fa.get(p) ?? 0, fb.get(p) ?? 0)] as [number, number]).filter(([, e]) => e > 0);
  const res = pick.map(([p, e]) => (e > 1 ? `${p}^{${e}}` : `${p}`)).join(" \\cdot ");
  return {
    prompt: isLcm ? `Find the lowest common multiple of ${a} and ${b}.` : `Find the greatest common divisor of ${a} and ${b}.`,
    answer: ans, tolerance: 0, keys: [], // always a whole number: no symbol keys
    hint: `The prime factorizations are $${a} = ${pfTex(fa)}$ and $${b} = ${pfTex(fb)}$.`,
    solution: `$${a} = ${pfTex(fa)}$ and $${b} = ${pfTex(fb)}$. The ${isLcm ? "LCM takes every prime with its highest" : "GCD takes the common primes with their lowest"} exponent: $${res} = ${ans}$.`,
  };
}
export const LCMGCD_TEST = def({
  id: "lcmgcd",
  title: "LCM and GCD",
  intro: "Lowest common multiple and greatest common divisor, in turn.",
  options: [LEVELS],
  gen: (seed, n, o) => { const r = mulberry32(seed), start = r() < 0.5 ? 0 : 1; return Array.from({ length: n }, (_, i) => lcmgcdProblem(r, o[0] ?? 0, (i + start) % 2 === 0)); },
});

// ---------- base ----------
const toBase = (n: number, b: number) => n.toString(b);
const digitCheck = (want: string, b: number) => (input: string) => {
  const s = input.trim().replace(/\s+/g, "").replace(/_\{?\d+\}?$/, "");
  return /^\d+$/.test(s) && [...s].every((c) => +c < b) && s.replace(/^0+(?=\d)/, "") === want;
};
const expansion = (digits: string, b: number) => [...digits].map((d, i) => { const k = digits.length - 1 - i; return k === 0 ? d : k === 1 ? `${d} \\cdot ${b}` : `${d} \\cdot ${b}^{${k}}`; }).join(" + ");
const divisionChain = (n: number, b: number) => {
  const rows: string[] = []; let m = n;
  while (m > 0) { rows.push(`${m} = ${b} \\cdot ${Math.floor(m / b)} + ${m % b}`); m = Math.floor(m / b); }
  return rows.join(",\\ ");
};
const baseHint1 = (n: number, b: number) => `Divide the number ${n} by ${b}. Call $q_1$ the quotient and $r_1$ the remainder. Divide $q_1$ by ${b}; call $q_2$ the quotient and $r_2$ the remainder. Continue this way until you get $q_n < ${b}$. The answer is $q_n r_n r_{n-1} \\ldots r_1$ (the last quotient followed by the remainders in reverse order).`;
const BASE_T: Template[] = [
  (r, o) => { const lv = (o[0] ?? 0) + 1, n = ri(r, 10, 30 * lv + 9), b = ri(r, 2, 8), w = toBase(n, b);
    return { prompt: `The number ${n} is written in base 10. Write it in base ${b}.`, check: digitCheck(w, b), answerLabel: w, placeholder: "digits only",
      hint: baseHint1(n, b), solution: `$${divisionChain(n, b)}$. Reading the remainders from the last one up: ${w} (base ${b}). Check: $${expansion(w, b)} = ${n}$.` }; },
  (r, o) => { const lv = (o[0] ?? 0) + 1, n = ri(r, 10, 30 * lv + 9); const b = ri(r, 2, 8), w = toBase(n, b);
    return { prompt: `The number ${w} is written in base ${b}. Write it in base 10.`, check: digitCheck(`${n}`, 10), answerLabel: `${n}`, placeholder: "digits only",
      hint: `Your answer should be: $${expansion(w, b)}$.`, solution: `$${expansion(w, b)} = ${n}$.` }; },
  (r, o) => { const lv = (o[0] ?? 0) + 1, n = ri(r, 10, 30 * lv + 9); let b1 = 2, b2 = 2; while (b1 === b2) { b1 = ri(r, 2, 8); b2 = ri(r, 2, 8); }
    const w1 = toBase(n, b1), w2 = toBase(n, b2);
    return { prompt: `The number ${w1} is written in base ${b1}. Write it in base ${b2}.`, check: digitCheck(w2, b2), answerLabel: w2, placeholder: "digits only",
      hint: `Write the number first in base 10 as $${expansion(w1, b1)}$ and then write it in base ${b2}.`,
      solution: `In base 10: $${expansion(w1, b1)} = ${n}$. Then $${divisionChain(n, b2)}$, so the answer is ${w2} (base ${b2}).` }; },
];
export const BASE_TEST = def({
  id: "base",
  title: "Number Bases",
  intro: "Convert whole numbers between bases 2 to 10.",
  options: [LEVELS],
  gen: rotating(BASE_T),
});

// ---------- fraction ----------
const OPS = ["Addition", "Subtraction", "Multiplication", "Division"];
const NN = [5, 10, 15, 30, 100];
const showFrac = (n: number, d: number) => (n === d ? "1" : d === 1 ? `${n}` : `\\frac{${n}}{${d}}`);
// The original's exact-form rule: integers bare, proper fractions reduced as
// a/b, improper ones as a mixed number c a/b.
export function fractionFormCheck(q: Q) {
  const [N, D] = q;
  return (input: string) => {
    const s = input.trim().replace(/\s+/g, " ");
    if (D === 1) return /^\d+$/.test(s) && +s === N;
    if (N > D) { const m = s.match(/^(\d+) (\d+) ?\/ ?(\d+)$/); return !!m && +m[1] === Math.floor(N / D) && +m[2] === N % D && +m[3] === D; }
    const m = s.match(/^(\d+) ?\/ ?(\d+)$/); return !!m && +m[1] === N && +m[2] === D;
  };
}
const formLabel = ([N, D]: Q) => (D === 1 ? `${N}` : N > D ? `${Math.floor(N / D)} ${N % D}/${D}` : `${N}/${D}`);
function fractionProblem(r: Rng, op: number, lev: number): Problem {
  const nn = NN[lev];
  let n1 = 0, d1 = 0, n2 = 0, d2 = 0;
  do { n1 = ri(r, 1, nn); d1 = ri(r, 1, nn); n2 = ri(r, 1, nn); d2 = ri(r, 1, nn); } while (op === 1 && n1 * d2 === n2 * d1); // 0 result crashed the original
  if (op === 1 && n1 * d2 < n2 * d1) [n1, d1, n2, d2] = [n2, d2, n1, d1];
  // n/n is shown as 1 (as in the original), so work with 1/1 too
  if (n1 === d1) n1 = d1 = 1;
  if (n2 === d2) n2 = d2 = 1;
  const [un, ud] = op === 0 ? [n1 * d2 + n2 * d1, d1 * d2] : op === 1 ? [n1 * d2 - n2 * d1, d1 * d2] : op === 2 ? [n1 * n2, d1 * d2] : [n1 * d2, d1 * n2];
  const q = Qr(un, ud), sign = ["+", "-", "\\times", "\\div"][op];
  const how = [
    `Use the common denominator $${d1} \\cdot ${d2}$: $\\dfrac{${n1} \\cdot ${d2} + ${n2} \\cdot ${d1}}{${d1} \\cdot ${d2}}`,
    `Use the common denominator $${d1} \\cdot ${d2}$: $\\dfrac{${n1} \\cdot ${d2} - ${n2} \\cdot ${d1}}{${d1} \\cdot ${d2}}`,
    `Multiply numerators and denominators: $\\dfrac{${n1} \\cdot ${n2}}{${d1} \\cdot ${d2}}`,
    `Multiply by the reciprocal: $\\dfrac{${n1}}{${d1}} \\times \\dfrac{${d2}}{${n2}} = \\dfrac{${n1} \\cdot ${d2}}{${d1} \\cdot ${n2}}`,
  ][op];
  const g = gcd(un, ud);
  return {
    prompt: `${op === 0 ? "An" : "A"} ${OPS[op].toLowerCase()} fraction drill. Write your answer in lowest terms as a/b. To get credit you must write your answer in mixed number form if needed, as c a/b.\n\n$${showFrac(n1, d1)} ${sign} ${showFrac(n2, d2)}$`,
    check: fractionFormCheck(q),
    answerLabel: formLabel(q),
    placeholder: "e.g. 3/4 or 2 1/3",
    hint: ["Use a common denominator, add the numerators, then simplify.", "Use a common denominator, subtract the numerators, then simplify.", "Multiply the numerators and the denominators, then simplify.", "Multiply the first fraction by the reciprocal of the second, then simplify."][op],
    solution: `${how} = \\dfrac{${un}}{${ud}}$ (the answer with no simplification).${g > 1 ? ` Dividing by the GCD ${g}: $\\dfrac{${un}}{${ud}} = ${qTex(q)}$.` : ""}${q[1] !== 1 && q[0] > q[1] ? ` As a mixed number: $${qTex(q)} = ${Math.floor(q[0] / q[1])}\\tfrac{${q[0] % q[1]}}{${q[1]}}$.` : ""} Answer: ${formLabel(q)}.`,
  };
}
export const FRACTION_TEST = def({
  id: "fraction",
  title: "Fraction Drills",
  intro: "Add, subtract, multiply or divide fractions. Answers must be in lowest terms, as a mixed number when needed.",
  options: [{ label: "Operation", choices: OPS, default: 2 }, LEVELS],
  gen: distinct((r, o) => fractionProblem(r, o[0] ?? 2, o[1] ?? 0)),
});

// ---------- probability ----------
const lowestCheck = ([N, D]: Q) => (input: string) => {
  const m = input.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
  return D === 1 ? input.trim() === `${N}` : !!m && +m[1] === N && +m[2] === D;
};
const PROB_T: Template[] = [
  (r) => { const n = ri(r, 3, 6), m = 100 * ri(r, 3, 6), den = 2 ** n, q: Q = [den - 1, den];
    return { prompt: `We select ${n} numbers at random, with replacement, from the set of integers from 1 to ${m} inclusive. What is the probability that the product of the ${n} numbers is even? Express your answer as a common fraction in lowest terms.`,
      check: lowestCheck(q), answerLabel: `${q[0]}/${q[1]}`, placeholder: "a/b",
      hint: "The product is odd only when every one of the numbers is odd.",
      solution: `Exactly half of the integers 1 to ${m} are odd. For the product to be odd, all ${n} numbers must be odd; the probability of this event is $\\left(\\tfrac12\\right)^{${n}} = \\tfrac{1}{${den}}$. For the product to be even, at least one of the ${n} numbers must be even; the probability of this event is $1 - \\tfrac{1}{${den}} = \\tfrac{${den - 1}}{${den}}$.` }; },
  (r) => { const n = ri(r, 30, 99), sq: number[] = [];
    for (let a = 0; a * a < n; a++) sq.push(a * a);
    const list = Array.from({ length: n - 1 }, (_, i) => i + 1).filter((x) => sq.some((s) => sq.includes(x - s)));
    const q = Qr(list.length, n - 1), s2 = Math.floor(Math.sqrt(n - 1));
    return { prompt: `Randomly select an integer $x$ such that $0 < x < ${n}$. What is the probability that $x$ is the sum of two perfect squares? (0 counts as a perfect square, so $9 = 0^2 + 3^2$ qualifies.) Express your answer as a fraction in lowest terms.`,
      check: lowestCheck(q), answerLabel: `${q[0]}/${q[1]}`, placeholder: "a/b",
      hint: `Make an addition table of the squares $0^2, 1^2, \\ldots, ${s2}^2$ with itself and keep the sums below ${n}.`,
      solution: `Here are all $x$ with $0 < x < ${n}$ that are a sum of two perfect squares: ${list.join(", ")}. There are ${list.length} of them out of ${n - 1} possible choices, so the probability is $\\dfrac{${list.length}}{${n - 1}}${q[1] !== n - 1 ? ` = ${qTex(q)}` : ""}$. One way to find the list is an addition table of $0^2, 1^2, \\ldots, ${s2}^2$ with itself, removing repeats and sums $\\ge ${n}$. Beware of numbers like $25 = 0 + 25 = 9 + 16$ and $50 = 1 + 49 = 25 + 25$ that appear twice.` }; },
];
export const PROBABILITY_TEST = def({
  id: "probability",
  title: "Probability Problems",
  intro: "Probability word problems with answers as fractions in lowest terms.",
  gen: rotating(PROB_T),
});
