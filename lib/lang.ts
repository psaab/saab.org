"use client";
// The page's language (docs/I18N.md): which phrase book is loaded, and the hooks that read it.
// The choice is the cookie `saab-lang`, like the theme: the host serves the page with that lang
// and dir, and the phrase books are fetched once per page: "core" always, a part's own book when one of
// its tests is used. English needs none.
import { Fragment, createElement, useSyncExternalStore, type ReactNode } from "react";
import { LANG_COOKIE, bookOf, isRtl, isTranslatedPath, langCookie, langPath, pageLang, phrase, splitLang, testOfPath, translate, type Book, type Dict, type Lang } from "./i18n";
import { beforeGen } from "./registry";
import { said } from "./grade";

type Load = () => Promise<{ default: unknown }>;
// (Written out one by one so the bundler makes a file of each and fetches only what a page asks for.)
const CORE: Record<Exclude<Lang, "en">, Load> = {
  fr: () => import("../data/i18n/fr/core.json"),
  es: () => import("../data/i18n/es/core.json"),
  ar: () => import("../data/i18n/ar/core.json"),
};
const BOOK: Record<Exclude<Lang, "en">, Record<Book, Load>> = {
  fr: {
    grade3: () => import("../data/i18n/fr/grade3.json"), drills: () => import("../data/i18n/fr/drills.json"), hsm: () => import("../data/i18n/fr/hsm.json"),
    mathcounts: () => import("../data/i18n/fr/mathcounts.json"), calculus: () => import("../data/i18n/fr/calculus.json"),
    actuarial: () => import("../data/i18n/fr/actuarial.json"), other: () => import("../data/i18n/fr/other.json"),
    "vocab-sat": () => import("../data/i18n/fr/vocab-sat.json"), "vocab-toefl": () => import("../data/i18n/fr/vocab-toefl.json"), "vocab-french": () => import("../data/i18n/fr/vocab-french.json"), "vocab-spanish": () => import("../data/i18n/fr/vocab-spanish.json"), "vocab-german": () => import("../data/i18n/fr/vocab-german.json"),
  },
  es: {
    grade3: () => import("../data/i18n/es/grade3.json"), drills: () => import("../data/i18n/es/drills.json"), hsm: () => import("../data/i18n/es/hsm.json"),
    mathcounts: () => import("../data/i18n/es/mathcounts.json"), calculus: () => import("../data/i18n/es/calculus.json"),
    actuarial: () => import("../data/i18n/es/actuarial.json"), other: () => import("../data/i18n/es/other.json"),
    "vocab-sat": () => import("../data/i18n/es/vocab-sat.json"), "vocab-toefl": () => import("../data/i18n/es/vocab-toefl.json"), "vocab-french": () => import("../data/i18n/es/vocab-french.json"), "vocab-spanish": () => import("../data/i18n/es/vocab-spanish.json"), "vocab-german": () => import("../data/i18n/es/vocab-german.json"),
  },
  ar: {
    grade3: () => import("../data/i18n/ar/grade3.json"), drills: () => import("../data/i18n/ar/drills.json"), hsm: () => import("../data/i18n/ar/hsm.json"),
    mathcounts: () => import("../data/i18n/ar/mathcounts.json"), calculus: () => import("../data/i18n/ar/calculus.json"),
    actuarial: () => import("../data/i18n/ar/actuarial.json"), other: () => import("../data/i18n/ar/other.json"),
    "vocab-sat": () => import("../data/i18n/ar/vocab-sat.json"), "vocab-toefl": () => import("../data/i18n/ar/vocab-toefl.json"), "vocab-french": () => import("../data/i18n/ar/vocab-french.json"), "vocab-spanish": () => import("../data/i18n/ar/vocab-spanish.json"), "vocab-german": () => import("../data/i18n/ar/vocab-german.json"),
  },
};

interface State { lang: Lang; dict: Dict | null }
const ENGLISH: State = { lang: "en", dict: null };
let state = ENGLISH;
let shown = false; // (show() has run: the page's language is set up)
const subs = new Set<() => void>();
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

// Sentences shown that the phrase book has no line for (read by scripts/i18n-check.mjs).
const missed = new Set<string>();
const miss = (key: string) => { missed.add(key); };
declare global {
  interface Window { __i18nMiss?: Set<string> }
  // A page served already in another language: the language and its core phrase book, there
  // before the page's own script runs (a script at the top of the page; scripts/i18n-head.ts),
  // and while the site is built (app/layout.tsx). The first render is then in that language,
  // the same on the server and in the browser.
  var __i18nBoot: { lang: Exclude<Lang, "en">; dict: Dict } | undefined;
}
let booted: State | null = null;
const bootState = (): State => {
  const b = globalThis.__i18nBoot;
  return !b ? ENGLISH : (booted ??= { lang: b.lang, dict: Object.assign({}, b.dict, { "@lang": b.lang }) });
};

// The browser tab. A page's title is fixed when the site is built, in English: it is put in the
// page's language here, and again whenever a new route sets it ("Fraction Drills — saab.org").
const SITE = " — saab.org";
let titleEn = "", titleShown = "", titleWatch: MutationObserver | null = null;
function showTitle() {
  // A page served in another language arrives with its title translated and the English one kept
  // on <html> (lib/security.ts: preparePage).
  const served = titleShown === "" ? document.documentElement.getAttribute("data-title-en") : null;
  if (served) { titleEn = served; titleShown = document.title; }
  if (document.title !== titleShown) titleEn = document.title; // (the page set it: a new route)
  const d = state.dict, own = titleEn.endsWith(SITE) ? titleEn.slice(0, -SITE.length) : null;
  titleShown = !d ? titleEn : own !== null ? phrase(own, d, undefined, miss) + SITE : phrase(titleEn, d, undefined, miss);
  if (document.title !== titleShown) document.title = titleShown;
}

// The page's description (what a search result or a shared link shows), the same way. React
// finds the tag the server wrote by its content, so a tag changed before React has taken it is
// left behind and a second one added: only a tag React already holds (it marks those) is changed,
// and the first load looks again a few times until it is.
const descEn = new WeakMap<Element, { en: string; shown: string }>();
const held = (m: Element) => Object.keys(m).some((k) => k.startsWith("__reactMarker$"));
function showDesc(): boolean {
  let done = false;
  const tags = [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="description"]')];
  for (const m of tags) {
    // (A tag served already translated is one React could not match: once React has put in its
    // own, the served one goes.)
    if (!held(m)) { if (tags.some(held)) m.remove(); continue; }
    let was = descEn.get(m);
    if (!was || m.content !== was.shown) descEn.set(m, was = { en: m.content, shown: m.content }); // (the page set it)
    was.shown = state.dict ? translate(was.en, state.dict, false, miss) : was.en;
    if (m.content !== was.shown) m.content = was.shown;
    done = true;
  }
  return done;
}
let descTries = 0;
function retryDesc() { if (!showDesc() && descTries++ < 8) setTimeout(retryDesc, 400); }
function showHead() { showTitle(); retryDesc(); }

// The address follows the language: "/fr/about" while French is shown, "/about" in English
// (lib/i18n.ts: langPath). The same page either way, so the router is only told the new address.
const here = () => splitLang(location.pathname).path;
function showAddress() {
  const want = langPath(state.lang, location.pathname);
  if (want !== location.pathname) history.replaceState(history.state, "", want + location.search + location.hash);
}

function show(next: State) {
  state = next; shown = true;
  said.in = next.dict ? (answer) => translate(answer, next.dict) : null;
  const html = document.documentElement;
  html.lang = next.lang; html.dir = isRtl(next.lang) ? "rtl" : "ltr";
  html.classList.add("i18nReady");
  window.__i18nMiss = missed;
  showHead();
  showAddress();
  if (!titleWatch && typeof MutationObserver !== "undefined") {
    titleWatch = new MutationObserver(showHead);
    titleWatch.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["content"] });
  }
  subs.forEach((f) => f());
}
let asked: Lang = "en";
if (typeof window !== "undefined") { state = bootState(); asked = state.lang; }
// The books of the language in use: fetched once each, merged into the page's one phrase book.
const books = new Map<Book, Promise<Dict>>();
// The books this page has shown problems from, in whatever language: a change of language loads them all.
const wanted = new Set<Book>();
const fetchBook = (lang: Exclude<Lang, "en">, book: Book) => {
  let p = books.get(book);
  if (!p) { p = BOOK[lang][book]().then((m) => m.default as Dict, () => ({})); books.set(book, p); } // offline: that part stays English
  return p;
};
async function load(lang: Lang) {
  if (lang !== asked) books.clear();
  asked = lang;
  if (lang === "en") { show(ENGLISH); return; }
  try {
    const [core, ...extra] = await Promise.all([CORE[lang](), ...[...wanted].map((b) => fetchBook(lang, b))]);
    if (asked === lang) show({ lang, dict: Object.assign({}, ...extra, core.default as Dict, { "@lang": lang }) });
  } catch { if (asked === lang) show(ENGLISH); } // offline: English rather than nothing
}
/** The problems of this test are about to be shown: have its phrase book loaded first. */
export async function needBook(testId: string): Promise<void> {
  const book = bookOf(testId);
  if (!book || !isTranslatedPath(here())) return;
  const first = !wanted.has(book), lang = asked;
  wanted.add(book);
  if (lang === "en") return;
  const dict = await fetchBook(lang, book);
  if (first && asked === lang && state.dict) show({ lang, dict: { ...dict, ...state.dict } });
}
if (typeof window !== "undefined") beforeGen.add(needBook);
const wantPath = (path: string) => { const id = testOfPath(path), book = id ? bookOf(id) : null; if (book) wanted.add(book); };
/** Choose the language (the header's picker): remembered in the cookie the pages are served by. */
const remember = (lang: Lang) => { document.cookie = `${LANG_COOKIE}=${lang};path=/;max-age=31536000;SameSite=Lax`; };
export function setLang(lang: Lang) {
  remember(lang);
  wantPath(here());
  return load(pageLang(here(), lang));
}
/** The language the visitor chose (the cookie), whatever this page is shown in. */
export const chosenLang = (): Lang => langCookie(document.cookie);
/** On every page, and again when the route changes: the phrase book this page is shown with.
 *  An address with a language in it ("/fr/…") chooses that language, as the picker would. */
export function bootLang() {
  const at = splitLang(location.pathname), path = at.path;
  if (at.lang && isTranslatedPath(path) && chosenLang() !== at.lang) remember(at.lang);
  const want = pageLang(path, chosenLang()), id = testOfPath(path);
  if (want === asked && want === state.lang && !shown) { show(state); if (id) void needBook(id); } // (served in this language)
  else if (want !== asked || !document.documentElement.classList.contains("i18nReady")) { wantPath(path); void load(want); }
  else { showAddress(); if (id) void needBook(id); }
}

type Vars = Record<string, string | number>;
export interface T {
  lang: Lang;
  dict: Dict | null;
  /** A line of the interface in the page's language; {name} parts are filled from `vars`. */
  t: (en: string, vars?: Vars) => string;
  /** The same with elements in it: tx("Not quite — the answer is {answer}.", { answer: <b>5</b> }). */
  tx: (en: string, parts: Record<string, ReactNode>) => ReactNode[];
}
const make = (s: State): T => ({
  lang: s.lang, dict: s.dict,
  t: (en, vars) => phrase(en, s.dict, vars, miss),
  tx: (en, parts) => phrase(en, s.dict, undefined, miss).split(/(\{\w+\})/).map((piece, i) => {
    const m = /^\{(\w+)\}$/.exec(piece);
    return createElement(Fragment, { key: i }, m && m[1] in parts ? parts[m[1]] : piece);
  }),
});
let made: { of: State; t: T } = { of: ENGLISH, t: make(ENGLISH) };
const tOf = (s: State) => (made.of === s ? made.t : (made = { of: s, t: make(s) }).t);
/** The page's language and its translating functions. English until the phrase book has loaded,
 *  unless the page was served in the language (bootState). */
export const useT = (): T => useSyncExternalStore(subscribe, () => tOf(state), () => tOf(bootState()));
export const missOf = miss;
