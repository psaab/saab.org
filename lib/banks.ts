// Question banks imported from the legacy site (scripts/import-data.py):
// vocab word lists from saab/words/*.all, DMV questions from saab/TheTest.
// Banks are loaded on demand (dynamic import → separate chunk per bank), so
// a fraction drill never downloads 140 KB of DMV questions.
import { Rng, shuffle, sampleIdx } from "./rng";
import type { Problem } from "./problem";

export type Rows = string[][]; // [word, meaning, why?]: why says how to remember the meaning (data/vocab-why-*.json)
type Json = () => Promise<{ default: unknown }>;
export const VOCAB_META: Record<string, { title: string; load: Json; why: Json }> = {
  "vocab-sat": { title: "SAT Vocabulary (3,456 words)", load: () => import("../data/vocab-satshuffled.json"), why: () => import("../data/vocab-why-satshuffled.json") },
  "vocab-toefl": { title: "TOEFL Vocabulary (872 words)", load: () => import("../data/vocab-tofelshuffled.json"), why: () => import("../data/vocab-why-tofelshuffled.json") },
  "vocab-french": { title: "English → French Vocabulary", load: () => import("../data/vocab-french.json"), why: () => import("../data/vocab-why-french.json") },
  "vocab-spanish": { title: "English → Spanish Vocabulary", load: () => import("../data/vocab-spanish.json"), why: () => import("../data/vocab-why-spanish.json") },
  "vocab-german": { title: "English → German Vocabulary", load: () => import("../data/vocab-german.json"), why: () => import("../data/vocab-why-german.json") },
};
// The data file behind each list (data/vocab-<file>.json and data/vocab-why-<file>.json).
export const VOCAB_FILE: Record<string, string> = { "vocab-sat": "satshuffled", "vocab-toefl": "tofelshuffled", "vocab-french": "french", "vocab-spanish": "spanish", "vocab-german": "german" };
// The lists come from the original site; the explanations (one per row, same order) were written for this site.
export async function loadVocab(id: string): Promise<Rows> {
  const [rows, why] = await Promise.all([VOCAB_META[id].load(), VOCAB_META[id].why()]);
  const w = (why.default as { why: (string | null)[] }).why;
  return (rows.default as Rows).map((r, i) => (w[i] ? [r[0], r[1], w[i]!] : r));
}

// Literal "$" in imported text is currency, never math.
export const lit = (s: string) => s.replace(/\$/g, "\\$");

// Translation lists ask "French for X?"; definition lists ask "What does X mean?".
const askFor = (lang?: string) => (w: string) => lang ? `What is the ${lang} for “${lit(w)}”?` : `What does “${lit(w)}” mean?`;
export const VOCAB_LANG: Record<string, string | undefined> = { "vocab-french": "French", "vocab-spanish": "Spanish", "vocab-german": "German" };
export const VOCAB_CODE: Record<string, string> = { French: "fr", Spanish: "es", German: "de" };

// One vocabulary question per chosen row, no repeats within a test; 5
// choices (a–e, as vocab.cgi) whose distractors come from the whole list
// (`pool`), never another sense of the same word.
export function vocabTest(r: Rng, rows: Rows, n: number, lang?: string, pool: Rows = rows): Problem[] {
  const ask = askFor(lang);
  // A word may have several senses (rows); ask each word at most once per test.
  const senses = new Map<string, string[]>();
  for (const [w, d] of rows) senses.set(w, [...(senses.get(w) ?? []), d]);
  const allSenses = new Map<string, Set<string>>();
  for (const [w, d] of pool) allSenses.set(w, (allSenses.get(w) ?? new Set()).add(d));
  const defs = [...new Set(pool.map((x) => x[1]))];
  const why = new Map(rows.filter((x) => x[2]).map((x) => [`${x[0]}\t${x[1]}`, x[2]]));
  const owner = new Map<string, string>(); // a definition → the word it belongs to (for "why it's wrong")
  for (const [w, d] of pool) if (!owner.has(d)) owner.set(d, w);
  const words = [...senses.keys()];
  return sampleIdx(r, words.length, n).map((i) => {
    const word = words[i], mine = senses.get(word)!, def = mine[Math.floor(r() * mine.length)];
    const exclude = new Set([...(allSenses.get(word) ?? []), ...mine]);
    const candidates = defs.filter((d) => !exclude.has(d));
    if (candidates.length < 2) throw new Error("The list needs at least 3 different definitions.");
    const all = shuffle(r, [def, ...shuffle(r, candidates).slice(0, 4)]);
    // Each wrong choice is another word's meaning: say whose (no randomness used, so links are unchanged).
    const whyWrong = all.map((d) => d === def || !owner.has(d) ? undefined
      : lang ? `“${lit(d)}” is the ${lang} for “${lit(owner.get(d)!)}”.` : `“${lit(d)}” is what “${lit(owner.get(d)!)}” means.`);
    return { prompt: ask(word), choices: all.map(lit), answerIndex: all.indexOf(def), solution: `“${lit(word)}” — ${lit(def)}.` + (why.has(`${word}\t${def}`) ? ` ${lit(why.get(`${word}\t${def}`)!)}` : ""), whyWrong, ...(lang ? {} : { lookup: word }) };
  });
}

export interface DmvQ { q: string; correct: string; wrong: string[]; image?: string; why?: string }
// The questions come from the original site (data/dmv.json, imported); why each answer is right is
// written for this site from the current California Driver Handbook (data/dmv-why.json, one per
// question in the same order).
export const DMV_SOURCE = {
  load: (): Promise<{ default: unknown }> => import("../data/dmv.json"),
  why: (): Promise<{ default: unknown }> => import("../data/dmv-why.json"),
};
export async function loadDmv(): Promise<DmvQ[]> {
  const [qs, why] = await Promise.all([DMV_SOURCE.load(), DMV_SOURCE.why()]);
  const w = (why.default as { why: (string | null)[] }).why;
  return (qs.default as DmvQ[]).map((q, i) => (w[i] ? { ...q, why: w[i]! } : q));
}
export function dmvTest(r: Rng, bank: DmvQ[], n: number): Problem[] {
  return sampleIdx(r, bank.length, n).map((i) => {
    const item = bank[i];
    const all = shuffle(r, [item.correct, ...item.wrong.slice(0, 2)]); // original DMV is 3-choice (A–C)
    return { prompt: lit(item.q), image: item.image, choices: all.map(lit), answerIndex: all.indexOf(item.correct), solution: item.why ? lit(item.why) : `Correct answer: ${lit(item.correct)}` };
  });
}
