"use client";
// Match-the-line answers (P2-1): place two points and the line through them is
// the answer. Click the grid to place point A, then B (a later click moves the
// nearer point); drag either point; Tab to a point and nudge it with the arrow
// keys (Shift = 5 steps); or type the four coordinates — every way gives the same
// answer (WCAG 2.5.7). With `marks` it is read-only and shows the right line too.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GraphSpec } from "@/lib/graph";
import { describeGraph } from "@/lib/graph";
import { lineOf, lineText } from "@/lib/grade";
import { GraphLayers, GH, GW, graphScale, svgPoint } from "@/components/FunctionGraph";
import { useT } from "@/lib/lang";

type Pt = [number, number];
export type TwoPoints = [Pt, Pt];
const fmt = (v: number) => String(Math.round(v * 100) / 100).replace(/^-/, "−");
const pt = (p: Pt) => `(${fmt(p[0])}, ${fmt(p[1])})`;
const parseNum = (s: string) => {
  const t = s.trim().replace(/−/g, "-").replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
};
const plain = (m: number, b: number) => lineText(m, b, false).replace(/-/g, "−");

export default function LineInput({ spec, value, onChange, marks, step = 1 }: {
  spec: GraphSpec; value?: TwoPoints | null; onChange?: (v: TwoPoints) => void;
  marks?: { m: number; b: number; ok: boolean }; step?: number;
}) {
  const { t, lang } = useT();
  // The graph in words (lib/graph.ts), sentence by sentence in the page's language.
  const said = (s: string) => (lang === "en" ? s : s.split(/(?<=[.!?]) /).map((x) => t(x)).join(" "));
  const { sx, sy, ix, iy } = graphScale(spec);
  const ro = !onChange || !!marks;
  const svgRef = useRef<SVGSVGElement>(null);
  const [pts, setPts] = useState<(Pt | null)[]>(value ? [value[0], value[1]] : [null, null]);
  const [boxes, setBoxes] = useState<string[]>(value ? value.flat().map(String) : ["", "", "", ""]);
  const drag = useRef<number | null>(null);
  const hintId = useId();

  // Boxes follow points placed on the grid (not while a box holds a half-typed number).
  useEffect(() => {
    setBoxes((bx) => bx.map((v, i) => { const p = pts[i >> 1]; if (!p) return v; const c = p[i & 1]; return parseNum(v) === c ? v : String(c); }));
  }, [pts]);

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const snap = (v: number) => Math.round(v / step) * step;
  const fit = (x: number, y: number): Pt => [clamp(snap(x), Math.ceil(spec.xMin / step) * step, Math.floor(spec.xMax / step) * step),
    clamp(snap(y), Math.ceil(spec.yMin / step) * step, Math.floor(spec.yMax / step) * step)];
  const commit = (next: (Pt | null)[]) => {
    setPts(next);
    if (!ro && next[0] && next[1]) onChange!([next[0], next[1]]);
  };
  const setPoint = (i: number, p: Pt) => { const next = [...pts]; next[i] = p; commit(next); };

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    if (ro || !svgRef.current) return;
    const [px, py] = svgPoint(svgRef.current, e.clientX, e.clientY);
    const p = fit(ix(px), iy(py));
    if (e.type === "pointerdown") {
      svgRef.current.setPointerCapture?.(e.pointerId);
      // A press on (or near) a placed point picks it up; otherwise place the next point.
      const near = pts.map((q, i) => (q ? { i, d: Math.hypot(sx(q[0]) - px, sy(q[1]) - py) } : null)).filter((x): x is { i: number; d: number } => !!x).sort((a, b) => a.d - b.d)[0];
      const i = near && near.d < 18 ? near.i : !pts[0] ? 0 : !pts[1] ? 1 : near ? near.i : 0;
      drag.current = i;
      setPoint(i, p);
    } else if (drag.current !== null) setPoint(drag.current, p);
  };
  const onKey = (i: number) => (e: KeyboardEvent<SVGGElement>) => {
    if (ro) return;
    const [x, y] = pts[i] ?? [0, 0], k = e.shiftKey ? 5 * step : step;
    const moves: Record<string, Pt> = { ArrowRight: [x + k, y], ArrowLeft: [x - k, y], ArrowUp: [x, y + k], ArrowDown: [x, y - k] };
    const to = moves[e.key] ?? ((e.key === " " || e.key === "Enter") && !pts[i] ? [i === 0 ? 0 : step, 0] as Pt : null);
    if (!to) return;
    e.preventDefault(); e.stopPropagation();
    setPoint(i, fit(to[0], to[1]));
  };
  const typed = (j: number, v: string) => {
    const bx = [...boxes]; bx[j] = v; setBoxes(bx);
    const i = j >> 1, x = parseNum(bx[2 * i]), y = parseNum(bx[2 * i + 1]);
    if (!ro && x !== null && y !== null) { const next = [...pts]; next[i] = [x, y]; commit(next); }
  };

  // The line across the plot area (clipped), when the two points differ in x.
  const both = pts[0] && pts[1] ? [pts[0], pts[1]] as TwoPoints : null;
  const L = lineOf(both);
  const across = (m: number, b: number) => ({ x1: sx(spec.xMin), y1: sy(m * spec.xMin + b), x2: sx(spec.xMax), y2: sy(m * spec.xMax + b) });
  const clipId = useId().replace(/:/g, "");
  const yours = !both ? "" : L ? plain(L.m, L.b) : `x = ${fmt(both[0][0])}`;
  const label = ro
    ? `${said(describeGraph(spec).summary)} ${both ? t("Your line: {line}, through {a} and {b}.", { line: yours, a: pt(both[0]), b: pt(both[1]) }) : t("No line drawn.")}${marks ? ` ${t("The right line: {line}.", { line: plain(marks.m, marks.b) })}` : ""}`
    : `${t("Coordinate grid for drawing a line through two points.")} ${pts.map((p, i) => (p ? t("Point {name} at {p}", { name: "AB"[i], p: pt(p) }) : t("Point {name} not placed", { name: "AB"[i] }))).join(", ")}.${both ? ` ${t("Your line: {line}.", { line: yours })}` : ""}`;
  const tone = marks ? (marks.ok ? "var(--good)" : "var(--bad)") : "var(--primary)";

  return (
    <div className={`plotInput lineInput${ro ? " isRead" : ""}`}>
      <div className="plotStage">
        <svg ref={svgRef} viewBox={`0 0 ${GW} ${GH}`} role={ro ? "img" : "group"} aria-label={label} aria-describedby={ro ? undefined : hintId}
          onPointerDown={onPointer} onPointerMove={onPointer} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          style={{ width: "100%", maxWidth: 560, height: "auto", display: "block", margin: "0.6rem auto", background: "var(--surface)", touchAction: ro ? "auto" : "none", cursor: ro ? "default" : "crosshair" }}>
          <defs><clipPath id={clipId}><rect x={sx(spec.xMin)} y={sy(spec.yMax)} width={sx(spec.xMax) - sx(spec.xMin)} height={sy(spec.yMin) - sy(spec.yMax)} /></clipPath></defs>
          <GraphLayers spec={spec} />
          <g clipPath={`url(#${clipId})`}>
            {marks && !marks.ok && <line {...across(marks.m, marks.b)} stroke="var(--good)" strokeWidth="3" />}
            {both && (L ? <line {...across(L.m, L.b)} stroke={tone} strokeWidth="2.5" strokeDasharray={marks && !marks.ok ? "7 5" : undefined} />
              : <line x1={sx(both[0][0])} y1={sy(spec.yMin)} x2={sx(both[0][0])} y2={sy(spec.yMax)} stroke={tone} strokeWidth="2.5" />)}
          </g>
          {pts.map((p, i) => (
            <g key={i} className="lineHandle" tabIndex={ro ? undefined : 0} role={ro ? undefined : "button"} onKeyDown={onKey(i)}
              aria-label={ro ? undefined : p ? t("Point {name} at {p}. Arrow keys move it.", { name: "AB"[i], p: pt(p) }) : t("Point {name}, not placed: press Space to place it. Arrow keys move it.", { name: "AB"[i] })}>
              {p && <>
                <circle cx={sx(p[0])} cy={sy(p[1])} r="8" fill={tone} stroke="var(--surface)" strokeWidth="2" />
                <text x={sx(p[0]) + 11} y={sy(p[1]) - 9} fontSize="12" fontWeight="700" fill="var(--ink-soft)">{"AB"[i]} {pt(p)}</text>
              </>}
              {!p && !ro && <rect x={4 + i * 22} y={4} width="18" height="18" rx="4" fill="none" stroke="var(--line-strong)" strokeDasharray="3 2" />}
            </g>
          ))}
        </svg>
      </div>
      {!ro && <p id={hintId} className="muted small plotHint">{t("Click or tap the grid to place point A, then B (drag either to move it). Or Tab to a point and use the arrow keys, or type the coordinates.")}{both ? ` ${t("Your line: {line}.", { line: yours })}` : ""}</p>}
      {marks && <p className="muted small plotHint">{marks.ok
        ? (yours ? t("Yours: {line}.", { line: yours }) : t("Yours: nothing drawn."))
        : (yours ? t("Yours: {line} · the right line (green): {right}.", { line: yours, right: plain(marks.m, marks.b) }) : t("Yours: nothing drawn · the right line (green): {right}.", { right: plain(marks.m, marks.b) }))}</p>}
      <div className="plotFields lineFields">
        {[0, 1].map((i) => (
          <span key={i} className="linePt">
            <strong>{"AB"[i]}</strong>
            <label>x = <input value={boxes[2 * i]} disabled={ro} inputMode="decimal" autoComplete="off" aria-label={t("Point {name} x", { name: "AB"[i] })} onChange={(e) => typed(2 * i, e.target.value)} /></label>
            <label>y = <input value={boxes[2 * i + 1]} disabled={ro} inputMode="decimal" autoComplete="off" aria-label={t("Point {name} y", { name: "AB"[i] })} onChange={(e) => typed(2 * i + 1, e.target.value)} /></label>
          </span>
        ))}
      </div>
    </div>
  );
}
