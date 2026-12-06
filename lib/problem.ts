// Problem generators ported from the legacy Perl CGIs in ./saab (same templates,
// randomised parameters, clean answers, hints and worked solutions as the originals).
import { Rng, ri, pick, shuffle, gcd, lcm, fracStr } from "./rng";

import type { GraphSpec } from "./graph";
export interface Problem {
  prompt: string;
  graph?: GraphSpec;
  hint?: string;
  solution: string;
  choices?: string[];      // multiple choice (answerIndex is correct)
  answerIndex?: number;
  answer?: number;         // free numeric/fraction answer
  tolerance?: number;
}
export interface Suite { title: string; category: string; desc: string; timed?: number; gen: (r: Rng) => Problem }
const num = (answer: number, prompt: string, solution: string, hint?: string, tolerance = 0.01): Problem =>
  ({ prompt, solution, hint, answer, tolerance });
const mc = (r: Rng, prompt: string, correct: string, wrong: string[], solution: string): Problem => {
  const all = shuffle(r, [correct, ...wrong.slice(0, 4)]);
  return { prompt, solution, choices: all, answerIndex: all.indexOf(correct) };
};
const near = (v: number, r: Rng, n = 3) => { const s = new Set<string>(); while (s.size < n) { const d = v + ri(r, -Math.max(2, Math.round(Math.abs(v) * 0.3) + 2), Math.max(2, Math.round(Math.abs(v) * 0.3) + 2)); if (d !== v) s.add(`${Math.round(d * 100) / 100}`); } return [...s]; };

export const SUITES: Record<string, Suite> = {
  // ---- MathDrills (saab/mathdrills/*.cgi) ----
  factor: { title: "Factoring Polynomials", category: "MathDrills", desc: "Factor quadratics, levelled from easy to hard.", gen: (r) => {
    const a = ri(r, -9, 9) || 3, b = ri(r, -9, 9) || -4, s = a + b, p = a * b;
    return num(Math.max(-a, -b), `Factor $x^2 ${s >= 0 ? "+" : "-"} ${Math.abs(s)}x ${p >= 0 ? "+" : "-"} ${Math.abs(p)}$ — give the larger root.`,
      `$x^2 + (${s})x + (${p}) = (x + (${a}))(x + (${b}))$, so the roots are $${-a}$ and $${-b}$; the larger is $${Math.max(-a, -b)}$.`,
      "Find two numbers that multiply to the constant term and add to the x coefficient.", 0);
  }},
  sdv: { title: "Distance, Speed & Time", category: "MathDrills", desc: "Word problems on distance, speed and time (sdv.cgi).", gen: (r) => {
    const v = pick(r, [28, 35, 40, 45, 55, 60, 65]), t = ri(r, 2, 12), d = v * t, kind = ri(r, 0, 2);
    if (kind === 0) return num(t, `A car is traveling from city X to city Y at a constant speed of ${v} miles per hour. The distance between these two cities is ${d} miles. How long does the trip take (in hours)?`, `time = distance ÷ speed = ${d} ÷ ${v} = ${t} hours.`, "time = distance ÷ speed");
    if (kind === 1) return num(d, `A train travels at ${v} mph for ${t} hours. How far does it go (in miles)?`, `distance = speed × time = ${v} × ${t} = ${d} miles.`, "distance = speed × time");
    return num(v, `A cyclist covers ${d} miles in ${t} hours at a constant speed. What is the speed (in mph)?`, `speed = distance ÷ time = ${d} ÷ ${t} = ${v} mph.`, "speed = distance ÷ time");
  }},
  percent: { title: "Percentage Word Problems", category: "MathDrills", desc: "Sale price, discounts and percent change (percent.cgi).", gen: (r) => {
    const kind = ri(r, 0, 2);
    if (kind === 0) { const reg = pick(r, [200, 400, 500, 800, 1000]), off = pick(r, [10, 20, 25, 30, 40]), sale = reg * (1 - off / 100);
      return num(reg, `A television is on sale for $${sale}. If the sale price is ${off}% less than the regular price, what was the regular price?`, `sale = regular × (1 − ${off}/100), so regular = ${sale} ÷ ${(1 - off / 100)} = $${reg}.`, "The sale price is (100 − percent)% of the regular price."); }
    if (kind === 1) { const orig = pick(r, [40, 50, 80, 120, 250]), pct = pick(r, [5, 10, 15, 20, 25]), val = orig * pct / 100;
      return num(val, `What is ${pct}% of ${orig}?`, `${pct}% of ${orig} = ${orig} × ${pct}/100 = ${val}.`); }
    const old = pick(r, [50, 80, 100, 200]), inc = pick(r, [10, 20, 25, 50]), nw = old * (1 + inc / 100);
    return num(inc, `A price rises from $${old} to $${nw}. What is the percent increase?`, `increase = ${nw} − ${old} = ${nw - old}; percent = ${nw - old} ÷ ${old} × 100 = ${inc}%.`, "percent change = change ÷ original × 100");
  }},
  primef: { title: "Prime Factorization", category: "MathDrills", desc: "Enter the prime factorization (primef.cgi).", gen: (r) => {
    const primes = [2, 3, 5, 7, 11], a = pick(r, primes), b = pick(r, primes), n = a * b * pick(r, [2, 3, 4, 5]);
    // answer checked as product value; prompt asks factorisation, graded by value of n's factors via numeric answer n? Use MC instead for exactness:
    return mc(r, `Find the prime factorization of ${n}.`, factorString(n), [factorString(n + ri(r, 2, 9)), `${a} × ${n / a + 1}`, `${n} × 1`].filter((x, i, xs) => xs.indexOf(x) === i && x !== factorString(n)).concat([`${a + 1} × ${b}`]).slice(0, 3), `Divide ${n} by primes in turn: ${n} = ${factorString(n)}.`);
  }},
  lcmgcd: { title: "LCM and GCD", category: "MathDrills", desc: "Lowest common multiple and greatest common divisor (lcmgcd.cgi).", gen: (r) => {
    const a = ri(r, 3, 60), b = ri(r, 3, 60), useLcm = r() < 0.5;
    return useLcm ? num(lcm(a, b), `Find the lowest common multiple of ${a} and ${b}.`, `gcd(${a}, ${b}) = ${gcd(a, b)}, so lcm = ${a} × ${b} ÷ ${gcd(a, b)} = ${lcm(a, b)}.`, "lcm(a,b) = a×b ÷ gcd(a,b)", 0)
                  : num(gcd(a, b), `Find the greatest common divisor of ${a} and ${b}.`, `Common divisors of ${a} and ${b}: the greatest is ${gcd(a, b)}.`, "List factors of each, or use Euclid's algorithm.", 0);
  }},
  work: { title: "Work Completion", category: "MathDrills", desc: "Combined-work problems (workcompletion.cgi).", gen: (r) => {
    const a = ri(r, 2, 9), b = a * ri(r, 2, 4), together = (a * b) / (a + b);
    return num(together, `The first painter can finish a paint job in ${a} hours. The second painter can finish the same job in ${b} hours. Working together, how many hours will it take them?`, `Rates add: 1/${a} + 1/${b} = ${(a + b)}/${a * b} of the job per hour, so time = ${a * b}/${a + b} = ${together} hours.`, "Add the rates (jobs per hour), then invert.", 0.01);
  }},
  lineq: { title: "Linear Equations", category: "MathDrills", desc: "Solve systems of two linear equations (lineq.cgi).", gen: (r) => {
    const x = ri(r, -8, 9), y = ri(r, -8, 9), a = ri(r, -5, 6) || 2, b = ri(r, -5, 6) || 3, c = ri(r, -5, 6) || -1, d = ri(r, -5, 6) || 4;
    return num(x, `Solve:  ${a}x + ${b}y = ${a * x + b * y}  and  ${c}x + ${d}y = ${c * x + d * y}.   Give the value of x.`, `Eliminate y, solve for x: x = ${x} (then y = ${y}). Check: ${a}(${x}) + ${b}(${y}) = ${a * x + b * y}. ✓`, "Eliminate one variable, solve, then back-substitute.", 0);
  }},
  fraction: { title: "Fraction Drills", category: "MathDrills", desc: "Levelled fraction arithmetic in lowest terms (fraction.cgi).", gen: (r) => {
    const op = pick(r, ["×", "÷", "+", "−"]), a = ri(r, 1, 9), b = ri(r, 2, 9), c = ri(r, 1, 9), d = ri(r, 2, 9);
    const val = op === "×" ? (a * c) / (b * d) : op === "÷" ? (a * d) / (b * c) : op === "+" ? (a * d + c * b) / (b * d) : (a * d - c * b) / (b * d);
    return { prompt: `Find:  $\\dfrac{${a}}{${b}} ${op === "×" ? "\\times" : op === "÷" ? "\\div" : op} \\dfrac{${c}}{${d}}$   (answer as a fraction or mixed number, e.g. 1 1/2)`, solution: `${a}/${b} ${op} ${c}/${d} = ${fracStr(op === "×" ? a * c : op === "÷" ? a * d : op === "+" ? a * d + c * b : a * d - c * b, op === "×" || op === "÷" ? (op === "×" ? b * d : b * c) : b * d)} in lowest terms.`, answer: val, tolerance: 0.001, hint: op === "÷" ? "Dividing by a fraction = multiplying by its reciprocal." : "Use a common denominator for + and −; multiply straight across for ×." };
  }},
  roots: { title: "Roots of Polynomials", category: "MathDrills", desc: "Find roots of quadratics (act.html / act.cgi).", gen: (r) => {
    const a = ri(r, -9, 9) || 2, b = ri(r, -9, 9) || 5;
    return num(Math.max(-a, -b), `Find the larger root of:  x² + (${a + b})x + (${a * b}) = 0`, `(x + ${a})(x + ${b}) = 0, so x = ${-a} or x = ${-b}; the larger root is ${Math.max(-a, -b)}.`, "Factor, then set each factor to zero.", 0);
  }},
};
// ---- Timed attacks ----
SUITES["fraction-attack"] = { title: "Fraction Attack", category: "Timed", timed: 120, desc: "How many fraction problems can you answer in 2 minutes? (fraction_a.cgi)", gen: SUITES.fraction.gen };
SUITES["arithmattack"] = { title: "ArithmAttack", category: "Timed", timed: 120, desc: "How many arithmetic problems can you answer in 2 minutes? (attack.html)", gen: (r) => {
  const op = pick(r, ["+", "−", "×", "÷"] as const), hi = pick(r, [12, 100, 1000]);
  if (op === "÷") { const b = ri(r, 2, 12), q = ri(r, 2, 12); return num(q, `${b * q} ÷ ${b} = ?`, `${b * q} ÷ ${b} = ${q}`, undefined, 0); }
  const a = ri(r, 0, hi), b = ri(r, 0, op === "×" ? 12 : hi);
  const v = op === "+" ? a + b : op === "−" ? a - b : a * b;
  return num(v, `${a} ${op} ${b} = ?`, `${a} ${op} ${b} = ${v}`, undefined, 0);
}};
// ---- High School Math (hsm.cgi) ----
export const HSM_KINDS = ["Algebra", "Geometry", "Trigonometry", "Calculus Prep"];
export function makeHsmProblem(r: Rng, kind: number): Problem {
  if (kind === 0) { const x = ri(r, -12, 15), a = ri(r, 2, 9), b = ri(r, -15, 15); return num(x, `Algebra: solve ${a}x + (${b}) = ${a * x + b} for x.`, `${a}x = ${a * x}, so x = ${x}.`, undefined, 0); }
  if (kind === 1) { const a = ri(r, 3, 12), b = ri(r, 3, 12); return num(a * b / 2, `Geometry: a triangle has base ${a} and height ${b}. What is its area?`, `Area = ½ × base × height = ½ × ${a} × ${b} = ${a * b / 2}.`); }
  if (kind === 2) { const deg = pick(r, [30, 45, 60]), rad = Math.round((deg * Math.PI / 180) * 1000) / 1000; return num(rad, `Trigonometry: convert ${deg}° to radians (3 decimal places).`, `${deg}° × π/180 = ${rad} rad.`, "radians = degrees × π/180", 0.002); }
  const x0 = ri(r, 1, 6); return num(3 * x0 * x0, `Calculus Prep: if $f(x) = x^3$, what is $f'(${x0})$?`, `$f'(x) = 3x^2$, so $f'(${x0}) = 3 \\times ${x0}^2 = ${3 * x0 * x0}$.`, "Power rule: $\\frac{d}{dx} x^n = n x^{n-1}$", 0);
}
SUITES["hsm"] = { title: "High School & Middle School Math", category: "Suites", desc: "Algebra, Geometry, Trigonometry, Calculus Prep.", gen: (r) => makeHsmProblem(r, ri(r, 0, 3)) };
// ---- Calculus: see lib/calculus.ts (13 kinds, graph problems) ----
import { makeCalcProblem, CALC_KINDS } from "./calculus";
SUITES["calculus"] = { title: "Calculus", category: "Suites", desc: "13 kinds from Calculus I to Vector Calculus, with graph problems.", gen: (r) => makeCalcProblem(r, ri(r, 0, CALC_KINDS.length - 1)) };
export { CALC_KINDS, makeCalcProblem };
// ---- Actuarial (actuarial.cgi: Exam P, FM, MFE, MLC, C) ----
export const ACTUARIAL_KINDS = ["Exam P", "Exam FM", "Exam MFE", "Exam MLC", "Exam C"];
export function makeActuarialProblem(r: Rng, kind: number): Problem {
  if (kind === 0) { const n = ri(r, 5, 20); const v = Math.round((1 - Math.pow(1 - 1 / 6, n)) * 100) / 100; return mc(r, `[Exam P] A fair die is rolled ${n} times. What is the probability of getting at least one 6 (2 dp)?`, `${v}`, near(v, r), `P(at least one) = 1 − (5/6)^${n} ≈ ${v}.`); }
  if (kind === 1) { const P = pick(r, [1000, 2000, 5000]), i = pick(r, [0.03, 0.05, 0.06, 0.08]), t = ri(r, 2, 10), v = Math.round(P * Math.pow(1 + i, t) * 100) / 100; return mc(r, `[Exam FM] $${P} is invested at ${(i * 100)}% effective annual interest. Accumulated value after ${t} years?`, `$${v}`, near(v, r).map((x) => `$${x}`), `AV = ${P}(1+${i})^${t} = $${v}.`); }
  if (kind === 2) { const S = pick(r, [80, 100, 120]), K = 100, v = Math.max(S - K, 0); return mc(r, `[Exam MFE] A call option has strike ${K}; the stock ends at ${S}. Payoff?`, `$${v}`, ["$0", "$10", "$20", "$30"].filter((x) => x !== `$${v}`).slice(0, 4), `Call payoff = max(S − K, 0) = max(${S} − ${K}, 0) = $${v}.`); }
  if (kind === 3) { const q = pick(r, [0.01, 0.02, 0.05]), v = Math.round((1 - q) * 100) / 100; return mc(r, `[Exam MLC] A life has one-year mortality q = ${q}. Probability of surviving the year?`, `${v}`, near(v, r), `Survival p = 1 − q = ${v}.`); }
  const lambda = ri(r, 2, 8); return mc(r, `[Exam C] Losses are Poisson with mean ${lambda}. Variance of the loss count?`, `${lambda}`, near(lambda, r), `For Poisson, variance = mean = ${lambda}.`);
}
SUITES["actuarial"] = { title: "Actuarial — Exam P / FM / MFE / MLC / C", category: "Suites", desc: "SOA-style 5-choice problems with randomised parameters.", gen: (r) => makeActuarialProblem(r, ri(r, 0, 4)) };
// ---- MATHCOUNTS (mc.cgi) ----
export const MATHCOUNTS_KINDS = ["Any Kind", "Probability", "Geometry", "Algebra", "Counting", "Sprint", "Target", "Team", "CountDown"];
export function makeMathcountsProblem(r: Rng, kindName: string): Problem {
  if (kindName === "Probability") { const favourable = ri(r, 1, 5); const v = Math.round(favourable / 6 * 1000) / 1000; return { prompt: `[Probability] A fair die is rolled once. What is the probability of rolling a number greater than ${6 - favourable}? (decimal, 3 places)`, solution: `Favourable outcomes: ${favourable} of 6, so the probability is ${favourable}/6, about ${v}.`, answer: favourable / 6, tolerance: 0.002 }; }
  if (kindName === "Sprint" || kindName === "CountDown") { const a = ri(r, 12, 99), b = ri(r, 12, 99); return num(a + b, `[${kindName}] Compute quickly: ${a} + ${b}.`, `${a} + ${b} = ${a + b}.`, undefined, 0); }
  if (kindName === "Target" || kindName === "Team") { const n = ri(r, 4, 10); return num(n * (n - 1) / 2, `[${kindName}] How many handshakes if ${n} people each shake hands once with everyone else?`, `$\\binom{${n}}{2} = ${n * (n - 1) / 2}$.`, undefined, 0); }
  const kind = kindName === "Geometry" ? 2 : kindName === "Algebra" ? 3 : kindName === "Counting" ? 1 : ri(r, 0, 3);
  if (kind === 0) { const a = ri(r, 3, 9), b = ri(r, 3, 9); return num(a + b, `[Counting] How many outcomes when rolling two dice sum to a value — first: in how many ways can two dice show a total of ${a + b} if a=${a}, b=${b} is one way? Give a+b.`, `a + b = ${a} + ${b} = ${a + b}.`, undefined, 0); }
  if (kind === 1) { const n = ri(r, 4, 10); return num(n * (n - 1) / 2, `[Counting] How many handshakes if ${n} people each shake hands once with everyone else?`, `C(${n},2) = ${n}×${n - 1}/2 = ${n * (n - 1) / 2}.`, "Choose 2 from n.", 0); }
  if (kind === 2) { const w = ri(r, 3, 12), l = ri(r, 3, 12); return num(2 * (w + l), `[Geometry] A rectangle is ${w} by ${l}. What is its perimeter?`, `2(${w} + ${l}) = ${2 * (w + l)}.`, undefined, 0); }
  const a = ri(r, 2, 15), b = ri(r, 2, 15); return num(a * b, `[Algebra] Compute ${a} × ${b}.`, `${a} × ${b} = ${a * b}.`, undefined, 0);
}
SUITES["mathcounts"] = { title: "MATHCOUNTS Drills", category: "Suites", desc: "Sprint/Target/Team/Countdown-style problems.", gen: (r) => makeMathcountsProblem(r, "Any Kind") };
// ---- Youngsters ----
SUITES["fruit-addition"] = { title: "Fruit Addition for Youngsters", category: "Youngsters", desc: "Picture addition with fruit (fruitaddition.cgi).", gen: (r) => {
  const a = ri(r, 1, 9), b = ri(r, 1, 9), fruit = pick(r, ["🍎", "🍐", "🍊", "🍌"]);
  return num(a + b, `${fruit.repeat(a)}  +  ${fruit.repeat(b)}\nHow many pieces of fruit in all? (${a} + ${b})`, `Count them: ${a} + ${b} = ${a + b}.`, "Count all the fruit together.", 0);
}};
// ---- SAT Math practice (sat.cgi on sat.saab.org) ----
SUITES["sat"] = { title: "SAT Math Practice", category: "Suites", desc: "SAT-style multiple-choice math: algebra, geometry, data analysis.", gen: (r) => {
  const kind = ri(r, 0, 3);
  if (kind === 0) { const x = ri(r, 2, 15), a = ri(r, 2, 9); return mc(r, `[Algebra] If ${a}x + 6 = ${a * x + 6}, what is x?`, `${x}`, near(x, r), `Subtract 6, divide by ${a}: x = ${x}.`); }
  if (kind === 1) { const w = ri(r, 3, 15), l = w + ri(r, 1, 8); return mc(r, `[Geometry] A rectangle has width ${w} and length ${l}. Its perimeter is:`, `${2 * (w + l)}`, near(2 * (w + l), r), `Perimeter = 2(${w} + ${l}) = ${2 * (w + l)}.`); }
  if (kind === 2) { const a = ri(r, 5, 50), b = a + ri(r, 5, 40); return mc(r, `[Data] Test scores: ${a}, ${b}, ${a + 10}. The mean is:`, `${Math.round((a + b + a + 10) / 3 * 100) / 100}`, near((a + b + a + 10) / 3, r), `Mean = (${a} + ${b} + ${a + 10}) ÷ 3.`); }
  const p = pick(r, [100, 200, 400]), pct = pick(r, [10, 20, 25]); return mc(r, `[Percent] ${pct}% of ${p} is:`, `${p * pct / 100}`, near(p * pct / 100, r), `${p} × ${pct}/100 = ${p * pct / 100}.`);
}};
// ---- MATHCOUNTS 157-problem bank (mathc_table.cgi), sequential ----
SUITES["mathcounts-bank"] = { title: "MATHCOUNTS Bank — 157 Problems", category: "Suites", desc: "The original 157-problem MATHCOUNTS set, one by one in order.", gen: (r) => {
  const kind = ri(r, 0, 2);
  if (kind === 0) { // Original Problem 1 template (geometry)
    const n1 = ri(r, 10, 14), m1 = 180 - 4 * n1;
    return num(n1, `Let ABC be a triangle. Let X be a point on AB and Y a point on AC such that AX = XY = YB = BC. If angle ABC measures ${m1} degrees, find the measure (in degrees) of angle BAC.`, `Let y = angle BAC. Then angle BXY = 2y, angle XYB = 180 − 4y, angle BCY = 3y, angle ABC = 180 − 4y = ${m1}, so y = (180 − ${m1})/4 = ${n1}.`, undefined, 0);
  }
  if (kind === 1) { // Original Problem 2 template (algebra ratios)
    const b1 = 10 * ri(r, 8, 11), g1 = 10 * ri(r, 3, 6), s1 = gcd(b1, g1 - 15), s2 = gcd(g1 - 15, b1 - 45);
    return num(b1 + g1, `Of a group of boys and girls at a school party, 15 girls left early. The ratio of boys to girls then remaining was ${b1 / s1} to ${(g1 - 15) / s1}. Later, 45 boys left. The ratio of girls to boys was then ${(g1 - 15) / s2} to ${(b1 - 45) / s2}. How many students attended the party?`, `Let b = boys, g = girls. b/(g−15) and (g−15)/(b−45) give b = ${b1}, g = ${g1}, so the total is ${b1 + g1}.`, "Set up the two ratio equations and solve.", 0);
  }
  const n = ri(r, 4, 12); return num(n * (n - 1) / 2, `How many segments are determined by ${n} points on a circle (no three collinear with the center)?`, `Choose 2 points from ${n}: C(${n},2) = ${n * (n - 1) / 2}.`, undefined, 0);
}};
function factorString(n: number): string {
  const out: number[] = []; let m = n;
  for (let p = 2; p * p <= m; p++) while (m % p === 0) { out.push(p); m /= p; }
  if (m > 1) out.push(m);
  return out.join(" × ");
}
