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

export function renderMath(text: string): string {
  let out = "", last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out += esc(text.slice(last, m.index));
    if (m[1]) out += "$";
    else if (m[2] ?? m[3]) out += span(esc((m[2] ?? m[3])!), true);
    else out += span(esc((m[4] ?? m[5])!), false);
    last = m.index! + m[0].length;
  }
  return out + esc(text.slice(last));
}

// Imported banks are HTML sanitized at build time (scripts/import-banks.py:
// whitelisted tags only, no attributes but img src/alt and table spans) with
// \( \) / \[ \] math whose LaTeX is already HTML-escaped. Only math is rewritten.
const HTML_MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
export function renderHtmlMath(html: string): string {
  return html.replace(HTML_MATH, (_, d, i) => span(d ?? i, d !== undefined));
}
