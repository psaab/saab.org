// Validate every \( \) / \[ \] span in a bank with KaTeX (as the site renders
// it). Variants with math KaTeX can't parse are removed; templates left with
// no variants are dropped. Rewrites the file in place and prints a summary.
//   node scripts/legacy/check-math.cjs data/banks/calculus/calc1part1.json
const fs = require("fs"), katex = require("katex");
const MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
const unesc = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const ok = (h) => {
  for (const m of (h || "").matchAll(MATH)) {
    try { katex.renderToString(unesc(m[1] ?? m[2]), { throwOnError: true, displayMode: m[1] !== undefined, strict: "ignore" }); }
    catch (e) { return e.message.slice(0, 120); }
  }
  // an opening delimiter left over means the template's math is unbalanced
  const rest = (h || "").replace(MATH, "");
  if (/\\\(|\\\[/.test(rest)) return "unbalanced math delimiters";
  return null;
};
for (const file of process.argv.slice(2)) {
  const items = JSON.parse(fs.readFileSync(file, "utf8"));
  let dropV = 0, dropT = 0; const why = {};
  const kept = items.map((it) => {
    const v = it.v.filter((x) => { const e = [x.q, x.a, ...x.d, x.s].map(ok).find(Boolean); if (e) { dropV++; why[it.id] = e; } return !e; });
    if (!v.length) dropT++;
    return { ...it, v };
  }).filter((it) => it.v.length);
  fs.writeFileSync(file, JSON.stringify(kept));
  console.log(`  KaTeX check ${file}: kept ${kept.length}/${items.length} templates, dropped ${dropV} variants (${dropT} templates)` +
    Object.entries(why).slice(0, 6).map(([k, e]) => `\n     ${k}: ${e}`).join(""));
}
