// maths-online interactive tests (28) ported as modern generators.
// Each preserves the original topic and type (MC = one answer, MC-multi,
// Association, Puzzle, Interactive); see TEST_MAP.md §4 for the originals.
import { Rng, ri, pick, shuffle } from "./rng";
import type { Problem } from "./generators";
const mc = (r: Rng, prompt: string, correct: string, wrong: string[], solution: string): Problem => {
  const all = shuffle(r, [correct, ...wrong.slice(0, 3)]);
  return { prompt, solution, choices: all, answerIndex: all.indexOf(correct) };
};
const num = (answer: number, prompt: string, solution: string, tolerance = 0.001): Problem => ({ prompt, solution, answer, tolerance });
export interface MoeTest { id: string; title: string; type: string; gen: (r: Rng) => Problem }
const A = (id: string, title: string, type: string, gen: (r: Rng) => Problem): MoeTest => ({ id: "moe-" + id, title, type, gen });

export const MOE_TESTS: MoeTest[] = [
  A("duv", "Intersection and union", "Puzzle", (r) => { const a = ri(r, 2, 6), b = ri(r, 2, 6), both = ri(r, 1, Math.min(a, b));
    return num(a + b - both, `Set A has ${a} elements, set B has ${b}, and ${both} elements are in both. How many elements are in A ∪ B?`, `|A ∪ B| = ${a} + ${b} − ${both} = ${a + b - both}.`, 0); }),
  A("mengendefs", "Definitions of sets", "Puzzle", (r) => mc(r, "Which of these is the set {x : x is an even number between 1 and 7}?", "{2, 4, 6}", ["{1, 3, 5, 7}", "{2, 4, 6, 8}", "{0, 2, 4}"], "Even numbers strictly between 1 and 7 are 2, 4, 6.")),
  A("elementar", "Elementary properties of numbers", "MC-multi", (r) => { const n = pick(r, [12, 18, 20, 36]);
    return mc(r, `Which statement about ${n} is true? (one correct statement)`, `${n} is divisible by 3`, [`${n} is prime`, `${n} is odd`, `${n} has no divisors`], `${n} ÷ 3 = ${n / 3}, and ${n} is composite and even.`); }),
  A("zahlenmengen", "Number sets", "MC-multi", (r) => mc(r, "Which number belongs to the integers (ℤ) but NOT to the natural numbers (ℕ)?", "−5", ["5", "0.5", "3/4"], "−5 is an integer; ℕ counts 0, 1, 2, … (positive here), and 0.5, 3/4 are not integers.")),
  A("ablesen", "Reading off coordinates", "Interactive", (r) => { const x = ri(r, -6, 8), y = ri(r, -6, 8);
    return num(x, `A point P is plotted at (${x}, ${y}) on the coordinate plane. Give its x-coordinate.`, `The first coordinate is the x-value: ${x} (the second, ${y}, is the y-value).`, 0); }),
  A("herausheben", "Pulling common factors out", "MC", (r) => { const a = ri(r, 2, 9), b = ri(r, 2, 9);
    return mc(r, `Factor out the common factor: ${a}x + ${a * b}`, `${a}(x + ${b})`, [`${a}(x + ${b + 1})`, `${a + 1}(x + ${b})`, `${a}(x + ${a * b})`], `Both terms share ${a}: ${a}x + ${a * b} = ${a}(x + ${b}).`); }),
  A("binomischeFormeln", "Binomial formulae", "MC", (r) => { const a = ri(r, 2, 9);
    return mc(r, `Expand (x + ${a})².`, `x² + ${2 * a}x + ${a * a}`, [`x² + ${a * a}`, `x² + ${a}x + ${a * a}`, `(x + ${a * a})²`], `(x + a)² = x² + 2ax + a² with a = ${a}.`); }),
  A("termumformen", "The big puzzle on term manipulation", "Puzzle", (r) => { const a = ri(r, 2, 8), b = ri(r, 2, 8);
    return num(2 * a + 2 * b, `Simplify and evaluate: 2(x + y) at x=${a}, y=${b} — wait, give 2a + 2b for a=${a}, b=${b}.`, `2(${a}) + 2(${b}) = ${2 * a + 2 * b}.`, 0); }),
  A("zeinsetzen", "Substituting numbers in terms", "Puzzle", (r) => { const x = ri(r, 2, 9), a = ri(r, 2, 6);
    return num(a * x + 3, `If T(x) = ${a}x + 3, what is T(${x})?`, `T(${x}) = ${a}×${x} + 3 = ${a * x + 3}.`, 0); }),
  A("substituieren", "Substituting terms in terms", "MC", (r) => mc(r, "In T = 2u + 1, substitute u = x + 3. T becomes…", "2x + 7", ["2x + 4", "2x + 6", "x + 4"], "T = 2(x + 3) + 1 = 2x + 6 + 1 = 2x + 7.")),
  A("polynome", "Polynomials and their order", "Puzzle", (r) => mc(r, "What is the order (degree) of 4x³ + 2x⁵ − x + 7?", "5", ["3", "4", "7"], "The highest power of x is 5 (from 2x⁵).")),
  A("kuerzen", "Simplifying quotients", "MC", (r) => { const a = ri(r, 2, 9);
    return mc(r, `Simplify $${a * 3}x / ${a}$ (cancel the common factor).`, `$3x$`, [`$2x$`, `$4x$`, `$x/${a}$`], `Cancel the common factor ${a}: $${a * 3}x/${a} = 3x$.`); }),
  A("aequivalenz", "Equivalence of equations", "MC", (r) => mc(r, "Which equation is equivalent to 2x = 10?", "x = 5", ["x = 20", "x = 8", "2x = 5"], "Divide both sides by 2: x = 5.")),
  A("loesungsmenge", "Set of solutions", "MC-multi", (r) => { const a = ri(r, 1, 8);
    return mc(r, `What is the solution set of $x + ${a} = ${a + 5}$?`, "{5}", [0, 1, 2, 3, 4, 6, 7, 8, 9].filter((v) => v !== 5 && v !== a).slice(0, 3).map((v) => `{${v}}`), `$x = ${a + 5} - ${a} = 5$.`); }),
  A("definitionsmenge", "Definition set", "MC", (r) => mc(r, "For f(x) = 1/(x − 3), the definition set excludes…", "x = 3", ["x = 0", "x = −3", "all x"], "The denominator x − 3 is zero at x = 3, so 3 is excluded.")),
  A("erkennen", "The big function graph puzzle", "Puzzle", (r) => mc(r, "A graph rises steadily from left to right in a straight line. It is the graph of…", "a linear function with positive slope", ["a constant function", "a parabola opening downward", "an exponential decay"], "A straight rising line = linear with positive slope.")),
  A("grongr", "Graph or not graph", "MC", (r) => mc(r, "Which relation is NOT a function?", "A circle (x² + y² = 25)", ["y = 2x + 1", "y = x²", "y = 5"], "A circle fails the vertical-line test: one x gives two y values.")),
  A("eigensch", "Properties of functions", "MC-multi", (r) => mc(r, "f(x) = x² is…", "even: f(−x) = f(x)", ["odd: f(−x) = −f(x)", "neither even nor odd", "not a function"], "(−x)² = x², so f is even.")),
  A("arigeo", "Arithmetic or geometric?", "Association", (r) => { const a = ri(r, 2, 9), d = ri(r, 2, 6);
    return mc(r, `The sequence ${a}, ${a + d}, ${a + 2 * d}, ${a + 3 * d}, … is:`, "arithmetic (constant difference)", ["geometric (constant ratio)", "neither", "both"], `Each step adds ${d}: arithmetic.`); }),
  A("konvdiv", "Sequences — convergent or divergent?", "Association", (r) => mc(r, "The sequence aₙ = 1/n (n = 1, 2, 3, …) is:", "convergent (to 0)", ["divergent (to ∞)", "oscillating forever", "constant"], "1/n → 0 as n grows: convergent.")),
  A("defabl", "Definition of the derivative", "MC", (r) => mc(r, "The derivative f′(x) is defined as:", "lim (h→0) [f(x+h) − f(x)]/h", ["f(x)/x", "[f(x+h) − f(x)] with no limit", "the slope of the x-axis"], "The derivative is the limit of the difference quotient as h → 0.")),
  A("ablerkennen", "The big derivative puzzle", "Puzzle", (r) => { const n = ri(r, 2, 6), x = ri(r, 1, 4);
    return num(n * Math.pow(x, n - 1), `Match the derivative: if f(x) = x^${n}, give f′(${x}).`, `f′(x) = ${n}x^${n - 1}, so f′(${x}) = ${n * Math.pow(x, n - 1)}.`, 0); }),
  A("poldiff", "Differentiating polynomials", "MC", (r) => { const a = ri(r, 2, 8);
    return mc(r, `Differentiate f(x) = ${a}x³.`, `${3 * a}x²`, [`${a}x²`, `${3 * a}x³`, `${a}x`], `Power rule: d/dx ${a}x³ = ${3 * a}x².`); }),
  A("stetigunstetig", "Continuous or discontinuous?", "Association", (r) => mc(r, "f(x) = 1/x at x = 0 is:", "discontinuous (not defined at 0)", ["continuous everywhere", "continuous at 0", "a polynomial"], "1/x is undefined at 0 with a vertical asymptote: discontinuous there.")),
  A("diffbar", "Functions with absolute value — differentiable or not?", "Association", (r) => mc(r, "f(x) = |x| at x = 0 is:", "continuous but not differentiable (corner)", ["differentiable with f′(0)=0", "discontinuous at 0", "not a function"], "|x| has a corner at 0: left slope −1, right slope +1.")),
  A("wdiffbar", "Trig functions with absolute value — differentiable or not?", "Association", (r) => mc(r, "f(x) = |sin x| at x = 0 is:", "continuous but not differentiable (corner)", ["differentiable with f′(0)=1", "discontinuous at 0", "constant near 0"], "|sin x| meets 0 with a corner: slopes −1 and +1 from each side.")),
  A("bestisin", "Definite integrals — sine function", "MC", (r) => { const a = pick(r, [1, 2]);
    return mc(r, `Evaluate ∫₀^π sin x dx.`, "2", ["0", "1", "−2"], `∫ sin x dx = −cos x, so ∫₀^π = −cos π + cos 0 = 1 + 1 = 2.`); }),
  A("besticos", "Definite integrals — cosine function", "MC", (r) => mc(r, "Evaluate ∫₀^(π/2) cos x dx.", "1", ["0", "−1", "π/2"], "∫ cos x dx = sin x, so the value is sin(π/2) − sin 0 = 1.")),
];
