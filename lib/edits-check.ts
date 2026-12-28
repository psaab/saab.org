// What an edited imported problem must pass, in the web editor before it is committed and in
// npm test (tests/edits.test.ts): safe, well-formed HTML, no two choices alike, the right answer
// graded right in both answer modes, and a line in French, Spanish and Arabic for every sentence.
import { getField, fieldName, fieldsOf, type EditFile, type Field } from "./edits";
import { toProblem, tidyHtml, type Variant } from "./legacy";
import { redrawPictures } from "./bankpics";
import { grade } from "./grade";
import { rightInput } from "./rightinput";
import { mulberry32 } from "./rng";
import { keysOf, slotsOf, type Dict } from "./i18n";

const TAG = /<[^<>]*>/g, VOID = /^(?:br|hr|img)$/;
const OPEN = /^<(?:(?:br|hr|div|p|b|i|u|em|strong|small|ul|ol|li|tr|td|th|tbody|thead|table|pre|sup|sub|span)|span class="(?:hl|frac)"|table class="bordered"|img src="\/banks\/[\w./-]+"(?: alt="[^"<>]*")?)>$/;
const CLOSE = /^<\/(div|p|b|i|u|em|strong|small|ul|ol|li|tr|td|th|tbody|thead|table|pre|sup|sub|span)>$/;
/** What is wrong with a text's HTML. The same tags the importer lets through, and no others. */
export function htmlErrors(text: string): string[] {
  const out: string[] = [], open: string[] = [];
  // (Read as the page reads them: lib/mathrender.ts.)
  if (/\\[()[\]]/.test(text.replace(/\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)/g, ""))) out.push("a formula is not closed: every \\( needs its \\), every \\[ its \\]");
  for (const [m] of text.matchAll(TAG)) {
    const c = CLOSE.exec(m);
    if (c) { if (open.pop() !== c[1]) { out.push(`${m} does not close what is open before it`); break; } continue; }
    if (!OPEN.test(m)) { out.push(`${m} is not allowed here (for "less than" write &lt;)`); continue; }
    if (m.includes("..")) out.push(`${m}: the picture's address can't have ".."`);
    const name = /^<(\w+)/.exec(m)![1];
    if (!VOID.test(name)) open.push(name);
  }
  if (open.length && !out.length) out.push(`<${open[open.length - 1]}> is never closed`);
  if (/[<>]/.test(text.replace(TAG, ""))) out.push('a lone < or >: write &lt; or &gt; (in formulas too)');
  if (/&(?!(?:#\d+|#x[\da-f]+|\w+);)/i.test(text)) out.push("a lone &: write &amp;");
  return out;
}

const bare = (s: string) => s.replace(/\s+/g, " ").trim();
/** What is wrong with a version, looking closely at the fields that were changed. */
export function variantErrors(v: Variant, changed: Field[]): string[] {
  const out: string[] = [];
  for (const f of changed) for (const e of htmlErrors(getField(v, f) ?? "")) out.push(`${fieldName(f)}: ${e}`);
  for (const f of fieldsOf(v)) if (f !== "s" && !bare(getField(v, f)!)) out.push(`${fieldName(f)} is empty`);
  const all = [v.a, ...v.d].map(bare);
  all.forEach((c, i) => { if (all.indexOf(c) !== i) out.push(`two choices are the same: ${c}`); });
  if (!out.length) for (const mode of ["mc", "typed"] as const) {
    const p = toProblem(mulberry32(1), { id: "x", v: [v] }, mode);
    let ok = false;
    try { ok = grade(p, rightInput(p)); } catch { /* not gradable */ }
    if (!ok) out.push(`the right answer is not graded right when ${mode === "mc" ? "chosen" : "typed"}`);
  }
  return out;
}

// ---- translations ----
export const EDIT_LANGS = ["fr", "es", "ar"] as const;
export type EditLang = (typeof EDIT_LANGS)[number];
export const LANG_NAME: Record<EditLang, string> = { fr: "French", es: "Spanish", ar: "Arabic" };
// "Problems 11–20 in order" puts "Problem 3 of 220." before the question, in the same sentence:
// that line is made from the question's own.
const NUMBERED = "<b>Problem ⟦1⟧ of ⟦2⟧.</b> ";
const NUMBERED_IN: Record<EditLang, string> = { fr: "<b>Problème ⟦1⟧ sur ⟦2⟧.</b> ", es: "<b>Problema ⟦1⟧ de ⟦2⟧.</b> ", ar: "<b>المسألة ⟦1⟧ من ⟦2⟧.</b> " };
const shift = (s: string, by: number) => s.replace(/⟦(\d+)⟧/g, (_, k) => `⟦${+k + by}⟧`);
const shown = (text: string) => tidyHtml(redrawPictures(text));
/** The phrase-book keys of a text, without the numbered twin of a question. */
export const keysOfText = (text: string): string[] => [...new Set(keysOf(shown(text), true))];
const numberedKeys = (q: string) => keysOf(`<b>Problem 1 of 9.</b> ${shown(q)}`, true).filter((k) => k.startsWith(NUMBERED));

export interface Needed { key: string; sample: string; was?: string; langs: EditLang[] }
export type Books = Record<EditLang, Dict>; // each language's own book for the suite, with "core"
/** The sentences of the changed texts that some language has no line for. `was`: the sentence it took the place of. */
export function neededLines(changes: { f: Field; from: string; to: string }[], books: Books): Needed[] {
  const out = new Map<string, Needed>();
  for (const c of changes) {
    const now = keysOfText(c.to), before = keysOfText(c.from);
    now.forEach((key, i) => {
      const langs = EDIT_LANGS.filter((l) => !(key in books[l]));
      if (langs.length && !out.has(key)) out.set(key, { key, sample: c.to, langs, ...(now.length === before.length && before[i] !== key ? { was: before[i] } : {}) });
    });
  }
  return [...out.values()];
}
const tagsOf = (s: string) => (s.match(TAG) ?? []).sort().join("");
/** What is wrong with the translation of a key. */
export function lineError(key: string, tr: string): string | null {
  if (!tr.trim()) return "not translated yet";
  if (slotsOf(tr).join() !== slotsOf(key).join()) return `it must have the same numbered places as the English: ${slotsOf(key).map((k) => `⟦${k}⟧`).join(" ") || "none"}`;
  if (tagsOf(tr) !== tagsOf(key)) return "it must have the same tags (<…>) as the English";
  return null;
}
/** The lines to add to a language's book: the translations given, and the numbered questions made from them. */
export function linesToAdd(changes: { f: Field; to: string }[], given: Record<string, string>, dict: Dict, lang: EditLang): Record<string, string> {
  const add: Record<string, string> = {};
  for (const [k, tr] of Object.entries(given)) if (!(k in dict)) add[k] = tr.trim();
  for (const c of changes) if (c.f === "q") for (const k of numberedKeys(c.to)) {
    const own = shift(k.slice(NUMBERED.length), -2), tr = add[own] ?? dict[own];
    if (!(k in dict) && tr !== undefined) add[k] = NUMBERED_IN[lang] + shift(tr, 2);
  }
  return add;
}
/** A phrase book's file with lines added: one line per sentence, sorted. */
export function bookWith(json: string, add: Record<string, string>): string {
  const all = { ...JSON.parse(json), ...add } as Record<string, string>;
  return `{\n${Object.keys(all).sort().map((k) => `${JSON.stringify(k)}: ${JSON.stringify(all[k])}`).join(",\n")}\n}\n`;
}

/** What is wrong with an edit file as a whole (not its texts). */
export function fileErrors(file: EditFile, known: (bank: string) => boolean): string[] {
  const out: string[] = [], seen = new Set<string>();
  for (const e of [...file.texts, ...file.hidden]) if (!known(e.bank)) out.push(`${e.bank} is not a bank of this file`);
  for (const e of file.texts) {
    const k = `${e.bank}/${e.id} v${e.v} ${e.f}`;
    if (seen.has(k)) out.push(`${k} is edited twice`);
    seen.add(k);
    if (e.from === e.to) out.push(`${k} changes nothing`);
  }
  for (const h of file.hidden) {
    if (!h.why.trim()) out.push(`${h.bank}/${h.id} is hidden without a reason`);
    if (h.bank === "mathcounts157") out.push(`${h.bank}/${h.id}: these 157 problems are numbered, so none can be hidden (correct it instead)`);
  }
  return out;
}
