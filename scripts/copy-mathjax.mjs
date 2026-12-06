// Self-host MathJax: copy the browser bundle, its TeX extensions and the SVG
// font data from node_modules into public/mathjax (git-ignored), so pages
// never load anything from a CDN (the CSP only allows 'self').
// Runs before `next dev` / `next build` (package.json pre-scripts).
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const root = join(dirname(new URL(import.meta.url).pathname), "..");
const mj = dirname(require.resolve("mathjax/package.json"));
const font = dirname(require.resolve("@mathjax/mathjax-newcm-font/package.json"));
const out = join(root, "public", "mathjax");
const stamp = join(out, ".version");
const version = `${require("mathjax/package.json").version} ${require("@mathjax/mathjax-newcm-font/package.json").version}`;
if (existsSync(stamp) && readFileSync(stamp, "utf8") === version) process.exit(0);

rmSync(out, { recursive: true, force: true });
// Everything the browser components can load, minus the speech engine
// (accessibility enrichment is turned off in components/MathText.tsx).
const skip = new Set(["sre", "node-main.js", "node-main.cjs", "node-main.mjs", "node-main-setup.cjs", "require.mjs", "package.json", "README.md", "CONTRIBUTING.md"]);
// Only TeX input and SVG output are used: the CHTML and MathML-input bundles are left out.
const unused = (rel) => skip.has(rel.split("/")[0]) || /chtml|(^|\/)(tex-)?mml-|nofont/.test(rel);
cpSync(mj, out, { recursive: true, filter: (src) => !unused(src.slice(mj.length + 1)) });
cpSync(join(font, "svg"), join(out, "fonts", "mathjax-newcm-font", "svg"), { recursive: true });
writeFileSync(stamp, version);
console.log(`MathJax ${version} copied to public/mathjax`);
