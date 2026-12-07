// What the Runner says about a typed answer before grading it (docs/UX_RESEARCH.md P0-4, P0-7):
//   - echoTex: how the input is being read, typeset live under the box
//     ("1 1/2" -> 1½, "11/2" -> 11/2), so a format slip is visible before Check;
//   - unreadable: input that is not a number at all is format help, not a wrong try;
//   - diagnose: a first-wrong-try nudge that never gives the answer away.
// Pure, so it is unit-tested (tests/learning.test.ts).
import type { Problem } from "./problem";
import type { Given } from "./grade";
import { parseAnswer } from "./rng";
import { numericAnswer } from "./keys";

const clean = (s: string) => s.trim().replace(/−/g, "-").replace(/\s+/g, " ");

/** TeX for how a typed answer reads, when that is worth showing (fractions, mixed numbers, powers); else null. */
export function echoTex(input: string): string | null {
  const s = clean(input);
  if (!s) return null;
  let m = s.match(/^(-?)(\d+) (\d+)\s*\/\s*(\d+)$/);
  if (m) return `${m[1]}${m[2]}\\tfrac{${m[3]}}{${m[4]}}`;
  m = s.match(/^(-?)(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (m) return `${m[1]}\\tfrac{${m[2]}}{${m[3]}}`;
  if (/\^/.test(s) && /^[\w\s+\-*/^().,=]+$/.test(s))
    return s.replace(/\^\s*\(?(-?\w+)\)?/g, "^{$1}").replace(/\*/g, " \\cdot ").replace(/(\d)\s+(?=\d)/g, "$1 \\cdot ");
  return null;
}

/** A number-answer input that can't be read as a number (or a field that can't): format help, not a miss. */
export function unreadable(p: Problem, g: Given): string | null {
  if (!numericAnswer(p)) return null;
  const help = "try a number like 42, 3/4, 1 1/2 or 2.5";
  if (p.fields) {
    const bad = p.fields.findIndex((_, i) => parseAnswer(g.fields?.[i] ?? "") === null);
    return bad < 0 ? null : `I couldn't read the value of ${p.fields[bad].label} — ${help}.`;
  }
  return p.answer !== undefined && parseAnswer(g.input ?? "") === null ? `I couldn't read that as a number — ${help}.` : null;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

/** A nudge after a first wrong try: what kind of slip it looks like, never the answer. */
export function diagnose(p: Problem, g: Given): string {
  if (p.plot && g.point) {
    // Never the answer: which coordinate to look at again.
    const [x, y] = g.point, [tx, ty] = p.plot.target, t = (p.plot.tol ?? 0) + 1e-9;
    const okX = Math.abs(x - tx) <= t, okY = Math.abs(y - ty) <= t;
    if (!okX && !okY && Math.abs(x - ty) <= t && Math.abs(y - tx) <= t) return "Check the order: the first number goes across (x), the second up or down (y).";
    if (okX && !okY) return Math.abs(y + ty) <= t && ty !== 0 ? "x is right; check the sign of y." : "x is right; check y.";
    if (okY && !okX) return Math.abs(x + tx) <= t && tx !== 0 ? "y is right; check the sign of x." : "y is right; check x.";
    return "";
  }
  if (p.fields) {
    const ok = p.fields.map((f, i) => { const v = parseAnswer(g.fields?.[i] ?? ""); return v !== null && Math.abs(v - f.answer) <= (f.tolerance ?? 0.01) + 1e-9; });
    const right = p.fields.filter((_, i) => ok[i]).map((f) => f.label), wrong = p.fields.filter((_, i) => !ok[i]).map((f) => f.label);
    return right.length ? `${right.join(", ")} ${right.length === 1 ? "is" : "are"} right; check ${wrong.join(" and ")}.` : "";
  }
  if (p.answer === undefined || p.check || p.accept) return "";
  const v = parseAnswer(g.input ?? ""), a = p.answer;
  if (v === null) return "";
  if (a !== 0 && close(v, -a)) return "Check the sign.";
  if (a !== 0 && [10, 100, 1000, 0.1, 0.01, 0.001].some((k) => close(v, a * k))) return "Check the place value or the decimal point.";
  if (a !== 0 && Math.abs(v - a) / Math.abs(a) < 0.1) return "Close — check your arithmetic.";
  return "";
}

/** A multiple-choice option as a plain number, when it is one: "$-3$", "\frac{3}{4}", "1 1/2", "\$12". */
export function choiceNumber(c: string): number | null {
  let s = c.replace(/<[^>]*>/g, "").replace(/\\[()]/g, "").replace(/\$/g, "").replace(/\\\\?\$/g, "").replace(/\\[,;!]|\\ /g, "").trim();
  s = s.replace(/^\\?\$/, "").replace(/^(-?)\s*\\[dt]?frac\{(\d+)\}\{(\d+)\}$/, "$1$2/$3").replace(/^(\d+)\s*\\[dt]?frac\{(\d+)\}\{(\d+)\}$/, "$1 $2/$3");
  if (!/^-?[\d.,\s/]+%?$/.test(s) || !/\d/.test(s)) return null;
  return parseAnswer(s);
}

/** Why a picked wrong choice is wrong (P0-7 / P2-4): the test's own whyWrong text, else, when the
 *  choices are numbers, the kind of slip it looks like. Never restates the answer. slip: a careless
 *  slip rather than a misunderstanding (suggests the "Slip" tag in the confidence experiment). */
export function choiceWhy(p: Problem, picked: number | null | undefined): { text: string; slip: boolean } | null {
  if (picked == null || !p.choices || p.answerIndex === undefined || picked === p.answerIndex) return null;
  const own = p.whyWrong?.[picked];
  if (own) return { text: own, slip: false };
  const v = choiceNumber(p.choices[picked]), a = choiceNumber(p.choices[p.answerIndex]);
  if (v === null || a === null || a === 0) return null;
  const close = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y));
  if (close(v, -a)) return { text: "This one has the right size but the wrong sign.", slip: true };
  if ([10, 100, 1000, 0.1, 0.01, 0.001].some((k) => close(v, a * k))) return { text: "This one is off by a power of ten: check the place value or the decimal point.", slip: true };
  if (v !== 0 && close(v, 1 / a) && !close(a, 1) && !close(a, -1)) return { text: "This one is the answer turned upside down: check which number goes on top.", slip: false };
  if (Number.isInteger(a) && Number.isInteger(v) && Math.abs(v - a) === 1) return { text: "This one is one away: check the last step, or whether to count both ends.", slip: true };
  return null;
}
