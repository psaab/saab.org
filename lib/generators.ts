// Problem generators ported from the legacy Perl CGIs in ./saab (same templates,
// randomised parameters, clean answers, hints and worked solutions as the originals).
import { Rng, ri, pick, shuffle, gcd, lcm, fracStr } from "./rng";

export interface Problem {
  prompt: string;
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
  factor: { title: "Factoring Polynomials", category: "MathDrills", desc: "Factor quadratics, levelled like the original factor.cgi.", gen: (r) => {
    const a = ri(r, -9, 9) || 3, b = ri(r, -9, 9) || -4, s = a + b, p = a * b;
    return num(Math.max(-a, -b), `Factor:  x² ${s >= 0 ? "+" : "−"} ${Math.abs(s)}x ${p >= 0 ? "+" : "−"} ${Math.abs(p)}   —  give the larger root.`,
      `x² + (${s})x + (${p}) = (x + (${a}))(x + (${b})), so the roots are ${-a} and ${-b}; the larger is ${Math.max(-a, -b)}.`,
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
    return { prompt: `Find:  ${a}/${b} ${op} ${c}/${d}   (answer as a fraction or mixed number, e.g. 1 1/2)`, solution: `${a}/${b} ${op} ${c}/${d} = ${fracStr(op === "×" ? a * c : op === "÷" ? a * d : op === "+" ? a * d + c * b : a * d - c * b, op === "×" || op === "÷" ? (op === "×" ? b * d : b * c) : b * d)} in lowest terms.`, answer: val, tolerance: 0.001, hint: op === "÷" ? "Dividing by a fraction = multiplying by its reciprocal." : "Use a common denominator for + and −; multiply straight across for ×." };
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
SUITES["hsm"] = { title: "High School & Middle School Math", category: "Suites", desc: "Algebra, Geometry, Trigonometry, Calculus Prep — 1–30 problems (hsm.cgi).", gen: (r) => {
  const kind = ri(r, 0, 3);
  if (kind === 0) { const x = ri(r, -12, 15), a = ri(r, 2, 9), b = ri(r, -15, 15); return num(x, `Algebra: solve ${a}x + (${b}) = ${a * x + b} for x.`, `${a}x = ${a * x}, so x = ${x}.`, undefined, 0); }
  if (kind === 1) { const a = ri(r, 3, 12), b = ri(r, 3, 12); return num(a * b / 2, `Geometry: a triangle has base ${a} and height ${b}. What is its area?`, `Area = ½ × base × height = ½ × ${a} × ${b} = ${a * b / 2}.`); }
  if (kind === 2) { const deg = pick(r, [30, 45, 60]), rad = Math.round((deg * Math.PI / 180) * 1000) / 1000; return num(rad, `Trigonometry: convert ${deg}° to radians (3 decimal places).`, `${deg}° × π/180 = ${rad} rad.`, "radians = degrees × π/180", 0.002); }
  const x0 = ri(r, 1, 6); return num(3 * x0 * x0, `Calculus Prep: if f(x) = x³, what is f′(${x0})?`, `f′(x) = 3x², so f′(${x0}) = 3 × ${x0}² = ${3 * x0 * x0}.`, "Power rule: d/dx xⁿ = n·xⁿ⁻¹", 0);
}};
// ---- Calculus (calculus.cgi, 13 topics) ----
const calcTopics: [string, (r: Rng) => Problem][] = [
  ["Review of functions", (r) => { const a = ri(r, 2, 6), x = ri(r, 1, 8); return num(a * x + 3, `f(x) = ${a}x + 3. Find f(${x}).`, `f(${x}) = ${a}×${x} + 3 = ${a * x + 3}.`, undefined, 0); }],
  ["Limits and Continuity", (r) => { const a = ri(r, 2, 9); return num(a + 1, `Evaluate lim (x→${a}) of (x² − 1)/(x − 1).`, `(x²−1)/(x−1) = x+1 for x≠1, so the limit is ${a}+1 = ${a + 1}.`, "Factor and cancel, then substitute.", 0); }],
  ["Derivatives I", (r) => { const n = ri(r, 2, 6), x = ri(r, 1, 5); return num(n * Math.pow(x, n - 1), `If f(x) = x^${n}, find f′(${x}).`, `f′(x) = ${n}x^${n - 1}, so f′(${x}) = ${n * Math.pow(x, n - 1)}.`, undefined, 0); }],
  ["Derivatives II", (r) => { const a = ri(r, 2, 8), x = ri(r, 1, 4); return num(2 * a * x, `If f(x) = ${a}x², find f′(${x}).`, `f′(x) = ${2 * a}x, so f′(${x}) = ${2 * a * x}.`, undefined, 0); }],
  ["Derivatives III", (r) => { const x = ri(r, 1, 3); return num(Math.round(Math.exp(x) * 100) / 100, `If f(x) = e^x, find f′(${x}) (2 decimal places).`, `f′(x) = e^x, so f′(${x}) = e^${x} ≈ ${Math.round(Math.exp(x) * 100) / 100}.`, undefined, 0.02); }],
  ["Calculus II Part 1", (r) => { const n = ri(r, 1, 4); return num(1 / (n + 1), `Evaluate ∫₀¹ x^${n} dx (as a decimal).`, `∫₀¹ x^${n} dx = [x^${n + 1}/${n + 1}]₀¹ = 1/${n + 1} ≈ ${Math.round(1 / (n + 1) * 1000) / 1000}.`, undefined, 0.002); }],
  ["Calculus II Part 2", (r) => { const a = ri(r, 2, 9); return num(a * a, `Evaluate ∫₀^${a} 2x dx.`, `∫ 2x dx = x², so ∫₀^${a} = ${a}² = ${a * a}.`, undefined, 0); }],
  ["Calculus II Part 3", (r) => { const n = ri(r, 2, 6), v = 2 * (1 - Math.pow(0.5, n)); return num(v, `Find the sum of the first ${n} terms of 1 + 1/2 + 1/4 + 1/8 + …`, `Geometric series: S = (1 − (1/2)^${n})/(1 − 1/2) = ${v}.`, "S = a(1−rⁿ)/(1−r)", 0.001); }],
  ["Vectors, Lines, Planes", (r) => { const a = ri(r, 1, 6), b = ri(r, 1, 6), c = ri(r, 1, 6), d = ri(r, 1, 6); return num(a * c + b * d, `Find the dot product of (${a}, ${b}) and (${c}, ${d}).`, `(${a})(${c}) + (${b})(${d}) = ${a * c + b * d}.`, undefined, 0); }],
  ["Vector Functions", (r) => { const t = ri(r, 1, 5); return num(2 * t, `r(t) = ⟨t², 2t⟩. Find |r′(${t})|'s second component: r′(t) = ⟨2t, 2⟩, give the first component at t=${t}.`, `r′(t) = ⟨2t, 2⟩, first component at ${t} is ${2 * t}.`, undefined, 0); }],
  ["Partial Derivatives", (r) => { const x = ri(r, 1, 5), y = ri(r, 1, 5); return num(2 * x * y, `f(x,y) = x²y. Find ∂f/∂x at (${x}, ${y}).`, `∂f/∂x = 2xy = 2×${x}×${y} = ${2 * x * y}.`, "Treat y as a constant.", 0); }],
  ["Multiple Integrals", (r) => { const a = ri(r, 1, 4), b = ri(r, 1, 4); return num(a * b, `Evaluate ∫₀^${a} ∫₀^${b} 1 dy dx.`, `Inner integral = ${b}, outer = ${b} × ${a} = ${a * b} (the rectangle's area).`, undefined, 0); }],
  ["Vector Calculus", (r) => { const a = ri(r, 1, 6); return num(2 * a, `F(x,y) = ⟨x², y²⟩. Find div F at x=${a} (div = ∂P/∂x + ∂Q/∂y; give ∂P/∂x term value 2x at ${a}).`, `∂P/∂x = 2x = ${2 * a} at x=${a} (full divergence 2x+2y).`, undefined, 0); }],
];
SUITES["calculus"] = { title: "Calculus", category: "Suites", desc: "13 topics from Calculus I to Vector Calculus, 1–30 problems (calculus.cgi).", gen: (r) => {
  const [name, g] = pick(r, calcTopics); const p = g(r); return { ...p, prompt: `[${name}] ${p.prompt}` };
}};
// ---- Actuarial (actuarial.cgi: Exam P, FM, MFE, MLC, C) ----
SUITES["actuarial"] = { title: "Actuarial — Exam P / FM / MFE / MLC / C", category: "Suites", desc: "SOA-style 5-choice problems with randomised parameters (actuarial.cgi).", gen: (r) => {
  const kind = ri(r, 0, 4);
  if (kind === 0) { const n = ri(r, 5, 20); const v = Math.round((1 - Math.pow(1 - 1 / 6, n)) * 100) / 100; return mc(r, `[Exam P] A fair die is rolled ${n} times. What is the probability of getting at least one 6 (2 dp)?`, `${v}`, near(v, r), `P(at least one) = 1 − (5/6)^${n} ≈ ${v}.`); }
  if (kind === 1) { const P = pick(r, [1000, 2000, 5000]), i = pick(r, [0.03, 0.05, 0.06, 0.08]), t = ri(r, 2, 10), v = Math.round(P * Math.pow(1 + i, t) * 100) / 100; return mc(r, `[Exam FM] $${P} is invested at ${(i * 100)}% effective annual interest. Accumulated value after ${t} years?`, `$${v}`, near(v, r).map((x) => `$${x}`), `AV = ${P}(1+${i})^${t} = $${v}.`); }
  if (kind === 2) { const S = pick(r, [80, 100, 120]), K = 100, v = Math.max(S - K, 0); return mc(r, `[Exam MFE] A call option has strike ${K}; the stock ends at ${S}. Payoff?`, `$${v}`, ["$0", "$10", "$20", "$30"].filter((x) => x !== `$${v}`).slice(0, 4), `Call payoff = max(S − K, 0) = max(${S} − ${K}, 0) = $${v}.`); }
  if (kind === 3) { const q = pick(r, [0.01, 0.02, 0.05]), v = Math.round((1 - q) * 100) / 100; return mc(r, `[Exam MLC] A life has one-year mortality q = ${q}. Probability of surviving the year?`, `${v}`, near(v, r), `Survival p = 1 − q = ${v}.`); }
  const lambda = ri(r, 2, 8); return mc(r, `[Exam C] Losses are Poisson with mean ${lambda}. Variance of the loss count?`, `${lambda}`, near(lambda, r), `For Poisson, variance = mean = ${lambda}.`);
}};
// ---- MATHCOUNTS (mc.cgi) ----
SUITES["mathcounts"] = { title: "MATHCOUNTS Drills", category: "Suites", desc: "Sprint/Target/Team/Countdown-style problems (mc.cgi on mathcounts.saab.org).", gen: (r) => {
  const kind = ri(r, 0, 3);
  if (kind === 0) { const a = ri(r, 3, 9), b = ri(r, 3, 9); return num(a + b, `[Counting] How many outcomes when rolling two dice sum to a value — first: in how many ways can two dice show a total of ${a + b} if a=${a}, b=${b} is one way? Give a+b.`, `a + b = ${a} + ${b} = ${a + b}.`, undefined, 0); }
  if (kind === 1) { const n = ri(r, 4, 10); return num(n * (n - 1) / 2, `[Counting] How many handshakes if ${n} people each shake hands once with everyone else?`, `C(${n},2) = ${n}×${n - 1}/2 = ${n * (n - 1) / 2}.`, "Choose 2 from n.", 0); }
  if (kind === 2) { const w = ri(r, 3, 12), l = ri(r, 3, 12); return num(2 * (w + l), `[Geometry] A rectangle is ${w} by ${l}. What is its perimeter?`, `2(${w} + ${l}) = ${2 * (w + l)}.`, undefined, 0); }
  const a = ri(r, 2, 15), b = ri(r, 2, 15); return num(a * b, `[Algebra] Compute ${a} × ${b}.`, `${a} × ${b} = ${a * b}.`, undefined, 0);
}};
// ---- Youngsters ----
SUITES["fruit-addition"] = { title: "Fruit Addition for Youngsters", category: "Youngsters", desc: "Picture addition with fruit (fruitaddition.cgi).", gen: (r) => {
  const a = ri(r, 1, 9), b = ri(r, 1, 9), fruit = pick(r, ["🍎", "🍐", "🍊", "🍌"]);
  return num(a + b, `${fruit.repeat(a)}  +  ${fruit.repeat(b)}\nHow many pieces of fruit in all? (${a} + ${b})`, `Count them: ${a} + ${b} = ${a + b}.`, "Count all the fruit together.", 0);
}};
function factorString(n: number): string {
  const out: number[] = []; let m = n;
  for (let p = 2; p * p <= m; p++) while (m % p === 0) { out.push(p); m /= p; }
  if (m > 1) out.push(m);
  return out.join(" × ");
}
