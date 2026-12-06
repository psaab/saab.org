// Validate every \( \) / \[ \] span in a bank with MathJax 4 (as the site
// renders it: components/MathText.tsx). Variants with math MathJax can't parse
// are removed; templates left with no variants are dropped. Rewrites the
// files in place and prints a summary.
//   node scripts/legacy/check-math.cjs data/banks/calculus/calc1part1.json …
// With --dry-run, only reports.
const fs = require("fs");
const MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

// The browser's TeX setup, except that an undefined macro is an error here
// (in the page it would be drawn in red).
const ready = require("mathjax").init({
  loader: { load: ["input/tex", "output/svg"] },
  tex: { packages: { "[-]": ["noundefined"] }, formatError: (jax, err) => { throw err; } },
});
const memo = new Map();
async function parses(MathJax, tex, display) {
  const key = (display ? "D" : "I") + tex;
  if (!memo.has(key)) {
    try { await MathJax.tex2svgPromise(tex, { display }); memo.set(key, null); }
    catch (e) { memo.set(key, String(e.message).slice(0, 120)); }
  }
  return memo.get(key);
}
async function ok(MathJax, h) {
  for (const m of (h || "").matchAll(MATH)) {
    const e = await parses(MathJax, unesc(m[1] ?? m[2]), m[1] !== undefined);
    if (e) return e;
  }
  // an opening delimiter left over means the template's math is unbalanced
  if (/\\\(|\\\[/.test((h || "").replace(MATH, ""))) return "unbalanced math delimiters";
  return null;
}
module.exports = { ready, ok };

if (require.main === module) (async () => {
  const MathJax = await ready;
  const dry = process.argv.includes("--dry-run");
  for (const file of process.argv.slice(2).filter((a) => a !== "--dry-run")) {
    const items = JSON.parse(fs.readFileSync(file, "utf8"));
    let dropV = 0, dropT = 0; const why = {};
    const kept = [];
    for (const it of items) {
      const v = [];
      for (const x of it.v) {
        let e = null;
        for (const h of [x.q, x.a, ...x.d, x.s]) if ((e = await ok(MathJax, h))) break;
        if (e) { dropV++; why[it.id] = e; } else v.push(x);
      }
      if (v.length) kept.push({ ...it, v }); else dropT++;
    }
    if (!dry) fs.writeFileSync(file, JSON.stringify(kept));
    console.log(`  MathJax check ${file}: kept ${kept.length}/${items.length} templates, dropped ${dropV} variants (${dropT} templates)` +
      Object.entries(why).slice(0, 6).map(([k, e]) => `\n     ${k}: ${e}`).join(""));
  }
})();
