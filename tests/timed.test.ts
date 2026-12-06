// Attacks, youngsters' drills, worksheet and tools: every test id × every
// option combination × 200 seeds must give valid, gradable, reproducible
// problems; the pure tool logic is checked against exact arithmetic.
import test from "node:test";
import assert from "node:assert";
import { TIMED_TESTS, lowestTermsCheck } from "../lib/tests/timed.js";
import { YOUNGSTER_TESTS, FRUIT_LEVEL_MAX } from "../lib/tests/youngsters.js";
import type { TestDef } from "../lib/tests/types.js";
import type { Problem } from "../lib/problem.js";
import { grade, rightAnswer } from "../lib/grade.js";
import { gcd, mulberry32, ri, parseAnswer } from "../lib/rng.js";
import { fractionSteps, parseMixed, mixedValue, textMixed, amortize, amortValidate, makeWorksheet, WS_OPS, type FracOp } from "../lib/tools.js";

const SEEDS = 200;
const combos = (t: TestDef): number[][] => (t.options ?? []).reduce<number[][]>(
  (acc, g) => acc.flatMap((o) => g.choices.map((_, i) => [...o, i])), [[]]);
const byId = (id: string) => [...TIMED_TESTS, ...YOUNGSTER_TESTS].find((t) => t.id === id)!;
const strip = (ps: Problem[]) => JSON.stringify(ps); // functions drop out; prompts/answers/images stay

// A correct typed answer for any problem in these modules.
const correctInput = (p: Problem) => p.accept?.[0] ?? String(p.answer);

function common(t: TestDef, n: number, each: (p: Problem, opts: number[], i: number) => void) {
  for (const opts of combos(t)) for (let seed = 1; seed <= SEEDS; seed++) {
    const s = seed * 7919 + 13;
    const ps = t.gen(s, n, opts) as Problem[];
    assert.equal(ps.length, n, `${t.id} ${opts}`);
    assert.equal(strip(t.gen(s, n, opts) as Problem[]), strip(ps), `${t.id} not deterministic`);
    ps.forEach((p, i) => {
      const where = `${t.id} opts=${opts} seed=${s} #${i}: ${p.prompt}`;
      assert.ok(p.prompt.length > 3 && p.solution.length > 3, where);
      assert.ok(Number.isFinite(p.answer), where);
      assert.ok(grade(p, { input: correctInput(p) }), `right answer graded wrong — ${where} (${correctInput(p)})`);
      assert.ok(!grade(p, { input: String(p.answer! + 1) }), `wrong answer graded right — ${where}`);
      assert.ok(rightAnswer(p).length > 0, where);
      each(p, opts, i);
    });
  }
}

test("option groups and timing match the originals", () => {
  assert.deepEqual(TIMED_TESTS.map((t) => t.id), ["fraction-attack", "arithmattack", "arithmattack-original"]);
  assert.equal(byId("fraction-attack").timed, undefined); // fraction_a.cgi has no countdown
  assert.equal(byId("arithmattack").timed, 120);
  assert.equal(byId("arithmattack-original").timed, 60);
  assert.equal(combos(byId("fraction-attack")).length, 5 * 8);
  assert.equal(combos(byId("arithmattack")).length, 5 * 11);
  assert.equal(combos(byId("arithmattack-original")).length, 5 * 12 * 12);
  assert.equal(combos(byId("fruit-addition")).length, 5 * 2);
});

test("fraction-attack: valid, lowest terms required, every option × 200 seeds", () => {
  const H = [5, 10, 15, 20, 30, 40, 50, 100], OPS = ["+", "-", "\\times", "\\div"];
  const seenOps = new Set<string>();
  common(byId("fraction-attack"), 4, (p, [op, h]) => {
    const m = p.prompt.match(/^\$\\frac\{(\d+)\}\{(\d+)\} (\+|-|\\times|\\div) \\frac\{(\d+)\}\{(\d+)\}/);
    assert.ok(m, p.prompt);
    const [n1, d1, n2, d2] = [+m![1], +m![2], +m![4], +m![5]];
    for (const v of [n1, d1, n2, d2]) assert.ok(v >= 1 && v <= H[h], p.prompt);
    assert.ok(n1 % d1 !== 0 && n2 % d2 !== 0, "no whole-number fractions");
    assert.ok(n1 * d2 >= n2 * d1, "larger fraction first");
    if (op < 4) assert.equal(m![3], OPS[op]); else seenOps.add(m![3]);
    const v = [n1 / d1 + n2 / d2, n1 / d1 - n2 / d2, (n1 / d1) * (n2 / d2), n1 / d1 / (n2 / d2)][OPS.indexOf(m![3])];
    assert.ok(Math.abs(v - p.answer!) < 1e-9, p.prompt);
    assert.ok(p.answer! >= 0);
    // every accepted form grades right; an unreduced form grades wrong
    for (const a of p.accept!) assert.ok(grade(p, { input: a }), a);
    const parts = p.accept!.find((a) => /^\d+\/\d+$/.test(a));
    if (parts) { const [a, b] = parts.split("/").map(Number); assert.ok(!grade(p, { input: `${2 * a}/${2 * b}` }), "unreduced accepted"); }
    else assert.ok(!grade(p, { input: `${2 * p.answer!}/2` }) || p.answer === 0, "whole answer as n/2 accepted");
  });
  assert.equal(seenOps.size, 4, "random operator uses all four operations");
});

test("lowest-terms grader", () => {
  const c = lowestTermsCheck({ n: 14, d: 8 });
  for (const ok of ["7/4", "1 3/4", " 1  3/4 ", "7 / 4"]) assert.ok(c(ok), ok);
  for (const bad of ["14/8", "1 6/8", "1.75", "2", "1 3/4x", "", "0 7/4", "7/4/1"]) assert.ok(!c(bad), bad);
  const z = lowestTermsCheck({ n: 0, d: 12 }); // equal fractions subtracted: the original's NaN bug
  assert.ok(z("0")); assert.ok(!z("0/12")); assert.ok(!z("1"));
  const w = lowestTermsCheck({ n: 6, d: 3 });
  assert.ok(w("2")); assert.ok(!w("6/3")); assert.ok(!w("4/2"));
  // a zero result really occurs and is gradable
  const t = byId("fraction-attack");
  let zero = 0;
  for (let s = 1; s <= 400 && !zero; s++) for (const p of t.gen(s, 20, [1, 0]) as Problem[]) if (p.answer === 0) { zero++; assert.ok(grade(p, { input: "0" })); }
  assert.ok(zero > 0, "no zero subtraction found");
});

// Operands of "a op b" / "(ab) ÷ b" prompts.
function arithParts(p: Problem) {
  const m = p.prompt.match(/^\$(\d+) (\+|-|\\times|\\div) (\d+) = /);
  assert.ok(m, p.prompt);
  return { a: +m![1], op: m![2], b: +m![3] };
}

test("arithmattack: 1..H operands, never negative, every option × 200 seeds", () => {
  const H = [5, 10, 15, 20, 30, 40, 50, 100, 200, 300, 1000], OPS = ["+", "-", "\\times", "\\div"];
  common(byId("arithmattack"), 6, (p, [op, h]) => {
    const { a, op: o, b } = arithParts(p);
    if (op < 4) assert.equal(o, OPS[op]);
    assert.ok(Number.isInteger(p.answer) && p.answer! >= 0, p.prompt);
    if (o === "\\div") { assert.ok(b >= 1 && b <= H[h] && p.answer! >= 1 && p.answer! <= H[h]); assert.equal(a, b * p.answer!); }
    else { assert.ok(a >= 1 && a <= H[h] && b >= 1 && b <= H[h], p.prompt); assert.equal([a + b, a - b, a * b][OPS.indexOf(o)], p.answer); }
  });
});

test("arithmattack-original: low..high within 0-12, zero answers gradable, every option × 200 seeds", () => {
  const OPS = ["+", "-", "\\times", "\\div"];
  let zeros = 0;
  common(byId("arithmattack-original"), 3, (p, [op, hi1, lo0]) => {
    const hi = Math.max(hi1 + 1, lo0), lo = Math.min(hi1 + 1, lo0);
    const { a, op: o, b } = arithParts(p);
    if (op < 4) assert.equal(o, OPS[op]);
    assert.ok(Number.isInteger(p.answer) && p.answer! >= 0, p.prompt);
    if (o === "\\div") { assert.ok(b >= Math.max(1, lo) && b <= hi && p.answer! >= lo && p.answer! <= hi, p.prompt); assert.equal(a, b * p.answer!); }
    else { assert.ok(a >= lo && a <= hi && b >= lo && b <= hi, p.prompt); assert.equal([a + b, a - b, a * b][OPS.indexOf(o)], p.answer); }
    if (p.answer === 0) { zeros++; assert.ok(grade(p, { input: "0" })); assert.ok(!grade(p, { input: "1" })); }
  });
  assert.ok(zeros > 100, "zero answers occur");
});

test("fruit-addition: level ranges, level-up, pictures, every option × 200 seeds", () => {
  common(byId("fruit-addition"), 30, (p, [lev, stay], i) => {
    const level = stay ? lev : Math.min(4, lev + Math.floor(i / 10));
    const m = p.prompt.match(/^Level (\d): (\d) \w+ \+ (\d) \w+\nHow many (\w+)\?$/);
    assert.ok(m, p.prompt);
    assert.equal(+m![1], level + 1);
    const a = +m![2], b = +m![3];
    assert.ok(a >= 1 && b >= 1 && a <= FRUIT_LEVEL_MAX[level] && b <= FRUIT_LEVEL_MAX[level], p.prompt);
    assert.equal(p.answer, a + b);
    assert.ok(p.image!.startsWith("data:image/svg+xml,") && p.image!.includes("fruitrows"));
    const svg = decodeURIComponent(p.image!.slice("data:image/svg+xml,".length));
    assert.equal((svg.match(/<use /g) ?? []).length, a + b, "one picture per piece of fruit");
    assert.ok(!svg.includes("href=\"/") && !svg.includes("http://saab"), "no external images inside the SVG");
  });
});

// ---------- tools ----------
const val = (s: string) => { const m = parseMixed(s); assert.ok(typeof m !== "string", s); const f = mixedValue(m as Exclude<typeof m, string>); return f.n / f.d; };

test("parseMixed: signs, forms, validation", () => {
  assert.equal(val("-1 1/2"), -1.5); // the old tools page made this -1/2
  assert.equal(val("1 1/2"), 1.5);
  assert.equal(val("−3/4"), -0.75);
  assert.equal(val("+7"), 7);
  assert.equal(val("0"), 0);
  assert.equal(val(" 2  3 / 4 "), 2.75);
  for (const bad of ["", "abc", "1.5", "1/0", "1 1/0", "--1", "1 -1/2", "1000", "1/1000"]) assert.equal(typeof parseMixed(bad), "string", bad);
});

test("fractionSteps: examples from fc1.cgi and edge cases", () => {
  const r = (a: string, op: FracOp, b: string) => { const x = fractionSteps(a, op, b); assert.ok(x.ok, `${a} ${op} ${b}`); return x as Extract<typeof x, { ok: true }>; };
  assert.equal(r("5 2/3", "+", "1 1/3").text, "7");
  assert.equal(r("5 2/3", "-", "1 1/3").text, "4 1/3");
  assert.equal(r("5 2/3", "×", "1 1/3").text, "7 5/9");
  assert.equal(r("5 2/3", "÷", "1 1/3").text, "4 1/4");
  assert.equal(r("1/2", "-", "3/4").text, "-1/4");
  assert.equal(r("-1 1/2", "+", "0").text, "-1 1/2");
  assert.equal(r("3/4", "÷", "-1/2").text, "-1 1/2");
  assert.equal(r("2/4", "+", "3/6").text, "1");
  assert.equal(r("1/3", "-", "1/3").text, "0");
  assert.equal(r("0", "÷", "5/7").text, "0");
  const s = r("5 2/3", "+", "1 1/6").steps.join("\n");
  assert.match(s, /improper/); assert.match(s, /LCM of \$3\$ and \$6\$/); assert.match(s, /mixed number/);
  assert.match(r("4/6", "×", "9/10").steps.join("\n"), /simplified/);
  assert.match(r("4/9", "×", "3/8").steps.join("\n"), /Cancel/);
  assert.match(r("1/2", "÷", "3/4").steps.join("\n"), /reversed/);
  for (const [a, b] of [["1", "0"], ["2/3", "0/5"], ["1", "-0"]]) { const x = fractionSteps(a, "÷", b); assert.ok(!x.ok && /zero/.test(x.error)); }
  const z = fractionSteps("1/0", "+", "1"); assert.ok(!z.ok && /denominator/.test(z.error));
});

test("fractionSteps agrees with exact arithmetic (2000 random cases)", () => {
  const r = mulberry32(42), ops: FracOp[] = ["+", "-", "×", "÷"];
  const rnd = () => { const neg = r() < 0.3, w = ri(r, 0, 20), d = ri(r, 1, 30), n = ri(r, 0, 40); return { s: `${neg ? "-" : ""}${w ? w + " " : ""}${n}/${d}`, n: (neg ? -1 : 1) * (w * d + n), d }; };
  for (let k = 0; k < 2000; k++) {
    const a = rnd(), b = rnd(), op = ops[k % 4];
    const x = fractionSteps(a.s, op, b.s);
    if (op === "÷" && b.n === 0) { assert.ok(!x.ok); continue; }
    assert.ok(x.ok, `${a.s} ${op} ${b.s}`);
    const [N, D] = op === "+" ? [a.n * b.d + b.n * a.d, a.d * b.d] : op === "-" ? [a.n * b.d - b.n * a.d, a.d * b.d] : op === "×" ? [a.n * b.n, a.d * b.d] : [a.n * b.d, a.d * b.n];
    const res = (x as Extract<typeof x, { ok: true }>).result;
    assert.equal(res.n * D, N * res.d, `${a.s} ${op} ${b.s}`);
    assert.ok(res.d > 0 && gcd(res.n, res.d) === 1);
    assert.ok(Math.abs(parseAnswer((x as Extract<typeof x, { ok: true }>).text)! - res.n / res.d) < 1e-9);
    assert.equal(textMixed(res), (x as Extract<typeof x, { ok: true }>).text);
  }
});

test("amortize: monthly schedule, yearly summary, 0% rate, caps", () => {
  const s = amortize(10000, 5, 5);
  assert.equal(s.payment, 188.71);
  assert.equal(s.rows.length, 60); assert.equal(s.years.length, 5);
  assert.equal(s.rows[0].interest, 41.67); assert.equal(s.rows[0].principal, 147.04); assert.equal(s.rows[0].balance, 9852.96);
  assert.equal(s.rows[59].balance, 0);
  const cents = (v: number) => Math.round(v * 100);
  assert.equal(s.rows.reduce((t, r) => t + cents(r.principal), 0), 1000000);
  assert.equal(cents(s.totalPaid), cents(s.totalInterest) + 1000000);
  for (const r of s.rows) assert.equal(cents(r.payment), cents(r.interest) + cents(r.principal));
  assert.equal(s.years[4].balance, 0);
  assert.equal(cents(s.years.reduce((t, y) => t + y.interest, 0)), cents(s.totalInterest));
  const z = amortize(1200, 0, 1); // the old page gave NaN at 0%
  assert.equal(z.payment, 100); assert.equal(z.totalInterest, 0); assert.ok(z.rows.every((r) => r.payment === 100 && r.interest === 0));
  const big = amortize(100_000_000, 50, 50);
  assert.equal(big.rows.length, 600); assert.equal(big.rows[599].balance, 0); assert.ok(Number.isFinite(big.totalInterest));
  const odd = amortize(1000.01, 7.5, 3); assert.equal(odd.rows[odd.rows.length - 1].balance, 0);
  for (const [a, i, y] of [[0, 5, 5], [-1, 5, 5], [1e9, 5, 5], [NaN, 5, 5], [1000, -1, 5], [1000, 51, 5], [1000, 5, 0], [1000, 5, 51], [1000, 5, 2.5]])
    { assert.ok(amortValidate(a, i, y), `${a} ${i} ${y}`); assert.throws(() => amortize(a, i, y)); }
});

test("worksheet: digits, one operation, exact division, reproducible", () => {
  for (const { op } of WS_OPS) for (let d1 = 1; d1 <= 4; d1++) for (let d2 = 1; d2 <= 4; d2++) for (const n of [5, 10, 15, 20]) for (let seed = 1; seed <= 25; seed++) {
    const ps = makeWorksheet(seed, d1, d2, op, n), where = `${op} ${d1}/${d2} seed ${seed}`;
    assert.deepEqual(makeWorksheet(seed, d1, d2, op, n), ps, where);
    assert.equal(ps.length, n);
    const inDigits = (v: number, k: number) => String(v).length === k;
    for (const p of ps) {
      assert.equal(p.op, op);
      assert.ok(Number.isInteger(p.answer) && p.answer >= 0, where);
      if (op === "÷") {
        assert.ok(p.b >= 2 && inDigits(p.b, d2) && p.a === p.b * p.answer && p.answer >= 2, where);
        if (d1 > d2) assert.ok(inDigits(p.a, d1), `${where}: ${p.a}`);
      } else if (op === "+") assert.ok(inDigits(p.a, d1) && inDigits(p.b, d2), where);
      else assert.ok(p.a >= p.b && [p.a, p.b].map((v) => String(v).length).sort().join() === [d1, d2].sort().join(), where);
      assert.equal(p.answer, op === "+" ? p.a + p.b : op === "-" ? p.a - p.b : op === "×" ? p.a * p.b : p.a / p.b);
    }
  }
  assert.notDeepEqual(makeWorksheet(1, 2, 2, "+", 10), makeWorksheet(2, 2, 2, "+", 10));
});
