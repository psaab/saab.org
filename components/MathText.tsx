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
import { translate, type Dict } from "@/lib/i18n";
import { missOf, useT } from "@/lib/lang";
export { renderMath, renderHtmlMath };

interface MJ {
  tex2svgPromise(tex: string, o: { display: boolean; containerWidth?: number; em?: number; ex?: number }): Promise<Element>;
  startup: { promise: Promise<void>; document: { updateDocument(): void } };
}
declare global { interface Window { MathJax?: MJ | Record<string, unknown> } }

let ready: Promise<MJ> | null = null;
function loadMathJax(): Promise<MJ> {
  if (ready) return ready;
  ready = new Promise<MJ>((resolve, reject) => {
    window.MathJax = {
      // ui/safe: formulas can come from other people (shared custom sets, vocabulary files), so
      // links, styles, classes and ids in formulas are dropped (safeOptions below), and the html
      // extension (\href, \class, …) is never autoloaded.
      loader: { paths: { mathjax: "/mathjax", fonts: "/mathjax/fonts" }, load: ["ui/safe"] },
      tex: { autoload: { html: [] } },
      // Display formulas wider than their box break onto more lines (phones)
      // instead of scrolling sideways.
      // Fira (sans-serif) math matches the site's text; self-hosted under /mathjax/fonts.
      output: { font: "mathjax-fira" },
      svg: { fontCache: "local", displayOverflow: "linebreak", linebreaks: { inline: true, width: "100%" } },
      options: {
        // Speech for screen readers (MathJax 4 adds an aria-label and
        // aria-braillelabel to every formula). The speech engine runs in a
        // Web Worker that MathJax starts from a blob: URL, which the CSP
        // blocks; ready() below starts it from /mathjax/sre/boot.js instead.
        // No context menu or keyboard explorer: formulas stay out of the tab
        // order (they sit inside answer buttons).
        safeOptions: { allow: { URLs: "none", classes: "none", cssIDs: "none", styles: "none" } },
        enableMenu: false, enableEnrichment: true, enableSpeech: true, enableBraille: true, enableExplorer: false,
        menuOptions: { settings: { enrich: true, speech: true, braille: true, assistiveMml: false } },
      },
      startup: {
        typeset: false,
        ready() {
          const mj = window.MathJax as unknown as MJ & { startup: { defaultReady(): void; adaptor: { createWorker(l: (e: MessageEvent) => void, o: unknown): Promise<Worker> } } };
          mj.startup.defaultReady();
          mj.startup.adaptor.createWorker = async (listener) => {
            const w = new Worker("/mathjax/sre/boot.js");
            w.onmessage = listener;
            return w;
          };
          mj.startup.promise.then(() => resolve(mj), reject);
        },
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

// The width a formula may use (for line breaking), and the text's font size.
function box(el: HTMLElement) {
  let p: HTMLElement | null = el.parentElement;
  while (p && getComputedStyle(p).display === "inline") p = p.parentElement;
  const em = parseFloat(getComputedStyle(el).fontSize) || 16;
  return p ? { containerWidth: p.clientWidth - parseFloat(getComputedStyle(p).paddingLeft) - parseFloat(getComputedStyle(p).paddingRight), em, ex: em / 2 } : {};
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
      // Fractions in answer choices and short prompts are what the student
      // reads and compares: set them full size there ([data-bigfrac]).
      let tex = el.textContent ?? "";
      if (el.dataset.display !== "1" && /\\frac/.test(tex) && el.closest("[data-bigfrac]")) tex = `\\displaystyle ${tex}`;
      try {
        const node = await Promise.race([
          mj.tex2svgPromise(tex, { display: el.dataset.display === "1", ...box(el) }),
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

/** The formulas of an imported problem's text that MathJax can't read, each with its reason (the web editor checks them before a commit). */
export async function texErrors(html: string): Promise<string[]> {
  const mj = await loadMathJax(), root = document.createElement("div"), out: string[] = [];
  root.innerHTML = renderHtmlMath(html.replace(/<img\b[^>]*>/g, "")); // (never in the page; no pictures to fetch)
  for (const el of root.querySelectorAll<HTMLElement>("span.mj")) {
    const tex = el.textContent ?? "";
    const done = queue.then(() => mj.tex2svgPromise(tex, { display: el.dataset.display === "1" })), bad = (why: string) => out.push(`${tex.length > 80 ? `${tex.slice(0, 80)}…` : tex} (${why})`);
    queue = done.catch(() => {});
    try {
      const e = (await done).querySelector("[data-mjx-error]");
      if (e) bad(e.getAttribute("data-mjx-error")!);
    } catch (e) { bad((e as Error).message); }
  }
  return out;
}

function MathText({ text, html: isHtml, gloss, book }: { text: string; html?: boolean; gloss?: string; book?: Dict | null }) {
  // The same object while the text is unchanged: React then leaves the
  // element's contents (the typeset SVG) alone when the parent re-renders.
  // In another language the text is looked up sentence by sentence first (lib/i18n.ts).
  // (`book`: a phrase book to use instead of the page's; components/Runner.tsx, the samples.)
  const page = useT().dict, dict = book ?? page;
  const inner = useMemo(() => {
    const shown = dict ? translate(text, dict, isHtml, missOf, gloss) : text;
    return { __html: isHtml ? renderHtmlMath(shown) : renderMath(shown) };
  }, [text, isHtml, dict, gloss]);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (ref.current) typeset(ref.current); }, [inner]);
  return <span ref={ref} dangerouslySetInnerHTML={inner} />;
}
export default memo(MathText);
