// Text with math -> HTML in which every formula is a placeholder
//   <span class="mj" data-display="0|1">TeX, HTML-escaped</span>
// that components/MathText.tsx typesets with MathJax (LaTeX -> SVG).
// Pure (no DOM/React) so it is unit-tested.
//   inline:  \( ... \)  or  $ ... $
//   display: \[ ... \]  or  $$ ... $$
//   literal dollar sign (currency): \$
// Everything else is plain text (HTML-escaped; newlines kept by CSS).

// Inline $…$ may contain escaped dollars: "$\$3.45 + \$1$" is one formula.
export const TOKEN = /(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\\$|[^$\n])+?)\$/g;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// `src` must already be HTML-escaped.
const span = (src: string, display: boolean) => `<span class="mj" data-display="${display ? 1 : 0}">${src}</span>`;

// Does a formula end in "." (or ".}"), but not "..." or \ldots? Written without nested \s* so a
// formula with a long run of spaces can't make the regex take quadratic time.
function endsWithDot(tex: string): boolean {
  const t = tex.trimEnd(), u = t.endsWith("}") ? t.slice(0, -1).trimEnd() : t;
  return u.endsWith(".") && !u.endsWith("...") && !tex.includes("\\ldots");
}

export function renderMath(text: string): string {
  let out = "", last = 0, endsDot = false;
  // "5 ft 2 in.." when an abbreviation ending in "." closes a sentence, in the
  // text or right after a formula that ends in one ("$2\ \text{in.}$.").
  const prose = (s: string) => esc((endsDot ? s.replace(/^\.(?!\.)/, "") : s).replace(/(\w\.)\.(?!\.)/g, "$1"));
  for (const m of text.matchAll(TOKEN)) {
    out += prose(text.slice(last, m.index));
    const tex = m[1] ? "" : (m[2] ?? m[3] ?? m[4] ?? m[5])!;
    if (m[1]) out += "$";
    else if (m[2] ?? m[3]) out += span(esc(tex), true);
    else out += span(esc(tex), false);
    endsDot = endsWithDot(tex);
    last = m.index! + m[0].length;
  }
  return out + prose(text.slice(last));
}

// Imported banks are HTML sanitized at build time (scripts/import-banks.py:
// whitelisted tags only, no attributes but img src/alt and table spans) with
// \( \) / \[ \] math whose LaTeX is already HTML-escaped. Only math is rewritten.
const HTML_MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
export function renderHtmlMath(html: string): string {
  return html.replace(HTML_MATH, (_, d, i) => span(d ?? i, d !== undefined));
}
