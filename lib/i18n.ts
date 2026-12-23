// Other languages for the Elementary tests (docs/I18N.md): French, Spanish and Arabic.
//
// A phrase book, not a second set of generators. Every test still makes its problems in English,
// from the same seed, with the same numbers and the same answer; what is shown is then looked up
// here sentence by sentence. A sentence's key is its English text with every formula and every
// number replaced by a slot: "The minute hand is at ⟦1⟧ and the hour hand is between ⟦2⟧ and ⟦3⟧."
// A translation uses the same slots, in whatever order its grammar wants. A sentence with no
// translation is shown in English, so a missing line never breaks a problem.

// Pure (no DOM, no React): unit-tested, and used by scripts/i18n-extract.ts to list what there is
// to translate.

import { parseEnglishNumber, spellNumber } from "./numwords";
import { levelOf } from "./levels";

export const LANGS = ["en", "fr", "es", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAME: Record<Lang, string> = { en: "English", fr: "Français", es: "Español", ar: "العربية" };
export const isRtl = (lang: Lang) => lang === "ar";
export const LANG_COOKIE = "saab-lang";
export const asLang = (v: unknown): Lang => (LANGS as readonly string[]).includes(v as string) ? (v as Lang) : "en";
/** The language a request's cookie asks for (the page is then served with that lang and dir). */
export const langCookie = (cookie: string | null): Lang => asLang(/(?:^|;\s*)saab-lang=([a-z]{2})(?:;|$)/.exec(cookie ?? "")?.[1]);

/** A phrase book: English key -> translation. "@lang" names its language. */
export type Dict = Record<string, string>;
// Every page a visitor sees is shown in the chosen language. The local admin and the problem
// editor (/admin, /cms) are tools for the site's own maintainer and stay English.
const pathOf = (path: string) => path.replace(/(?:\/index)?(?:\.html)?$/, "").replace(/\/+$/, "");
export const isTranslatedPath = (path: string): boolean => !/^\/(?:admin|cms)(?:\/|$)/.test(pathOf(path));
/** The language a page is shown in: the chosen one where there is a translation, English elsewhere. */
export const pageLang = (path: string, chosen: Lang): Lang => (isTranslatedPath(path) ? chosen : "en");
// A language's own address: "/fr/test/fraction" is "/test/fraction" in French, whatever the
// cookie says, so a search engine (which sends none) can read each language. English has no
// prefix. The server strips it to find the file (lib/static-serve.ts); the page reads it too.
export const splitLang = (path: string): { lang: Exclude<Lang, "en"> | null; path: string } => {
  const m = /^\/(fr|es|ar)(?=\/|$)(.*)$/.exec(path);
  return m ? { lang: m[1] as Exclude<Lang, "en">, path: m[2] || "/" } : { lang: null, path };
};
/** The address of a page in a language ("/about" in French is "/fr/about"). */
export const langPath = (lang: Lang, href: string): string => {
  const i = href.search(/[?#]/), bare = splitLang(i < 0 ? href : href.slice(0, i)).path, rest = i < 0 ? "" : href.slice(i);
  return (lang === "en" || !isTranslatedPath(bare) ? bare : `/${lang}${bare === "/" ? "" : bare}`) + rest;
};
/** The test a path is the page of, if any. */
export const testOfPath = (path: string): string | null => { const p = pathOf(path); return p.startsWith("/test/") ? decodeURIComponent(p.slice(6)) : null; };

// The phrase books of a language (data/i18n/<lang>/<book>.json). "core" is loaded on every page:
// the interface, the catalog and the Elementary tests. The others hold the problems of one part
// of the site and are loaded when a test of that part is used.
export const BOOKS = ["grade3", "drills", "hsm", "mathcounts", "calculus", "actuarial", "other",
  "vocab-sat", "vocab-toefl", "vocab-french", "vocab-spanish", "vocab-german"] as const; // (a word list has a book of its own)
export type Book = (typeof BOOKS)[number];
const OWN_BOOK: Record<string, Book> = { hsm: "hsm", mathcounts: "mathcounts", "mathcounts-bank": "mathcounts", calculus: "calculus", actuarial: "actuarial",
  "vocab-sat": "vocab-sat", "vocab-toefl": "vocab-toefl", "vocab-french": "vocab-french", "vocab-spanish": "vocab-spanish", "vocab-german": "vocab-german" };
const LEVEL_BOOK: Record<string, Book | null> = { grade3: "grade3", elementary: null, middle: "drills", college: "drills", other: "other" };
/** The phrase book with a test's problems; null when they are in "core" (the Elementary tests). */
export const bookOf = (testId: string): Book | null => OWN_BOOK[testId] ?? LEVEL_BOOK[levelOf.get(testId) ?? ""] ?? null;
const langOf = (dict: Dict) => asLang(dict["@lang"]);
// A unit that is a number in words is written in the language by rule (lib/numwords.ts), not looked
// up. (One imported template writes its wrong choices as "… negative".)
const NEGATIVE: Record<string, (words: string) => string> = { fr: (w) => `${w} négatif`, es: (w) => `${w} negativo`, ar: (w) => `سالب ${w}` };
const wordsNumber = (key: string): { n: number; negative: boolean } | null => {
  const negative = / negative$/.test(key), n = parseEnglishNumber(negative ? key.slice(0, -9) : key);
  return n === null ? null : { n, negative };
};
const inWords = (u: Unit, dict: Dict): string | undefined => {
  const w = u.slots.length ? null : wordsNumber(u.key), lang = langOf(dict), said = w && spellNumber(w.n, lang);
  return w && said ? (w.negative ? NEGATIVE[lang]?.(said) : said) : undefined;
};

const SLOT = /⟦(\d+)⟧/g;
const NAMED = /⟦([ntw]\d+)(?:\.(\w+))?⟧/g;
const POWER_RUN = /⟦\d+⟧(?:\^⟦\d+⟧)?(?: ⟦\d+⟧(?:\^⟦\d+⟧)?)*/g;
const SLOT_RUN = /⟦\d+⟧(?:½?(?:, | = | \+ | [−–-] | × | ÷ |; )⟦\d+⟧)*½?/g;
// Where a sentence ends inside a line. (Not after "a.m.", "Mr." and the like.)
const SENTENCE_END = /(?<=(?<!\b(?:a\.m|p\.m|A\.M|P\.M|Mr|Mrs|Ms|Dr|e\.g|i\.e|vs|St))[.?!][)"”]?)\s+(?=[\p{Lu}“"(]|$)|(?<=;)\s+|(?<=[^;\s])(?=;\s)/u;
// A semicolon is left between the two: "It has 4 sides; it is closed" and the answers that were ticked, joined by "; ".
const LISTED = /(?<=;)\s+|(?<=[^;\s])(?=;\s)/u;
// A line of a test that draws its words, cut into its sentences: each is a line of the phrase book
// on its own, so a riddle made of four clues needs four lines, not one for every combination.
function sentences(run: Tok[], END = SENTENCE_END): Tok[][] {
  const out: Tok[][] = [[]];
  for (const t of run) {
    if (t.kind !== "text") { out[out.length - 1].push(t); continue; }
    let rest = t.src;
    // (A ";" right after a formula: the sentence ended with the formula.)
    if (/^;\s/.test(rest) && out[out.length - 1].length) out.push([]);
    for (;;) {
      const m = END.exec(rest);
      // (A break at the very end only counts when the sentence has ended: the next token starts a new one.)
      if (!m || (m.index + m[0].length === rest.length && !/[.?!;][)"”]?\s+$/.test(rest))) break;
      const head = rest.slice(0, m.index);
      if (head) out[out.length - 1].push({ kind: "text", src: head });
      out.push([]);
      rest = rest.slice(m.index); // the space between two sentences leads the second
      const sp = /^\s*/.exec(rest)![0];
      if (!sp) continue;
      if (sp.length === rest.length) { out[out.length - 1].push({ kind: "text", src: rest }); rest = ""; break; }
      out[out.length - 1].push({ kind: "text", src: sp }); rest = rest.slice(sp.length);
    }
    if (rest) out[out.length - 1].push({ kind: "text", src: rest });
  }
  return out.filter((x) => x.length);
}
const slot = (k: number) => `⟦${k}⟧`;
// A number as it is written in a sentence: 12, 4,914, 3:55, 2.5.
const NUMBER = /\d+(?:[.,:]\d+)*/g;
// Where one sentence-sized unit ends: a line break, or a block of imported HTML.
const BLOCK = /<\/?(?:br|div|p|hr|table|tbody|thead|tr|td|th|ul|ol|li|img|center|h[1-6]|blockquote|pre)\b[^>]*>/i;
const MATH = /(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\\$|[^$\n])+?)\$/;
const HTML_MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/;
const hasLetter = (s: string) => /\p{L}/u.test(s);
// An expression written with letters, "(x - 3)(x + 2)" or "<i>h</i><sup>2</sup> + 3 <i>h</i>", has
// nothing to translate: no word in it (two letters or more that are not a function's name, or an
// abbreviation, "e.g."), and brackets, a power, or a variable beside an operator. A lone letter
// that is a unit or a label ("h", "R 3", "A = 3 + 4") is still a line of the phrase book.
const FUNCTION = /^(?:sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|ln|log|lg|exp|lim|max|min|gcd|lcm|mod|dx|dy|dt|du|dv)$/i;
const isExpression = (s: string) => {
  const marked = s.replace(/<i>\p{L}<\/i>/gu, "\u0001"), bare = marked.replace(/<[^>]*>/g, ""), text = bare.replace(/\u0001/g, "x");
  if ((text.match(/\p{L}{2,}|\p{L}\.\p{L}/gu) ?? []).some((w) => !FUNCTION.test(w))) return false;
  return /[()^↔]|[a-z]\s*[-+−*\/=]|[-+−*\/=]\s*[a-z]/.test(text) || /<sup>/.test(s) || (marked !== s && !hasLetter(bare));
};
const TEXT_CMD = /^\\(?:text|mbox|textrm|textbf|textit|mathrm)\s*\{/;

interface Tok { kind: "text" | "math" | "break"; src: string; tex?: string; display?: boolean }

// The text as breaks, formulas and the prose between them.
function tokens(text: string, html: boolean): Tok[] {
  const out: Tok[] = [];
  const re = new RegExp(`${(html ? HTML_MATH : MATH).source}|(\\n)${html ? `|(${BLOCK.source})` : ""}`, "gi");
  let last = 0;
  const prose = (s: string) => { if (s) out.push({ kind: "text", src: s }); };
  for (const m of text.matchAll(re)) {
    prose(text.slice(last, m.index));
    last = m.index! + m[0].length;
    if (html) {
      if (m[1] !== undefined) out.push({ kind: "math", src: m[0], tex: m[1], display: true });
      else if (m[2] !== undefined) out.push({ kind: "math", src: m[0], tex: m[2], display: false });
      else out.push({ kind: "break", src: m[0] });
    } else if (m[1]) prose(m[0]); // \$: a dollar sign
    else if (m[6] !== undefined) out.push({ kind: "break", src: m[0] });
    else {
      const display = m[2] !== undefined || m[3] !== undefined;
      out.push({ kind: "math", src: m[0], tex: (m[2] ?? m[3] ?? m[4] ?? m[5])!, display });
    }
  }
  prose(text.slice(last));
  return out;
}

// A formula cut at its top-level \text{…}: [formula, words, formula, …]. Null when it has none
// with letters in it, or when cutting there would leave half of a \left…\right or an environment.
function liftText(tex: string): { math: boolean; s: string }[] | null {
  const parts: { math: boolean; s: string }[] = [];
  let depth = 0, start = 0, found = false;
  for (let i = 0; i < tex.length; i++) {
    const c = tex[i];
    if (c === "\\") {
      const m = depth === 0 ? TEXT_CMD.exec(tex.slice(i)) : null;
      if (m) {
        let j = i + m[0].length, d = 1;
        for (; j < tex.length && d > 0; j++) { if (tex[j] === "\\") j++; else if (tex[j] === "{") d++; else if (tex[j] === "}") d--; }
        if (d > 0) return null;
        const words = tex.slice(i + m[0].length, j - 1);
        if (/[\\{}$]/.test(words)) return null;
        parts.push({ math: true, s: tex.slice(start, i) }, { math: false, s: words });
        if (hasLetter(words)) found = true;
        start = j; i = j - 1;
      } else i++;
    } else if (c === "{") depth++;
    else if (c === "}") depth--;
  }
  if (!found) return null;
  parts.push({ math: true, s: tex.slice(start) });
  // "Number × 3 = 15" is one equation: its word stays in it (and is translated there). Cut loose,
  // a translation would be left holding "× 3 = 15", which no sentence can place, least of all a
  // right-to-left one.
  const OP = "(?:[=+\\-<>]|\\\\(?:times|div|cdot|le|ge|ne|neq|approx)\\b)";
  const opFirst = new RegExp(`^\\s*${OP}`), opLast = new RegExp(`${OP}\\s*$`);
  for (let k = 0; k < parts.length; k += 2) {
    if ((k > 0 && opFirst.test(parts[k].s)) || (k < parts.length - 1 && opLast.test(parts[k].s))) return null;
  }
  for (const p of parts) {
    if (!p.math) continue;
    const count = (re: RegExp) => (p.s.match(re) ?? []).length;
    if (count(/\\left\b/g) !== count(/\\right\b/g) || count(/\\begin\b/g) !== count(/\\end\b/g)) return null;
    if (/^\s*[\^_]/.test(p.s) || /\\(?:frac|sqrt|over|underline|overline)\s*$/.test(p.s) || /&|\\\\/.test(p.s)) return null;
  }
  return parts;
}
// Spacing a formula can do without once its words are outside it.
const EMPTY_MATH = /^(?:\\phantom\s*\{\s*\}|\\[,;:! ]|\\quad|\\qquad|~|\s)*$/;

const WORDS_ONLY = /^(?=.*\p{L}{2})[\s\p{L}.,;:!?'-]+$/u;

/** One sentence-sized unit: its key, what goes in each slot, and the white space around it. */
export interface Unit { key: string; slots: string[]; lead: string; tail: string; named?: Named[]; wide?: number[] }
/** A piece of a text: a unit to translate, or something shown as it is (a break, a picture, a bare formula). */
export type Piece = Unit | string;

// ---- words that a test draws from a list (Grade 3): names, things, weekdays, numbers in words ----
// "Nora buys a comic book for $3" and "Omar buys a kite for $5" are one sentence to translate:
// "⟦n1⟧ buys a ⟦t1⟧ for ⟦1⟧". The name and the thing are filled in from a short glossary in the
// phrase book ("@n:Nora", "@t:comic book"), which also says whether the word is masculine or
// feminine, so the sentence around it can agree: "{t1:Un|Une} ⟦t1⟧ coûte ⟦1⟧".
export interface TermSet { re: string; kind: Map<string, "n" | "t"> }
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lowerFirst = (x: string) => x.charAt(0).toLowerCase() + x.slice(1), upperFirst = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** The words to look for: names as they are, things also with a capital ("Ribbons"). */
export function termSet(names: string[], things: string[]): TermSet {
  const kind = new Map<string, "n" | "t">();
  for (const n of names) kind.set(n, "n");
  for (const t of things) if (!kind.has(t)) kind.set(t, "t");
  const all = [...names, ...things.flatMap((t) => (lowerFirst(t) === t ? [t, upperFirst(t)] : [t]))].sort((x, y) => y.length - x.length);
  return { re: all.map(esc).join("|"), kind };
}
const NW = "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand";
/** A word of the sentence that is filled in from the glossary (n, t) or spelled by rule (w). */
export interface Named { id: string; text: string; cap: boolean }
interface Mode { quoted?: boolean; terms?: TermSet }

// `quoted`: what stands between “ and ” is a slot too. (A word list's own words: "What does “⟦1⟧” mean?")
function unitOf(toks: Tok[], html: boolean, mode: Mode = {}): Piece {
  const src = toks.map((t) => t.src).join("");
  const slots: string[] = [], named: Named[] = [];
  let key = "";
  const put = (s: string) => { slots.push(s); key += slot(slots.length); };
  const name = (kind: string, text: string, same: string, cap = false) => {
    let n = named.find((x) => x.id[0] === kind && (kind === "w" ? x.text : lowerFirst(x.text)) === same);
    if (!n) { n = { id: `${kind}${named.filter((x) => x.id[0] === kind).length + 1}`, text, cap }; named.push(n); }
    key += `⟦${n.id}⟧`;
  };
  // Tags and entities of imported HTML are kept as they are; numbers become slots.
  // (A run of single capital letters, "T, L, E" or "B E T G", is a list the test drew: a slot too.)
  const T = mode.terms;
  const re = new RegExp([
    html ? "(?<tag><[^>]*>|&#?\\w+;)" : "",
    mode.quoted ? "(?<q>(?<=“)[^“”]+(?=”))" : "",
    T ? `(?<term>(?<![\\p{L}\\p{N}⟦])(?:${T.re})(?![\\p{L}\\p{N}]))` : "",
    T ? `(?<nw>(?<![\\p{L}-])(?:${NW})(?:(?:[ -]|(?<=thousand), )(?:${NW}))+(?![\\p{L}-])|(?<=")(?:${NW})(?="))` : "",
    "(?<num>\\d+(?:[.,:]\\d+)*)",
    "(?<caps>\\b[A-Z](?:(?:, ?| +)[A-Z]\\b)+)",
    // (In a test that draws its words, a lone capital or a pair is a label it drew too: "point K", "segment CU".)
    T ? "(?<label>\\b(?!AM\\b|PM\\b|OK\\b|NOT\\b|ALL\\b)[A-Z]{2,3}\\b|(?<![\\p{L}]\\.)\\b[B-HJ-Z]\\b(?!\\.\\p{L})|\\b[AI]\\b(?=:)|(?<=\\b(?:Class|[Pp]oints?|[Ff]igures?|Jug|[Ll]etters?|Box|Bag|Tank|[Pp]ictures?|[Aa]ngles?|[Ss]hapes?|[Ll]ines?|[Ss]egments?|[Rr]ays?) )[AI]\\b)" : "",
  ].filter(Boolean).join("|"), "gu");
  const words = (s: string) => {
    let last = 0;
    for (const m of s.matchAll(re)) {
      const g = m.groups!;
      // (Two number words side by side that are not one number, "two three", stay words.)
      if (g.nw !== undefined && parseEnglishNumber(g.nw) === null) continue;
      key += s.slice(last, m.index);
      if (g.tag !== undefined) key += m[0];
      else if (g.term !== undefined) { const low = T!.kind.has(m[0]) ? m[0] : lowerFirst(m[0]); name(T!.kind.get(low) ?? "t", low, lowerFirst(low), low !== m[0]); }
      else if (g.nw !== undefined) name("w", m[0], m[0]);
      else put(m[0]);
      last = m.index! + m[0].length;
    }
    key += s.slice(last);
  };
  const wrap = (tex: string) => (html ? `\\(${tex}\\)` : `$${tex}$`);
  for (const t of toks) {
    if (t.kind === "text") { words(t.src); continue; }
    const parts = t.display ? null : liftText(t.tex!);
    if (!parts) { put(t.src); continue; }
    for (const p of parts) {
      // (Plain words left in a formula by the import, "day.", are words too.)
      if (!p.math || WORDS_ONLY.test(p.s)) words(p.s);
      else if (!EMPTY_MATH.test(p.s)) put(wrap(p.s.trim()));
    }
  }
  const lead = /^\s*/.exec(key)![0], body = key.slice(lead.length), tail = /\s*$/.exec(body)![0];
  let k = body.slice(0, body.length - tail.length).replace(/\s+/g, " ");
  let wide: number[] | undefined;
  if (k.includes("^⟦")) {
    // A product of powers typed out, "2^2 3 5^2", is one slot however many factors it has.
    const all = slots.splice(0), again = (m: string) => m.replace(SLOT, (_, i) => { slots.push(all[+i - 1]); return slot(slots.length); });
    k = k.replace(POWER_RUN, (m) => {
      if (!m.includes("^") || !m.includes(" ")) return again(m);
      slots.push(m.replace(SLOT, (_, i) => all[+i - 1]));
      (wide ??= []).push(slots.length);
      return slot(slots.length);
    });
  }
  if (T) {
    // A list or a sum the test wrote out, "5, 7 = 12" or "2½ + 3 + 4", is one slot however long it is.
    const all = slots.splice(0), wide0 = wide;
    wide = undefined;
    k = k.replace(SLOT_RUN, (m) => {
      slots.push(m.replace(SLOT, (_, i) => all[+i - 1]));
      if ((m.length > 5 && /[,;=+−–×÷-]/.test(m.replace(SLOT, ""))) || (wide0 && m.replace(SLOT, (_, i) => (wide0.includes(+i) ? "W" : "")).includes("W"))) (wide ??= []).push(slots.length);
      return slot(slots.length);
    });
  }
  // Nothing to translate: no letters at all, or only an expression written with them.
  const bare = k.replace(SLOT, "").replace(NAMED, "");
  if (!hasLetter(bare.replace(/<[^>]*>|&#?\w+;/g, "")) || isExpression(bare.replace(/&#?\w+;/g, ""))) return src;
  // The white space at the edges of a unit that begins or ends with a formula belongs to the source.
  return named.length || wide ? { key: k, slots, lead, tail, named, wide } : { key: k, slots, lead, tail };
}

/** A text cut into the pieces that are translated on their own. */
export function pieces(text: string, html = false, terms?: TermSet): Piece[] {
  const out: Piece[] = [];
  let run: Tok[] = [];
  const flush = () => { if (run.length) { for (const part of terms ? sentences(run) : [run]) out.push(unitOf(part, html, { terms })); run = []; } };
  for (const t of tokens(text, html)) {
    if (t.kind === "break") { flush(); out.push(t.src); } else run.push(t);
  }
  flush();
  return out;
}

// Words inside a formula that could not be taken out of it (a displayed equation, a fraction):
// translated where they stand.
const INNER_TEXT = /\\(text|mbox|textrm|textbf|textit)\s*\{([^{}\\$]*)\}/g;
function innerKey(words: string): Unit | null {
  if (!hasLetter(words)) return null;
  const slots: string[] = [];
  const lead = /^\s*/.exec(words)![0], tail = /\s*$/.exec(words)![0];
  const key = words.trim().replace(/\s+/g, " ").replace(NUMBER, (n) => { slots.push(n); return slot(slots.length); });
  return { key, slots, lead, tail };
}
const fill = (tr: string, slots: string[]) => tr.replace(SLOT, (m, k) => slots[+k - 1] ?? m);
// In a right-to-left sentence a sum written with our digits still reads left to right: "42 ÷ 6 = 7",
// never "7 = 6 ÷ 42". Numbers and slots joined by operators (or a mixed number, "1 3/4") are
// wrapped in the Unicode marks that keep them together, in that order.
const TERM = "(?:⟦\\d+⟧|\\d[\\d.,:]*)";
const SUM = new RegExp(`${TERM}(?:(?: ?[+\\-−–×÷=<>/] ?| |(?<=⟧),?(?=⟦))${TERM})+`, "g"); // (– : a range, "2–9"; nothing or a comma: the pieces of one number, "⟦2⟧⟦3⟧,⟦4⟧")
const LRI = "\u2066", PDI = "\u2069";
export const keepSums = (s: string) => s.replace(SUM, (m) => `${LRI}${m}${PDI}`);
const rtlDict = (dict: Dict) => isRtl(langOf(dict));
const inner = (src: string, dict: Dict) => src.replace(INNER_TEXT, (m, cmd, words) => {
  const u = innerKey(words), tr = u && (dict[u.key] ?? inWords(u, dict));
  return u && tr ? `\\${cmd}{${u.lead}${fill(tr, u.slots)}${u.tail}}` : m;
});

/** Every key of a text: what a phrase book must hold to show it in another language. */
export function keysOf(text: string, html = false, terms?: TermSet): string[] {
  const keys: string[] = [];
  const innerKeys = (src: string) => { for (const m of src.matchAll(INNER_TEXT)) { const u = innerKey(m[2]); if (u && (u.slots.length || !wordsNumber(u.key))) keys.push(u.key); } };
  for (const p of pieces(text, html, terms)) {
    if (typeof p === "string") { innerKeys(p); continue; }
    if (p.slots.length || !wordsNumber(p.key)) keys.push(p.key);
    p.slots.forEach(innerKeys);
  }
  return keys;
}

// The glossary of a phrase book: "@n:Nora" -> "نورا|f", "@t:comic book" -> "bande dessinée|f".
const TERMS = new WeakMap<Dict, TermSet | null>();
function termsOf(dict: Dict): TermSet | null {
  let t = TERMS.get(dict);
  if (t === undefined) {
    const names: string[] = [], things: string[] = [];
    for (const k in dict) if (k.charCodeAt(0) === 64 && k[2] === ":") (k[1] === "n" ? names : k[1] === "t" ? things : []).push(k.slice(3));
    t = names.length + things.length ? termSet(names, things) : null;
    TERMS.set(dict, t);
  }
  return t;
}
// An entry: the word, m or f, then other forms of it by name: "parc|m|the=le parc|to=au parc|of=du parc".
interface Entry { text: string; fem: boolean; forms: Record<string, string> }
function entryOf(n: Named, dict: Dict): Entry | null {
  if (n.id[0] === "w") { const v = parseEnglishNumber(n.text); return { text: (v !== null && spellNumber(v, langOf(dict))) || n.text, fem: false, forms: {} }; }
  const e = dict[`@${n.id[0]}:${n.text}`];
  if (!e) return null;
  const [text, g, ...rest] = e.split("|");
  return { text, fem: g === "f", forms: Object.fromEntries(rest.map((r) => { const i = r.indexOf("="); return [r.slice(0, i), r.slice(i + 1)]; })) };
}
const MARK = "\u0002";
// The sentence with its drawn words: ⟦t1⟧ is the word, ⟦t1.the⟧ another form of it from the glossary
// (the word alone when the glossary has no such form), and {t1:un|une} the first choice for a
// masculine word and the second for a feminine one.
function fillNamed(tr: string, named: Named[], dict: Dict): string {
  const lang = langOf(dict), by = new Map(named.map((n) => [n.id, { n, e: entryOf(n, dict) }]));
  let s = tr.replace(/\{([ntw]\d+):([^{}|]*)\|([^{}|]*)\}/g, (m, id, masc, fem) => { const x = by.get(id); return x?.e ? (x.e.fem ? fem : masc) : m; });
  s = s.replace(NAMED, (m, id, form) => {
    const x = by.get(id);
    if (!x?.e) return m;
    const word = (form && x.e.forms[form]) || x.e.text;
    return MARK + (x.n.cap && lang !== "ar" ? upperFirst(word) : word);
  });
  // French: "de" + "Ava" is "d’Ava", "le" + "aquarium" is "l’aquarium".
  if (lang === "fr") s = s.replace(new RegExp(`(?<![\\p{L}])([dDlL])[ea] ${MARK}(?=[aeiouyâàéèêëîïôöûüœAEIOUYÂÀÉÈÊÎÔÛŒ])`, "gu"), "$1’").replace(new RegExp(`(?<![\\p{L}])([qQ])ue ${MARK}(?=[aeiouyâàéèêëîïôöûüœAEIOUYÂÀÉÈÊÎÔÛŒ])`, "gu"), "$1u’");
  return s.split(MARK).join("");
}

// A word list (Problem.gloss). "meaning": an English word is asked and its meanings are the
// choices, so the meanings are shown in the reader's language ("@d:former occupant of a post") and
// the word is not. A language code ("de"): the word of that language is asked for, so the English
// word it is asked by is shown in the reader's language ("@c:sensitive"), unless that is the
// language being learned (it would be the answer). Which quoted part of a sentence is which:
const GLOSSED: [RegExp, number][] = [[/^“⟦1⟧” is what “⟦2⟧” means\.$/, 1], [/^What is the \w+ for “⟦1⟧”\?$/, 1], [/^“⟦1⟧” is the \w+ for “⟦2⟧”\.$/, 2]];
function glossOf(dict: Dict, gloss: string | undefined): ((s: string) => string | undefined) | null {
  if (!gloss) return null;
  const pre = gloss === "meaning" ? "@d:" : gloss === langOf(dict) ? "" : "@c:";
  return pre ? (s) => dict[pre + s] : null;
}
// A word's solution: “word” — meaning. Then the note on it, which has a line of its own by the
// word and its meaning ("@w:m:predecessor\tformer occupant of a post"; "@w:de:sensitive\tempfindlich").
const HEAD = /^(\s*“)([^“”]+)(” — )([^]*)$/;
function glossHead(src: string, gloss: string, dict: Dict, look: ((s: string) => string | undefined) | null): string | null {
  const m = HEAD.exec(src);
  if (!m) return null;
  const meaning = gloss === "meaning", note = `@w:${meaning ? "m" : gloss}:${m[2]}\t`;
  const word = meaning ? m[2] : look?.(m[2]) ?? m[2];
  // The meaning ends at a full stop (it may hold one itself: "etc. produce …"): the shortest that has a line.
  for (let i = m[4].indexOf("."); i >= 0; i = m[4].indexOf(".", i + 1)) {
    const was = m[4].slice(0, i), d = meaning ? look?.(was) : undefined, w = dict[note + was];
    if (d !== undefined || w !== undefined) return m[1] + word + m[3] + (d ?? was) + "." + (w !== undefined ? ` ${w}` : m[4].slice(i + 1));
  }
  return word === m[2] ? null : m[1] + word + m[3] + m[4];
}

/** The text in the phrase book's language. What it has no line for stays as it was. */
export function translate(text: string, dict: Dict | null | undefined, html = false, miss?: (key: string) => void, gloss?: string): string {
  if (!dict || !text) return text;
  // (The source of an untranslated unit is rebuilt from the same tokens, so it is unchanged.)
  let out = "";
  let run: Tok[] = [];
  const rtl = rtlDict(dict), look = glossOf(dict, gloss);
  const flush = () => {
    if (!run.length) return;
    const all = run, plain = unitOf(all, html), T = termsOf(dict);
    run = [];
    if (gloss) {
      const src = all.map((t) => t.src).join(""), bare = /^(\s*)([^]*?)(\s*)$/.exec(src)!;
      // A choice of a word list is a meaning (or, in a language list, the answer: left alone).
      const d = look && gloss === "meaning" && bare[2] ? look(bare[2]) : undefined;
      if (d !== undefined) { out += bare[1] + d + bare[3]; return; }
      const head = glossHead(src, gloss, dict, look);
      if (head) { out += head; return; }
      const known = typeof plain !== "string" && dict[plain.key] !== undefined;
      if (!known && (HEAD.test(src) || (gloss !== "meaning" && !src.includes("“")))) { out += src; return; } // a note, an answer: as written
    }
    if (typeof plain === "string") { out += inner(plain, dict); return; }
    // No line for it as it is: is there one for it with its quoted words left open? Or (Grade 3)
    // for each of its sentences, with the words drawn from a list left open?
    let parts: { toks: Tok[]; u: Piece }[] = [{ toks: all, u: plain }];
    if (dict[plain.key] === undefined && inWords(plain, dict) === undefined) {
      const quoted = all.some((t) => t.src.includes("“")) ? unitOf(all, html, { quoted: true }) : null;
      if (quoted && typeof quoted !== "string" && dict[quoted.key] !== undefined) parts = [{ toks: all, u: quoted }];
      else if (T) parts = sentences(all).map((toks) => {
        const own = unitOf(toks, html), open = unitOf(toks, html, { terms: T });
        return { toks, u: typeof own !== "string" && dict[own.key] !== undefined ? own : open };
      });
      // (Elsewhere a line is one unit, but a list joined by "; " is its items.)
      else if (all.some((t) => t.kind === "text" && /\S;\s/.test(t.src))) parts = sentences(all, LISTED).map((toks) => ({ toks, u: unitOf(toks, html) }));
    }
    for (const { toks, u } of parts) {
      const src = toks.map((t) => t.src).join("");
      if (typeof u === "string") { out += inner(u, dict); continue; }
      const known = (u.named ?? []).every((n) => entryOf(n, dict));
      const found = known ? dict[u.key] ?? inWords(u, dict) : undefined, tr = found !== undefined && rtl ? keepSums(found) : found;
      if (tr === undefined) { miss?.(u.key); out += inner(src, dict); continue; }
      const at = look ? GLOSSED.find(([re]) => re.test(u.key))?.[1] : undefined;
      const slots = u.slots.map((x, i) => (at === i + 1 && look!(x) !== undefined ? look!(x)! : rtl && u.wide?.includes(i + 1) ? `${LRI}${inner(x, dict)}${PDI}` : inner(x, dict)));
      out += u.lead + fill(u.named ? fillNamed(tr, u.named, dict) : tr, slots) + u.tail;
    }
  };
  for (const t of tokens(text, html)) {
    if (t.kind === "break") { flush(); out += t.src; } else run.push(t);
  }
  flush();
  return out;
}

/** A line of the interface: "⟦1⟧ of ⟦2⟧ right" with its numbers, or with named parts {buddy}. */
export function phrase(en: string, dict: Dict | null | undefined, vars?: Record<string, string | number>, miss?: (key: string) => void): string {
  let s = dict ? translate(en, dict, false, miss) : en;
  const rtl = !!dict && rtlDict(dict);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (rtl ? keepSums(String(vars[k])) : String(vars[k])) : m));
  return s;
}

/** The slots of a key or a translation, sorted: a translation must use exactly its key's. */
export const slotsOf = (s: string) => [...s.matchAll(SLOT)].map((m) => +m[1]).sort((a, b) => a - b);

// Digits typed on an Arabic or Persian keyboard, as the graders read them.
export const westernDigits = (s: string) => s.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/٫/g, ".").replace(/٬/g, ",");
