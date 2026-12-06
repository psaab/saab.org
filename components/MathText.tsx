"use client";
// Renders text containing LaTeX math with MathJax 4 (TeX -> SVG), like the
// original site did with MathJax 2.
//   inline:  \( ... \)  or  $ ... $
//   display: \[ ... \]  or  $$ ... $$
//   literal dollar sign (currency): \$
// MathJax is self-hosted from /mathjax (scripts/copy-mathjax.mjs) and loaded
// on the first page that shows math. lib/mathrender.ts turns each formula
// into a <span class="mj"> placeholder; this component typesets them.
import { memo, useEffect, useMemo, useRef } from "react";
import { renderMath, renderHtmlMath } from "@/lib/mathrender";
export { renderMath, renderHtmlMath };

interface MJ {
  tex2svgPromise(tex: string, o: { display: boolean }): Promise<Element>;
  startup: { promise: Promise<void>; document: { updateDocument(): void } };
}
declare global { interface Window { MathJax?: MJ | Record<string, unknown> } }

let ready: Promise<MJ> | null = null;
function loadMathJax(): Promise<MJ> {
  if (ready) return ready;
  ready = new Promise<MJ>((resolve, reject) => {
    window.MathJax = {
      loader: { paths: { mathjax: "/mathjax", fonts: "/mathjax/fonts" } },
      svg: { fontCache: "local" },
      options: {
        // No context menu, and no speech/braille enrichment: that runs the
        // speech engine in a blob: Web Worker, which the CSP (rightly)
        // blocks, and typesetting would hang. The menu's settings apply even
        // with the menu off, so they are turned off too. Screen readers get
        // the hidden MathML copy (assistiveMml).
        enableMenu: false, enableEnrichment: false, enableSpeech: false, enableBraille: false, enableExplorer: false,
        menuOptions: { settings: { enrich: false, speech: false, braille: false, assistiveMml: true } },
      },
      startup: {
        typeset: false,
        ready() { const mj = window.MathJax as unknown as MJ & { startup: { defaultReady(): void } }; mj.startup.defaultReady(); mj.startup.promise.then(() => resolve(mj), reject); },
      },
    };
    const s = document.createElement("script");
    s.src = "/mathjax/tex-svg.js"; s.async = true;
    s.onerror = () => reject(new Error("MathJax failed to load"));
    document.head.appendChild(s);
  });
  ready.catch(() => document.documentElement.classList.add("mj-failed"));
  return ready;
}

// MathJax conversions must not interleave: run them one after another.
let queue: Promise<unknown> = Promise.resolve();
function typeset(root: HTMLElement) {
  const spans = [...root.querySelectorAll<HTMLElement>("span.mj:not([data-done])")];
  if (!spans.length) return;
  queue = queue.then(async () => {
    const mj = await loadMathJax();
    for (const el of spans) {
      if (!el.isConnected || el.dataset.done) continue;
      const tex = el.textContent ?? "";
      try {
        const node = await Promise.race([
          mj.tex2svgPromise(tex, { display: el.dataset.display === "1" }),
          new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), 10000)),
        ]);
        el.replaceChildren(node);
      } catch (e) {
        // A stalled MathJax: show every formula's LaTeX rather than blanks.
        if ((e as Error).message === "timeout") { document.documentElement.classList.add("mj-failed"); return; }
        el.classList.add("mj-error");
      }
      el.dataset.done = "1";
    }
    // Formulas are converted one by one, so MathJax's own stylesheet (which
    // hides the screen-reader MathML copy, among others) is added here.
    mj.startup.document.updateDocument();
  }).catch(() => {});
}

function MathText({ text, html: isHtml }: { text: string; html?: boolean }) {
  // The same object while the text is unchanged: React then leaves the
  // element's contents (the typeset SVG) alone when the parent re-renders.
  const inner = useMemo(() => ({ __html: isHtml ? renderHtmlMath(text) : renderMath(text) }), [text, isHtml]);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (ref.current) typeset(ref.current); }, [inner]);
  return <span ref={ref} dangerouslySetInnerHTML={inner} />;
}
export default memo(MathText);
