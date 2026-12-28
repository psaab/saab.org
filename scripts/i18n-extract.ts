// Lists every sentence the site can show (docs/I18N.md): the keys the phrase books in
// data/i18n/<lang>/ must hold, book by book. `npm run i18n` prints what each book lacks and writes
// those sentences to data/i18n/missing/<lang>.<book>.json to be translated; tests/i18n.test.ts uses
// the same lists and fails when a phrase book lacks a sentence.
//   node .test-build/scripts/i18n-extract.js [all-keys.json] [seeds]
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { loadRawBank, loadBank, registerBank, tidyHtml } from "../lib/legacy.js";
import { redrawPictures } from "../lib/bankpics.js";
import { registerCanned } from "../lib/canned.js";
import { setGrade3Loader } from "../lib/tests/grade3/lazy.js";
import { BOOKS, bookOf, keysOf, termSet, type Book, type TermSet } from "../lib/i18n.js";
import { DMV_SOURCE, VOCAB_META, VOCAB_FILE, VOCAB_LANG, VOCAB_CODE, lit, loadDmv } from "../lib/banks.js";
import { rightAnswer } from "../lib/grade.js";
import type { Problem } from "../lib/problem.js";
import type { TestDef } from "../lib/tests/types.js";

const fsLoad = (f: string) => async () => ({ default: JSON.parse(readFileSync(f, "utf8")) });
// Node cannot import() what the app's bundler can (JSON, paths without an extension): load from disk.
for (const dir of ["elementary", "calculus", "actuarial", "hsm"]) for (const f of readdirSync(`data/banks/${dir}`).filter((x) => x.endsWith(".json")))
  registerBank(`${dir}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${dir}/${f}`), true);
for (const [name, file] of [["mathcounts", "data/banks/mathcounts.json"], ["mathcounts157", "data/banks/mathcounts157.json"], ["moe", "data/banks/moe.json"], ["moe-why", "data/moe-why.json"]]) registerBank(name, fsLoad(file), true);
// eslint-disable-next-line @typescript-eslint/no-require-imports
setGrade3Loader(async () => require("../lib/tests/grade3/index.js"));
for (const [id, file] of Object.entries(VOCAB_FILE)) { VOCAB_META[id].load = fsLoad(`data/vocab-${file}.json`); VOCAB_META[id].why = fsLoad(`data/vocab-why-${file}.json`); }
DMV_SOURCE.load = fsLoad("data/dmv.json"); DMV_SOURCE.why = fsLoad("data/dmv-why.json");
for (const f of readdirSync("data/canned").filter((x) => x.endsWith(".json"))) registerCanned(f.replace(/\.json$/, ""), fsLoad(`data/canned/${f}`));

/** Every text of a problem that is put on the screen, with whether it is HTML. */
export function textsOf(p: Problem): [string, boolean][] {
  const h = !!p.html, out: [string, boolean][] = [];
  const add = (s: string | undefined, html = h) => { if (s) out.push([s, html]); };
  add(p.prompt); add(p.hint); p.steps?.forEach((s) => add(s)); add(p.solution);
  p.choices?.forEach((c) => add(c)); p.whyWrong?.forEach((w) => add(w));
  add(p.unit, false); add(p.placeholder, false); add(p.answerLabel); p.fields?.forEach((f) => add(f.label, false));
  p.board?.left.forEach((s) => add(s)); p.board?.right.forEach((s) => add(s)); p.board?.why?.forEach((s) => add(s));
  if (p.fields) add(rightAnswer(p), false); // "Full box = 8, Her box = 6"
  else if (!p.board && !p.plot && !p.line && !p.answerIndices) add(rightAnswer(p)); // "5 cm" (what was ticked is its choices, joined by "; ")
  p.accept?.forEach((a) => add(a, false)); // a word answer may be typed in the page's language (lib/grade.ts)
  if (p.teach) out.push(...textsOf(p.teach));
  return out;
}

export interface Found { tests: string[]; sample: string }
/** The keys of one test: every choice of every option on its own, `seeds` seeds each. */
export async function keysOfTest(t: TestDef, seeds: number, found: Map<string, Found>, terms?: TermSet): Promise<void> {
  const groups = t.options ?? [], base = groups.map((g) => g.default ?? 0);
  const setups = [base, ...groups.flatMap((g, gi) => g.choices.map((_, ci) => base.map((b, k) => (k === gi ? ci : b))))];
  const n = Math.max(...(t.counts ?? [30]));
  for (const opts of setups) for (let seed = 1; seed <= seeds; seed++) {
    let ps: Problem[];
    try { ps = await t.gen(seed * 7919 + opts.reduce((a, b) => a * 31 + b, 7), n, opts); } catch { continue; }
    for (const p of ps) for (const [s, html] of textsOf(p)) for (const key of keysOf(s, html, terms)) {
      const f = found.get(key);
      if (!f) found.set(key, { tests: [t.id], sample: s.length > 400 ? `${s.slice(0, 400)}…` : s });
      else if (!f.tests.includes(t.id)) f.tests.push(t.id);
    }
  }
}

// ---- the interface ----
// Lines written in the code as t("…"), tx("…") or <Tr>…</Tr>.
// (Every page and component but the maintainer's own tools, which stay English.)
const tsxUnder = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = `${dir}/${f}`;
  if (statSync(p).isDirectory()) return /^(?:admin|cms|api)$/.test(f) ? [] : tsxUnder(p);
  return /\.tsx$/.test(f) && !/\.dev\.tsx$/.test(f) ? [p] : [];
});
const UI_FILES = [...tsxUnder("app"), ...tsxUnder("components")];
const LITERAL = /\b(?:t|tr|tx)\(\s*"((?:[^"\\]|\\.)*)"|<Tr>\{?"?([^<"{}]+)"?\}?<\/Tr>/g;
// Lines the code builds or keeps elsewhere, which reach the screen through t() or MathText.
const EXTRA = [
  "Tests", "Worksheets", "Tools", "Review", "Progress", "About", "Worksheet",
  "That one was just for practice. Play a whole quest to win a sticker!", "You’re a star! I knew you could do it.", "So close to gold! Want another go?",
  "You finished the quest! Play again and we’ll win silver.", "Watch me do one first. It doesn’t count!", "Now you try one. It’s just a warm-up!",
  "You’ve got it! Let’s start the quest.", "Good try! Now you know the trick. Let’s start the quest.",
  "Pick an answer first.", "Type your answer first.", "Tick at least one answer first.", "Not quite — try once more.", "A hint is open below.", "Not quite — try again.",
  "Check the sign.", "Check the place value or the decimal point.", "Close — check your arithmetic.",
  "I couldn't read that as a number — type a number like 12, or a fraction like 3/4.",
  "Your answer", "Your answer (fractions in lowest terms, e.g. 3/4)", "(No worked solution for this problem.)",
  "Bronze sticker", "Silver sticker", "Gold sticker", "You already have silver!", "You already have gold!", "no sticker yet",
  "later today", "tomorrow", "in 3 days", "Not started", "Attempted", "Familiar", "Proficient", "Mastered", "All of this test",
  "2 more right in reviews for Mastered", "2 more right in reviews, on more than one day for Mastered", "1 more right in a review, on another day, for Mastered",
  "Added a similar problem — now 6 problems.", "No problems were generated.", "These problems have no other version, so they come back as they were.",
  "2 of these have no other version, so they come back as they were.",
  "All right in a run of 4 or more for Proficient.", "70% or more in a run of 4 or more for Familiar; all right for Proficient.", "Familiar.", "Proficient.", "Attempted.", "Not started.",
  "Mastered. Mixed reviews keep it there.", "Addition Table for Youngsters", "Multiplication Table for Youngsters",
  "One missed problem comes back for {review} tomorrow, then again later while you get it right.",
  "{n} missed problems come back for {review} tomorrow, then again later while you get them right.",
  "This one has the right size but the wrong sign.", "This one is off by a power of ten: check the place value or the decimal point.",
  "This one is the answer turned upside down: check which number goes on top.", "This one is one away: check the last step, or whether to count both ends.",
  "triangle", "quadrilateral", "pentagon", "hexagon", "heptagon", "octagon", "nonagon", "decagon",
];

/** Every line of the interface, the catalog and the quests, as phrase-book keys. */
export async function uiKeys(): Promise<Map<string, string>> {
  const { TESTS } = await import("../lib/registry.js");
  const K = await import("../lib/kid.js");
  const { CATALOG } = await import("../lib/catalog.js");
  const { LEVELS } = await import("../lib/levels.js");
  const out = new Map<string, string>(); // key -> an English example
  const add = (en: string | undefined) => { if (en) for (const k of keysOf(en)) if (!out.has(k)) out.set(k, en); };
  for (const f of UI_FILES) for (const m of readFileSync(f, "utf8").matchAll(LITERAL)) add(JSON.parse(`"${(m[1] ?? m[2]).replace(/"/g, '\\"').replace(/\\\\"/g, '\\"')}"`));
  EXTRA.forEach(add);
  (JSON.parse(readFileSync("data/i18n/ui-extra.json", "utf8")) as string[]).forEach(add);
  for (const l of LEVELS) { add(l.name); add(l.blurb); l.groups.forEach((g) => add(g.name)); }
  for (const e of CATALOG) { add(e.title); add(e.desc); add(e.category); }
  for (const t of Object.values(TESTS)) {
    add(t.title); add(t.intro); add(t.scoreNote); add(t.passMark?.note); add(t.credit?.before); add(t.credit?.link); add(t.credit?.after);
    for (const g of t.options ?? []) { add(g.label); g.choices.forEach(add); g.notes?.forEach(add); }
    for (const p of t.presets ?? []) { add(p.label); add(p.desc); }
  }
  for (const id of K.KID_IDS) {
    const t = TESTS[id], q = K.questOf(id)!;
    add(q.name); add(q.name.replace(/^The /, "")); add(q.story); add(q.secret); q.facts.forEach(add); add(q.buddy);
    add(`${q.buddy}’s secret`); add(`Remember ${q.buddy}’s secret:`); add(`Stuck? Ask ${q.buddy} for a hint`);
    add(`How many ${q.many}?`); add(`Collect 5 ${q.many}: one for every right answer.`);
    if (!t) add(`Fill in all 16 boxes: one ${q.one} for every right box.`); // the two tables
    add("so far! Fix the red boxes and we’ll get them all.");
    if (t?.timed) add(`Collect as many ${q.many} as you can in 60 seconds!`);
    for (let k = 0; k < 12; k++) for (const streak of [0, 3, 4, 5]) {
      add(K.waiting(k, streak, q, 5)); add(K.waiting(k, streak, q, 1));
      for (const score of [0, 0.5, 1]) add(K.reaction(score, k, streak, q));
    }
    for (const tier of [0, 1, 2, 3] as const) for (const right of [0, 1, 5]) add(K.finishLine(tier, right, q));
  }
  return out;
}

/** Every stored version of every imported template of a bank file: a run only ever draws a few of them. */
async function bankFileKeys(file: string, test: string, found: Map<string, Found>): Promise<void> {
  const name = file.slice("data/banks/".length, -".json".length);
  if (!Array.isArray(await loadRawBank(name))) return; // forabindex.json: lists of templates, no text
  for (const it of await loadBank(name)) for (const v of it.v ?? []) for (const raw of [v.q, v.s, v.a, ...(v.d ?? [])]) {
    if (!raw) continue;
    const text = tidyHtml(redrawPictures(raw));
    for (const key of keysOf(text, true)) if (!found.has(key)) found.set(key, { tests: [test], sample: text.length > 400 ? `${text.slice(0, 400)}…` : text });
  }
}
const jsonIn = (dir: string) => readdirSync(dir).filter((x) => x.endsWith(".json")).map((f) => `${dir}/${f}`);
export async function bankKeys(found: Map<string, Found>): Promise<void> { for (const f of jsonIn("data/banks/elementary")) await bankFileKeys(f, "elementary", found); }
const BANK_FILES: Partial<Record<Book, string[]>> = {
  hsm: jsonIn("data/banks/hsm"), calculus: jsonIn("data/banks/calculus"), actuarial: jsonIn("data/banks/actuarial"),
  mathcounts: ["data/banks/mathcounts.json", "data/banks/mathcounts157.json"],
};

// The words the Grade 3 tests draw from lists (lib/i18n.ts: termSet): children's names with m or f, and things.
export const TERMS = JSON.parse(readFileSync("data/i18n/terms.json", "utf8")) as { names: Record<string, string>; things: string[] };
const GRADE3_TERMS = termSet(Object.keys(TERMS.names), TERMS.things);
/** The glossary lines a Grade 3 phrase book must hold: "@n:Nora", "@t:comic book". */
export const glossaryKeys = (): string[] => [...Object.keys(TERMS.names).map((n) => `@n:${n}`), ...TERMS.things.map((t) => `@t:${t}`)];

// Vocabulary tests teach words: the words and the notes on them are the subject and stay as they
// are. The sentences around them are translated (they are in EXTRA above), and so are the meanings
// of the English lists, the English words the language lists ask by and the notes (each list's own book, below).
const SUBJECT = /^vocab-/;
const FRAMES = ["What does “⟦1⟧” mean?", "What is the French for “⟦1⟧”?", "What is the Spanish for “⟦1⟧”?", "What is the German for “⟦1⟧”?",
  "“⟦1⟧” is what “⟦2⟧” means.", "“⟦1⟧” is the French for “⟦2⟧”.", "“⟦1⟧” is the Spanish for “⟦2⟧”.", "“⟦1⟧” is the German for “⟦2⟧”."];

export type BookName = "core" | Book;
export const BOOK_NAMES: BookName[] = ["core", ...BOOKS];
/**
 * What each phrase book must hold: key -> an English example. "core" has the interface, the
 * Elementary tests and every sentence that two or more of the other books would both need.
 * `only` limits the work to some books (the unit tests check them one at a time).
 */
export async function catalog(seeds: number, only?: BookName[], log: (s: string) => void = () => {}): Promise<Record<BookName, Map<string, string>>> {
  const { TESTS } = await import("../lib/registry.js");
  const { ELEMENTARY_IDS } = await import("../lib/kid.js");
  const want = (b: BookName) => !only || only.includes(b);
  const found = Object.fromEntries(BOOK_NAMES.map((b) => [b, new Map<string, Found>()])) as Record<BookName, Map<string, Found>>;
  for (const id of ELEMENTARY_IDS) if (TESTS[id]) await keysOfTest(TESTS[id], seeds, found.core); // (the two tables are their own component: no generated text)
  await bankKeys(found.core);
  for (const t of Object.values(TESTS)) {
    const book = bookOf(t.id);
    if (!book || !want(book) || SUBJECT.test(t.id)) continue;
    const before = found[book].size;
    // (The books are sampled with fewer seeds than Elementary: their tests are many and most have few sentences.)
    // (Grade 3 builds its lines from many parts, so it gets more seeds than the rest.)
    await keysOfTest(t, book === "grade3" ? seeds : Math.max(4, Math.round(seeds / 5)), found[book], book === "grade3" ? GRADE3_TERMS : undefined);
    log(`${book}/${t.id}: ${found[book].size - before} new`);
  }
  for (const [book, files] of Object.entries(BANK_FILES) as [Book, string[]][]) if (want(book)) for (const f of files) await bankFileKeys(f, book, found[book]);
  // The driving test is a fixed list: all of it, not a sample (a question shows its first two wrong answers).
  if (want("other")) for (const q of await loadDmv()) for (const s of [q.q, q.correct, ...q.wrong.slice(0, 2), q.why ?? `Correct answer: ${q.correct}`])
    for (const key of keysOf(lit(s))) if (!found.other.has(key)) found.other.set(key, { tests: ["dmv"], sample: key });
  const out = Object.fromEntries(BOOK_NAMES.map((b) => [b, new Map<string, string>()])) as Record<BookName, Map<string, string>>;
  for (const [k, en] of await uiKeys()) out.core.set(k, en === k ? "" : en);
  for (const k of FRAMES) out.core.set(k, "");
  for (const [k, f] of found.core) if (!out.core.has(k)) out.core.set(k, f.sample === k ? "" : f.sample);
  const seen = new Map<string, number>();
  for (const b of BOOKS) for (const k of found[b].keys()) seen.set(k, (seen.get(k) ?? 0) + 1);
  for (const b of BOOKS) for (const [k, f] of found[b]) {
    if (out.core.has(k)) continue;
    // Shared by several books: "core" has it. (Not when only some books were asked for: then the
    // others were not listed, and the phrase books on disk say where the sentence is kept.)
    (seen.get(k)! > 1 && !only ? out.core : out[b]).set(k, f.sample === k ? "" : f.sample);
  }
  // The word lists: every meaning of the English lists ("@d:") and every English word the language
  // lists ask by ("@c:"). The words being taught and the notes on them stay as they are.
  for (const [id, file] of Object.entries(VOCAB_FILE)) {
    const book = bookOf(id)!, lang = VOCAB_LANG[id], code = lang ? VOCAB_CODE[lang] : "m";
    if (!want(book)) continue;
    const rows = JSON.parse(readFileSync(`data/vocab-${file}.json`, "utf8")) as string[][];
    const why = (JSON.parse(readFileSync(`data/vocab-why-${file}.json`, "utf8")) as { why: (string | null)[] }).why;
    rows.forEach(([word, meaning], i) => {
      out[book].set(lang ? `@c:${lit(word)}` : `@d:${lit(meaning)}`, lang ? `asked for in ${lang}: ${meaning}` : `a meaning of “${word}”`);
      if (why[i]) out[book].set(`@w:${code}:${lit(word)}\t${lit(meaning)}`, why[i]!);
    });
  }
  if (want("grade3")) for (const k of glossaryKeys()) out.grade3.set(k, k[1] === "n" ? `a name (${TERMS.names[k.slice(3)]})` : "a thing");
  return out;
}

if (require.main === module) (async () => {
  const seeds = +(process.argv[3] ?? 120);
  const all = await catalog(seeds, undefined, console.log);
  const chars = (ks: Iterable<string>) => [...ks].reduce((a, k) => a + k.length, 0);
  for (const b of BOOK_NAMES) console.log(`${b}: ${all[b].size} sentences, ${chars(all[b].keys())} characters`);
  if (process.argv[2]) writeFileSync(process.argv[2], `${JSON.stringify(Object.fromEntries(BOOK_NAMES.map((b) => [b, Object.fromEntries(all[b])])), null, 1)}\n`);
  // What each phrase book still lacks, as a file to translate (key -> an English example), and what it no longer needs.
  rmSync("data/i18n/missing", { recursive: true, force: true });
  for (const lang of ["fr", "es", "ar"]) for (const b of BOOK_NAMES) {
    const file = `data/i18n/${lang}/${b}.json`;
    const dict = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as Record<string, string> : {};
    const core = b === "core" ? dict : JSON.parse(readFileSync(`data/i18n/${lang}/core.json`, "utf8")) as Record<string, string>;
    const missing = [...all[b].keys()].filter((k) => !(k in dict) && !(k in core)), unused = Object.keys(dict).filter((k) => !all[b].has(k) && k !== "@lang");
    console.log(`${lang}/${b}: ${Object.keys(dict).length} lines, ${missing.length} missing, ${unused.length} no longer shown`);
    if (missing.length) { mkdirSync("data/i18n/missing", { recursive: true }); writeFileSync(`data/i18n/missing/${lang}.${b}.json`, `${JSON.stringify(Object.fromEntries(missing.map((k) => [k, all[b].get(k)])), null, 1)}\n`); }
  }
})();
