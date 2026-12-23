// Puts each exported page's title and description in French, Spanish and Arabic on its <html>
// tag (data-title-fr="…", data-desc-fr="…"), from the phrase books. The server (lib/security.ts:
// preparePage) moves the ones for the visitor's language into <title> and the description tag as
// it serves the page, and drops the rest. Run by `npm run build` after the export:
//   node .test-build/scripts/i18n-head.js [out]
// A page with a title or description the books have no line for fails the build (docs/I18N.md).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isTranslatedPath, phrase, translate, type Dict } from "../lib/i18n.js";
import { HEAD_LANGS, SITE_SUFFIX, attr, unescapeHtml } from "../lib/security.js";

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

const lacking: string[] = [];
let done = 0;
for (const file of pages) {
  const path = "/" + file.slice(out.length + 1).replace(/\\/g, "/").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
  if (!isTranslatedPath(path) || path === "/404") continue;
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
console.log(`Translated titles and descriptions written into ${done} pages.`);
