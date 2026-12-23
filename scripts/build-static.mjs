// Static export of the site for Convex hosting (convex/http.ts serves it): `npm run build`
// writes out/. A static export can't have middleware, so middleware.ts is set aside during the
// build and always put back; convex/http.ts does its job (the CSP nonce, the theme cookie).
// One Convex upload holds at most 1,800 files, so the imported problems' pictures move to
// out-banks/banks/, uploaded to their own instance (convex/convex.config.ts).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

const mw = "middleware.ts", aside = "middleware.ts.static-build";
if (existsSync(aside)) throw new Error(`${aside} exists: a previous build was interrupted; restore it to ${mw} first`);
rmSync("out", { recursive: true, force: true });
rmSync("out-banks", { recursive: true, force: true });
renameSync(mw, aside);
try {
  execFileSync("npx", ["next", "build"], { stdio: "inherit", env: { ...process.env, STATIC_EXPORT: "1" } });
} finally {
  renameSync(aside, mw);
}
// Each page's title and description in the other languages, for the server to pick from.
execFileSync("npx", ["tsc", "-p", "tsconfig.test.json"], { stdio: "inherit" });
execFileSync("node", [".test-build/scripts/i18n-head.js", "out"], { stdio: "inherit" });
mkdirSync("out-banks");
renameSync("out/banks", "out-banks/banks");
// The uploader wants an entry page; convex/http.ts never serves it (/ comes from out/).
writeFileSync("out-banks/index.html", "<!doctype html><title>saab.org pictures</title>\n");
