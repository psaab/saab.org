"use client";
// Renders text with $...$ segments as real mathematics via KaTeX — the modern
// equivalent of the original site's MathJax rendering. Plain text is unchanged.
import katex from "katex";
import "katex/dist/katex.min.css";
import { useMemo } from "react";

export default function MathText({ text }: { text: string }) {
  const html = useMemo(() => {
    const parts = text.split(/(\$[^$]+\$)/g).map((seg) => {
      if (seg.startsWith("$") && seg.endsWith("$") && seg.length > 1) {
        try { return katex.renderToString(seg.slice(1, -1), { throwOnError: false }); }
        catch { return seg; }
      }
      return seg.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    });
    return parts.join("");
  }, [text]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
