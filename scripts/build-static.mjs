// Static export of the site for Convex hosting (convex/http.ts serves it): `npm run build`
// writes out/. A static export can't have middleware, so middleware.ts is set aside during the
// build and always put back; convex/http.ts does its job (the CSP nonce, the theme cookie).
// One Convex upload holds at most 1,800 files, so the imported problems' pictures move to
// out-banks/banks/, uploaded to their own instance (convex/convex.config.ts).
//
// The site is exported once per language (docs/I18N.md, "Served in the language"): English into
// out/, then French, Spanish and Arabic, whose pages go to out/_lang/<lang>/. Everything else
// (the scripts, the data) is the English export's: one build id, and scripts/i18n-head.ts checks
// that a page asks for the same scripts in every language.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";

const LANGS = ["fr", "es", "ar"];
const mw = "middleware.ts", aside = "middleware.ts.static-build";
if (existsSync(aside)) throw new Error(`${aside} exists: a previous build was interrupted; restore it to ${mw} first`);
for (const d of ["out", "out-banks", ...LANGS.map((l) => `out-${l}`)]) rmSync(d, { recursive: true, force: true });
const env = { ...process.env, STATIC_EXPORT: "1", BUILD_ID: randomBytes(12).toString("hex") };
const pagesOf = (dir, at = "") => readdirSync(join(dir, at), { withFileTypes: true }).flatMap((f) =>
  f.isDirectory() ? (at === "" && /^(_next|mathjax|banks|dict|dmv|canned)$/.test(f.name) ? [] : pagesOf(dir, join(at, f.name))) : f.name.endsWith(".html") ? [join(at, f.name)] : []);
renameSync(mw, aside);
try {
  execFileSync("npx", ["next", "build"], { stdio: "inherit", env });
  for (const lang of LANGS) {
    console.log(`\nThe pages in ${lang}:`);
    execFileSync("npx", ["next", "build"], { stdio: "inherit", env: { ...env, BUILD_LANG: lang, EXPORT_DIR: `out-${lang}` } });
    for (const page of pagesOf(`out-${lang}`)) cpSync(join(`out-${lang}`, page), join("out/_lang", lang, page));
    rmSync(`out-${lang}`, { recursive: true, force: true });
  }
} finally {
  renameSync(aside, mw);
}
// Each page's title and description in its language, the phrase book it starts from, the sitemap.
execFileSync("npx", ["tsc", "-p", "tsconfig.test.json"], { stdio: "inherit" });
execFileSync("node", [".test-build/scripts/i18n-head.js", "out"], { stdio: "inherit" });
mkdirSync("out-banks");
renameSync("out/banks", "out-banks/banks");
// The uploader wants an entry page; convex/http.ts never serves it (/ comes from out/).
writeFileSync("out-banks/index.html", "<!doctype html><title>saab.org pictures</title>\n");
