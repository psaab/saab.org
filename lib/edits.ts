// Corrections to the imported problems (data/edits/<suite>.json), made in the web editor (/cms,
// components/admin/ImportedBanks.tsx) and put on top of data/banks/* as a bank is loaded
// (lib/legacy.ts: loadBank). The imported files are never edited, so a re-import keeps every
// correction. An edit names the text it replaces: when a re-import changes that text the edit no
// longer applies, and tests/edits.test.ts says which one to look at again. Pure (no DOM, no fs).
import type { BankItem, Variant } from "./legacy";

/** Every imported bank, by the edit file ("suite") its corrections are in. */
const under = (dir: string, names: string) => names.split(" ").map((n) => `${dir}/${n}`);
export const SUITES: Record<string, { title: string; banks: string[]; book: string }> = {
  mathcounts: { title: "MATHCOUNTS", banks: ["mathcounts"], book: "mathcounts" },
  mathcounts157: { title: "MATHCOUNTS, 157 in order", banks: ["mathcounts157"], book: "mathcounts" },
  calculus: { title: "Calculus", book: "calculus", banks: under("calculus", "calc1part1 calc1part2 calc1part3 calc1part4 calc1part5 calc2part1 calc2part2 calc2part3 calc3part1 calc3part2 calc3part3 calc3part4 calc3part5") },
  hsm: { title: "High School & Middle School", banks: under("hsm", "algebra calcready geometry trig"), book: "hsm" },
  actuarial: { title: "Actuarial", banks: under("actuarial", "examp examfm exammfe examm examc"), book: "actuarial" },
  elementary: { title: "Elementary", book: "core", banks: under("elementary", "decimals division forabextra fractions geometry graphs measurement modelling money multfact multiplication placevalue time") },
};
export const suiteOf = (bank: string): string | null => { const s = bank.split("/")[0]; return SUITES[s]?.banks.includes(bank) ? s : null; };

/** A text of a stored version: the question, the right answer, the solution, wrong choice n (d0, d1, …). */
export type Field = "q" | "a" | "s" | `d${number}`;
export interface TextEdit { bank: string; id: string; v: number; f: Field; from: string; to: string }
/** A problem no test asks any more. */
export interface Hidden { bank: string; id: string; why: string }
export interface EditFile { texts: TextEdit[]; hidden: Hidden[] }
export const noEdits = (): EditFile => ({ texts: [], hidden: [] });

export const fieldsOf = (v: Variant): Field[] => ["q", "a", ...v.d.map((_, i): Field => `d${i}`), "s"];
export const getField = (v: Variant, f: Field): string | undefined => (f[0] === "d" ? v.d[+f.slice(1)] : v[f as "q" | "a" | "s"]);
const withField = (v: Variant, f: Field, to: string): Variant => (f[0] === "d" ? { ...v, d: v.d.map((x, i) => (i === +f.slice(1) ? to : x)) } : { ...v, [f]: to });
export const fieldName = (f: Field) => (f === "q" ? "Question" : f === "a" ? "Right answer" : f === "s" ? "Solution" : `Wrong choice ${+f.slice(1) + 1}`);

/** The bank with its corrections (hidden problems left in unless `drop`). `stale` gets every edit whose original text is gone. */
export function applyEdits(bank: string, items: BankItem[], file: EditFile, drop = true, stale?: (e: TextEdit | Hidden) => void): BankItem[] {
  const texts = file.texts.filter((e) => e.bank === bank), hidden = file.hidden.filter((h) => h.bank === bank);
  if (!texts.length && !hidden.length) return items;
  const by = new Map(items.map((it) => [it.id, it]));
  for (const e of texts) {
    const it = by.get(e.id), v = it?.v[e.v];
    if (!it || !v || getField(v, e.f) !== e.from) { stale?.(e); continue; }
    by.set(e.id, { ...it, v: it.v.map((x, i) => (i === e.v ? withField(x, e.f, e.to) : x)) });
  }
  const gone = new Set(hidden.map((h) => h.id));
  for (const h of hidden) if (!by.has(h.id)) stale?.(h);
  return items.filter((it) => !drop || !gone.has(it.id)).map((it) => by.get(it.id)!);
}

/** The file with one text set (`raw`: the version as imported); the imported text again removes the edit. */
export function setText(file: EditFile, bank: string, id: string, v: number, raw: Variant, f: Field, to: string): EditFile {
  const texts = file.texts.filter((e) => !(e.bank === bank && e.id === id && e.v === v && e.f === f)), from = getField(raw, f)!;
  return { ...file, texts: to === from ? texts : [...texts, { bank, id, v, f, from, to }] };
}
export function setHidden(file: EditFile, bank: string, id: string, why: string | null): EditFile {
  const hidden = file.hidden.filter((h) => !(h.bank === bank && h.id === id));
  return { ...file, hidden: why === null ? hidden : [...hidden, { bank, id, why }] };
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** The file as it is written: one order, so two people's edits make small differences. */
export function editsJson(file: EditFile): string {
  const texts = file.texts.map(({ bank, id, v, f, from, to }) => ({ bank, id, v, f, from, to }))
    .sort((x, y) => cmp(x.bank, y.bank) || cmp(x.id, y.id) || x.v - y.v || cmp(x.f, y.f));
  const hidden = file.hidden.map(({ bank, id, why }) => ({ bank, id, why })).sort((x, y) => cmp(x.bank, y.bank) || cmp(x.id, y.id));
  return `${JSON.stringify({ texts, hidden }, null, 1)}\n`;
}

/** The change from `a` to `b`, made at the same place of `other` (another version of the problem,
 *  with other numbers): null when that place can't be found there, or not only once. */
export function sameChange(a: string, b: string, other: string): string | null {
  if (a === b) return null;
  let i = 0, j = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const once = (s: string, x: string) => x !== "" && s.indexOf(x) >= 0 && s.indexOf(x) === s.lastIndexOf(x);
  // With the most text around it that both versions share.
  for (const n of [60, 40, 25, 16, 10, 6, 3, 1, 0]) for (const [l, r] of [[n, n], [n, 0], [0, n]]) {
    const s = Math.max(0, i - l), e = Math.min(j, r), was = a.slice(s, a.length - j + e);
    if (once(a, was) && once(other, was)) return other.replace(was, () => b.slice(s, b.length - j + e));
  }
  return null;
}
