// Text with math -> HTML, via KaTeX. Pure (no React/CSS) so it is unit-tested.
//   inline:  \( ... \)  or  $ ... $
//   display: \[ ... \]  or  $$ ... $$
//   literal dollar sign (currency): \$
// Everything else is plain text (HTML-escaped; newlines kept by CSS).
import katex from "katex";

export const TOKEN = /(\\\$)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$/g;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tex = (src: string, displayMode: boolean) => {
  try { return katex.renderToString(src, { throwOnError: false, displayMode, strict: "ignore" }); }
  catch { return esc(src); }
};

export function renderMath(text: string): string {
  let out = "", last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out += esc(text.slice(last, m.index));
    if (m[1]) out += "$";
    else if (m[2] ?? m[3]) out += tex((m[2] ?? m[3])!, true);
    else out += tex((m[4] ?? m[5])!, false);
    last = m.index! + m[0].length;
  }
  return out + esc(text.slice(last));
}

// Imported banks are HTML sanitized at build time (scripts/import-banks.py:
// whitelisted tags only, no attributes but img src/alt and table spans) with
// \( \) / \[ \] math whose LaTeX is HTML-escaped. Only math is rewritten.
const HTML_MATH = /\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g;
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
export function renderHtmlMath(html: string): string {
  return html.replace(HTML_MATH, (_, d, i) => tex(unesc(d ?? i), d !== undefined));
}

