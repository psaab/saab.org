// Puts each exported page's title and description in French, Spanish and Arabic on its <html>
// tag (data-title-fr="…", data-desc-fr="…"), from the phrase books. The server (lib/security.ts:
// preparePage) moves the ones for the visitor's language into <title> and the description tag as
// it serves the page, and drops the rest. Run by `npm run build` after the export:
//   node .test-build/scripts/i18n-head.js [out]
// It also writes sitemap.xml (every page at its address in each language, "/fr/about") and
// robots.txt, so a search engine finds the translations.
// A page with a title or description the books have no line for fails the build (docs/I18N.md).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isTranslatedPath, phrase, translate, type Dict } from "../lib/i18n.js";
import { HEAD_LANGS, SITE_ORIGIN, SITE_SUFFIX, attr, pageUrl, unescapeHtml } from "../lib/security.js";

const out = process.argv[2] ?? "out";
const books = Object.fromEntries(HEAD_LANGS.map((l) => [l, JSON.parse(readFileSync(`data/i18n/${l}/core.json`, "utf8")) as Dict]));
const pages: string[] = [];
const walk = (dir: string) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) { if (!/^(_next|mathjax|banks)$/.test(f.name)) walk(p); } else if (f.name.endsWith(".html")) pages.push(p);
  }
};
walk(out);

const lacking: string[] = [], listed: string[] = [];
let done = 0;
for (const file of pages) {
  const path = "/" + file.slice(out.length + 1).replace(/\\/g, "/").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
  if (!isTranslatedPath(path) || path === "/404") continue;
  listed.push(path || "/");
  const html = readFileSync(file, "utf8");
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1], desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
  if (title === undefined || /<html\b[^>]*\sdata-title-/.test(html)) continue;
  let add = "";
  for (const l of HEAD_LANGS) {
    const miss = (k: string) => { lacking.push(`${l} ${path}: ${k}`); };
    const en = unescapeHtml(title), own = en.endsWith(SITE_SUFFIX) ? en.slice(0, -SITE_SUFFIX.length) : null;
    add += ` data-title-${l}="${attr(own !== null ? phrase(own, books[l], undefined, miss) + SITE_SUFFIX : phrase(en, books[l], undefined, miss))}"`;
    if (desc !== undefined) add += ` data-desc-${l}="${attr(translate(unescapeHtml(desc), books[l], false, miss))}"`;
  }
  writeFileSync(file, html.replace(/<html(?=[\s>])/, () => "<html" + add));
  done++;
}
if (lacking.length) { console.error(`Titles or descriptions with no line in the phrase books:\n  ${lacking.join("\n  ")}`); process.exit(1); }

const langs = ["en", ...HEAD_LANGS];
const entry = (path: string, lang: string) => `<url><loc>${attr(pageUrl(path, lang))}</loc>`
  + langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${attr(pageUrl(path, l))}"/>`).join("")
  + `<xhtml:link rel="alternate" hreflang="x-default" href="${attr(pageUrl(path, "en"))}"/></url>`;
writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n`
  + listed.sort().flatMap((p) => langs.map((l) => entry(p, l))).join("\n") + "\n</urlset>\n");
writeFileSync(join(out, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /cms\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log(`Translated titles and descriptions written into ${done} pages; sitemap.xml lists ${listed.length * langs.length} addresses.`);
