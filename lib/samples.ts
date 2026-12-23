// The sample problems a test's page is served with (docs/I18N.md, "Served in the language"):
// made when the site is built, so they are in the page's HTML for a reader that runs no scripts.
// Server only (app/test/[id]/page.tsx); the Runner shows them on the setup screen.
//
// In a language's own export (BUILD_LANG) the page also gets the phrase-book lines these problems
// need: the test's own book is not loaded when the page first renders in the browser, and that
// render must be the one that was served.
import { readFileSync } from "node:fs";
import { TESTS } from "./registry";
import { asLang, bookOf, translate, type Dict, type Lang } from "./i18n";
import type { Problem } from "./problem";

/** What the setup screen shows of a problem. */
export type Sample = Pick<Problem, "prompt" | "html" | "gloss" | "image" | "graph" | "choices">;
export interface Samples { problems: Sample[]; lang?: Lang; lines?: Dict }
export const SAMPLE_COUNT = 3, SAMPLE_SEED = 20261223;

const books = new Map<string, Dict>();
const book = (lang: Lang, name: string): Dict => {
  const key = `${lang}/${name}`;
  if (!books.has(key)) books.set(key, JSON.parse(readFileSync(`data/i18n/${key}.json`, "utf8")) as Dict);
  return books.get(key)!;
};

/** The lines of `dict` that showing `problems` looks up (lib/i18n.ts: translate). */
export function linesFor(problems: Sample[], dict: Dict): Dict {
  const lines: Dict = {};
  const seen = new Proxy(dict, {
    get(d, k) { if (typeof k === "string" && d[k] !== undefined) lines[k] = d[k]; return typeof k === "string" ? d[k] : undefined; },
    // (The words a Grade 3 problem draws from lists are found by going through the whole book.)
    ownKeys(d) { for (const k in d) if (k.charCodeAt(0) === 64 && k[2] === ":") lines[k] = d[k]; return Reflect.ownKeys(d); },
  });
  for (const p of problems) for (const text of [p.prompt.trim(), ...(p.choices ?? [])]) translate(text, seen, p.html, undefined, p.gloss);
  return lines;
}

export async function samplesOf(id: string): Promise<Samples | null> {
  const t = TESTS[id];
  if (!t || t.timed) return null; // (a timed drill has no sample on its setup screen)
  let made: Problem[];
  try { made = await t.gen(SAMPLE_SEED, SAMPLE_COUNT, (t.options ?? []).map((g) => g.default ?? 0)); } catch { return null; }
  const problems = made.slice(0, SAMPLE_COUNT).map(({ prompt, html, gloss, image, graph, choices }): Sample =>
    JSON.parse(JSON.stringify({ prompt, html, gloss, image, graph, choices })) as Sample);
  if (!problems.length) return null;
  const lang = process.env.STATIC_EXPORT === "1" ? asLang(process.env.BUILD_LANG) : "en";
  if (lang === "en") return { problems };
  const own = bookOf(id);
  return { problems, lang, lines: linesFor(problems, Object.assign({}, own ? book(lang, own) : null, book(lang, "core"), { "@lang": lang })) };
}
