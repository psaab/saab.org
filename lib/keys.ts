// On-screen symbol keys for typed answers on touch screens. Phone keypads
// lack them: iOS's number pads have no minus, "/", space or ":" (WebKit bug
// 193825), and inputmode="text" hides symbols on a second page. The keys
// depend only on the KIND of answer (numeric, or what the placeholder shows),
// never on the answer's value, so the keyboard gives nothing away.
import type { Problem } from "./problem";

/** Numeric answers: negatives, fractions, mixed numbers ("1 1/2"), decimals. */
export const NUMERIC_KEYS = ["-", "/", " ", "."];
const TEXT_SYMBOLS = ["-", "+", "/", "^", "(", ")", ":"];

/** True when the answer is a number typed into a decimal keypad. */
export const numericAnswer = (p: Problem) => !p.choices && !p.board && !p.check && !p.accept;

/** young: a Grade 3 / elementary test, whose numeric answers are whole numbers unless the placeholder shows otherwise. */
export function answerKeys(p: Problem, young = false): string[] {
  if (p.keys) return p.keys;
  if (p.choices || p.board) return [];
  const ph = p.placeholder ?? "";
  if (numericAnswer(p) && young) return [["/", "/"], [".", "."], ["$", "."], [":", ":"]].filter(([c]) => ph.includes(c)).map(([, k]) => k).filter((k, i, a) => a.indexOf(k) === i);
  if (numericAnswer(p)) return ph.includes(":") ? [...NUMERIC_KEYS, ":"] : NUMERIC_KEYS;
  // Text answers: the symbols the placeholder's example uses, and a space
  // between numbers ("2 1/3", "2^2 3 5").
  const keys = TEXT_SYMBOLS.filter((c) => ph.includes(c));
  if (/\d \d/.test(ph)) keys.push(" ");
  // Fractions can be negative: a minus goes with every fraction bar.
  if (keys.includes("/") && !keys.includes("-")) keys.unshift("-");
  return keys;
}

/** How a key is shown and announced. */
export const KEY_LABEL: Record<string, [string, string]> = {
  "-": ["−", "minus"], "+": ["+", "plus"], "/": ["/", "fraction bar"], " ": ["space", "space"], ".": [".", "decimal point"],
  "^": ["^", "power"], "(": ["(", "open parenthesis"], ")": [")", "close parenthesis"], ":": [":", "colon"],
};
