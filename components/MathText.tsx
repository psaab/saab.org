"use client";
// Renders text containing math as real mathematics via KaTeX — the modern
// equivalent of the original site's MathJax rendering.
//   inline:  \( ... \)  or  $ ... $
//   display: \[ ... \]  or  $$ ... $$
//   literal dollar sign (currency): \$
// Everything else is plain text (HTML-escaped; newlines kept by CSS).
import "katex/dist/katex.min.css";
import { useMemo } from "react";
import { renderMath, renderHtmlMath } from "@/lib/mathrender";
export { renderMath, renderHtmlMath };

export default function MathText({ text, html: isHtml }: { text: string; html?: boolean }) {
  const html = useMemo(() => isHtml ? renderHtmlMath(text) : renderMath(text), [text, isHtml]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
