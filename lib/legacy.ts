// Problems from the ORIGINAL saab.org Perl templates, pre-generated offline
// by scripts/import-banks.py into data/banks/*.json. Every template ran with
// several seeds; a test picks templates without repeats and one stored
// parameter set of each. Content is sanitized HTML with \( \) math
// (Problem.html = true).
import { type Rng, shuffle, ri, sampleIdx } from "./rng";
import type { Problem } from "./problem";
import { normText } from "./grade";
import { redrawPictures } from "./bankpics";
import { applyEdits, suiteOf, type EditFile } from "./edits";

export interface Variant { q: string; a: string; d: string[]; s: string; g?: 1 } // g: the original asked for a typed answer
export interface BankItem { id: string; topic?: string; round?: string; kind?: string; v: Variant[] }

const LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
  mathcounts: () => import("../data/banks/mathcounts.json"),
  mathcounts157: () => import("../data/banks/mathcounts157.json"),
};
// First registration wins (tests register disk loaders before importing test modules).
export function registerBank(name: string, load: () => Promise<{ default: unknown }>, replace = false) { if (replace || !LOADERS[name]) LOADERS[name] = load; }
const cache: Record<string, BankItem[]> = {};
/** A bank as it was imported, without the corrections (the web editor shows both). */
export async function loadRawBank(name: string): Promise<BankItem[]> {
  if (!cache[name]) {
    // "suite/kind" banks (calculus, actuarial, hsm, elementary): one chunk per kind.
    const load = LOADERS[name] ?? (/^(calculus|actuarial|hsm|elementary)\/\w+$/.test(name) ? () => import(`../data/banks/${name}.json`) : undefined);
    if (!load) throw new Error(`unknown bank ${name}`);
    cache[name] = (await load()).default as BankItem[];
  }
  return cache[name];
}
/** The corrections of a suite (data/edits). Node (the build, tests, scripts) reads the file: it can't import JSON the way the bundler does. */
export async function loadEdits(suite: string): Promise<EditFile> {
  const fs = typeof window === "undefined" ? (globalThis.process as { getBuiltinModule?: (id: string) => typeof import("node:fs") } | undefined)?.getBuiltinModule?.("node:fs") : undefined;
  if (fs) return JSON.parse(fs.readFileSync(`data/edits/${suite}.json`, "utf8")) as EditFile;
  return (await import(`../data/edits/${suite}.json`)).default as EditFile;
}
const edited: Record<string, Promise<{ items: BankItem[]; hidden: Set<string> }>> = {};
const withEdits = (name: string) => (edited[name] ??= (async () => {
  const [raw, suite] = [await loadRawBank(name), suiteOf(name)];
  if (!suite) return { items: raw, hidden: new Set<string>() };
  const file = await loadEdits(suite);
  return { items: applyEdits(name, raw, file), hidden: new Set(file.hidden.filter((h) => h.bank === name).map((h) => h.id)) };
})().catch((e) => { delete edited[name]; throw e; })); // (offline: the next try asks again)
/** A bank as the tests serve it: with its corrections (lib/edits.ts), without its hidden problems. */
export const loadBank = async (name: string): Promise<BankItem[]> => (await withEdits(name)).items;
export const hiddenIn = async (name: string): Promise<Set<string>> => (await withEdits(name)).hidden;

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
// Text of a sanitized-HTML answer, e.g. for typed-answer comparison.
export const plainText = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).replace(/\s+/g, " ").trim();
// An answer can be typed if it has no markup (no superscripts, pictures, math).
export const typeable = (a: string) => !/[<\\]/.test(a) && plainText(a).length <= 24;
const isNum = (s: string) => /^-?\d+(\.\d+)?$/.test(s.replace(/,/g, ""));

export type Mode = "mc" | "typed";
// "\( 14 \)" -> "14": a typed answer is compared without math delimiters.
const unmath = (a: string) => a.replace(/^\s*\\\(\s*([\s\S]*?)\s*\\\)\s*$/, "$1");
// Imported HTML is shown with its line breaks kept (white-space: pre-wrap), so white space that
// HTML itself would ignore becomes visible: a space after <br> indents the next line, and an empty
// <div> or a <br> at the very end leaves a gap under the problem. This removes only that.
export const tidyHtml = (h: string) => (/<(br|div)\b/i.test(h) ? h
  .replace(/[ \t]*(<br\s*\/?>)[ \t]*/gi, "$1")
  .replace(/<div>\s*<\/div>/gi, "")
  .replace(/<div>(?:<br\s*\/?>)+(?=<img)/gi, "<div>")
  .replace(/(?:\s|<br\s*\/?>)+$/i, "") : h);
export function toProblem(r: Rng, item: BankItem, mode: Mode, prefix = ""): Problem {
  const v = item.v[ri(r, 0, item.v.length - 1)];
  // The most used elementary pictures are drawn again as SVG (lib/bankpics.ts) in place of their GIFs.
  const base = { prompt: prefix + tidyHtml(redrawPictures(v.q)), solution: tidyHtml(redrawPictures(v.s)) || "(No worked solution for this problem.)", html: true };
  const canChoose = v.d.length >= 2;
  if ((mode === "typed" && typeable(unmath(v.a))) || !canChoose) {
    const want = plainText(unmath(v.a));
    // Like the original: whitespace ignored; numbers compared by value;
    // fractions must be typed exactly as asked (lowest terms).
    const check = (input: string) => normText(input) === normText(want)
      || (isNum(want) && isNum(input.trim()) && Math.abs(+input.trim().replace(/,/g, "") - +want.replace(/,/g, "")) < 1e-9);
    return { ...base, check, accept: [want], answerLabel: v.a, placeholder: /\//.test(want) ? "Your answer (fractions in lowest terms, e.g. 3/4)" : "Your answer" };
  }
  const all = shuffle(r, [v.a, ...v.d]);
  return { ...base, choices: all.map(redrawPictures), answerIndex: all.indexOf(v.a) };
}

// n problems from distinct templates (repeating only if n > templates).
export function fromBank(r: Rng, items: BankItem[], n: number, mode: Mode): Problem[] {
  if (!items.length) throw new Error("No problems of this kind.");
  return sampleIdx(r, items.length, n).map((i) => toProblem(r, items[i], mode));
}
