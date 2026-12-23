// Finishes the pages of the other languages (docs/I18N.md, "Served in the language"). The build
// renders every page once more per language into out/_lang/<lang>/ (scripts/build-static.mjs);
// this puts each one's title and description in its language (they are fixed, in English, when
// the site is built), keeps the English title in data-title-en for the page's own script
// (lib/lang.ts), and has the page load its core phrase book before anything else, so its first
// render in the browser is the one that was served. Run by `npm run build` after the exports:
//   node .test-build/scripts/i18n-head.js [out]
// It also writes sitemap.xml (every page at its address in each language, "/fr/about") and
// robots.txt, so a search engine finds the translations.
// The build fails for a title or description the books have no line for, and for a page that
// does not ask for the same scripts as its English one (the exports would not be one site).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isTranslatedPath, phrase, translate, type Dict } from "../lib/i18n.js";
import { HEAD_LANGS, LANG_DIR, SITE_ORIGIN, SITE_SUFFIX, attr, pageUrl, unescapeHtml } from "../lib/security.js";

const out = process.argv[2] ?? "out";
const pagesOf = (dir: string, at = ""): string[] => readdirSync(join(dir, at), { withFileTypes: true }).flatMap((f) =>
  f.isDirectory() ? (at === "" && /^(_next|_lang|mathjax|banks|dict|dmv|canned)$/.test(f.name) ? [] : pagesOf(dir, join(at, f.name))) : f.name.endsWith(".html") ? [join(at, f.name)] : []);
const pathOf = (file: string) => "/" + file.replace(/\\/g, "/").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
const scriptsOf = (html: string) => [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).sort().join(" ");

const english = pagesOf(out), problems: string[] = [];
let done = 0;
mkdirSync(join(out, "_next/static/i18n"), { recursive: true });
for (const lang of HEAD_LANGS) {
  const dir = join(out, LANG_DIR, lang), raw = readFileSync(`data/i18n/${lang}/core.json`, "utf8"), book = JSON.parse(raw) as Dict;
  if (!existsSync(dir)) { problems.push(`${dir}: the pages in ${lang} were not built`); continue; }
  // The phrase book the page starts from: a script, so it is there before the page's own.
  const js = `globalThis.__i18nBoot={lang:${JSON.stringify(lang)},dict:JSON.parse(${JSON.stringify(JSON.stringify(book))})};\n`;
  const src = `/_next/static/i18n/${lang}.${createHash("sha256").update(js).digest("hex").slice(0, 16)}.js`;
  writeFileSync(join(out, src), js);
  for (const page of pagesOf(dir)) {
    const file = join(dir, page), path = pathOf(page);
    if (!isTranslatedPath(path)) { rmSync(file); continue; } // (/cms: English only)
    let html = readFileSync(file, "utf8");
    const en = existsSync(join(out, page)) ? readFileSync(join(out, page), "utf8") : null;
    if (en === null || scriptsOf(en) !== scriptsOf(html)) { problems.push(`${lang} ${path}: not the scripts of the English page`); continue; }
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1], desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
    if (title !== undefined && path !== "/404") {
      const miss = (k: string) => { problems.push(`${lang} ${path}: no line for “${k}”`); };
      const was = unescapeHtml(title), own = was.endsWith(SITE_SUFFIX) ? was.slice(0, -SITE_SUFFIX.length) : null;
      const now = own !== null ? phrase(own, book, undefined, miss) + SITE_SUFFIX : phrase(was, book, undefined, miss);
      html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${attr(now)}</title>`)
        .replace(/<html(?=[\s>])/, () => `<html data-title-en="${attr(was)}"`);
      if (desc !== undefined) html = html.replace(/(<meta name="description" content=")[^"]*"/, (_, a: string) => `${a}${attr(translate(unescapeHtml(desc), book, false, miss))}"`);
    }
    if (!/<head>/.test(html)) { problems.push(`${lang} ${path}: no <head>`); continue; }
    writeFileSync(file, html.replace("<head>", () => `<head><script src="${src}"></script>`));
    done++;
  }
}
if (problems.length) { console.error(`The pages in the other languages:\n  ${problems.join("\n  ")}`); process.exit(1); }

const listed = english.map(pathOf).filter((p) => isTranslatedPath(p) && p !== "/404").sort();
const langs = ["en", ...HEAD_LANGS];
const entry = (path: string, lang: string) => `<url><loc>${attr(pageUrl(path, lang))}</loc>`
  + langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${attr(pageUrl(path, l))}"/>`).join("")
  + `<xhtml:link rel="alternate" hreflang="x-default" href="${attr(pageUrl(path, "en"))}"/></url>`;
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`
  + listed.flatMap((p) => langs.map((l) => entry(p, l))).join("\n") + "\n</urlset>\n");
writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /cms\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log(`${done} pages in the other languages finished; sitemap.xml lists ${listed.length * langs.length} addresses.`);
