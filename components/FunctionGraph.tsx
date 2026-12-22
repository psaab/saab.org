"use client";
// Client-side SVG function plot — the modern replacement for the original
// Mathematica-rendered GIF graphs (904 files in calculusgif/). No server,
// no images: the curve is sampled and drawn as vector graphics.
//
// P2-1: the graph can be explored. Hover, tap or drag along it — or focus it
// and use the arrow keys (Shift for bigger steps) — to trace the curve with
// an (x, f(x)) readout, announced to screen readers. `sliders` adds a and b
// sliders (lines, parabolas, …) so a worked solution can be played with.
// A bare grid (fn "none", e.g. "read off the point") has no trace: pointer
// coordinates there would hand over the answer. components/PlotInput reuses
// the drawing (GraphLayers, graphScale) for place-the-point answers.
import type { GraphSpec } from "@/lib/graph";
import { describeGraph, graphValue } from "@/lib/graph";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useT } from "@/lib/lang";
export type { GraphSpec };

export const GW = 560, GH = 330, GPAD = 34;
/** Data ↔ SVG coordinates for a spec (viewBox 0 0 GW GH). */
export function graphScale(spec: GraphSpec) {
  const sx = (x: number) => GPAD + ((x - spec.xMin) / (spec.xMax - spec.xMin)) * (GW - 2 * GPAD);
  const sy = (y: number) => GH - GPAD - ((y - spec.yMin) / (spec.yMax - spec.yMin)) * (GH - 2 * GPAD);
  const ix = (px: number) => spec.xMin + ((px - GPAD) / (GW - 2 * GPAD)) * (spec.xMax - spec.xMin);
  const iy = (py: number) => spec.yMin + ((GH - GPAD - py) / (GH - 2 * GPAD)) * (spec.yMax - spec.yMin);
  return { sx, sy, ix, iy };
}
/** A pointer event's position in viewBox units. */
export function svgPoint(svg: SVGSVGElement, clientX: number, clientY: number): [number, number] {
  const r = svg.getBoundingClientRect();
  return [((clientX - r.left) / r.width) * GW, ((clientY - r.top) / r.height) * GH];
}
const fmt = (v: number) => {
  const s = String(Math.round(v * 100) / 100);
  return s === "-0" ? "0" : s.replace("-", "−");
};
/** Tick step for a window: whole numbers, thinned out on a wide window. */
const tickStep = (span: number) => (span <= 16 ? 1 : span <= 32 ? 2 : 5);

/** Grid, axes, labels, the curve and any marked points (no interaction). */
export function GraphLayers({ spec }: { spec: GraphSpec }) {
  const { sx, sy } = graphScale(spec);
  const f = (x: number) => graphValue(spec, x);
  let d = "", pen = false;
  if (spec.fn !== "none") for (let i = 0; i <= 260; i++) {
    const x = spec.xMin + (i / 260) * (spec.xMax - spec.xMin), y = f(x);
    if (!Number.isFinite(y) || y < spec.yMin - 1 || y > spec.yMax + 1) { pen = false; continue; }
    d += `${pen ? "L" : "M"}${sx(x).toFixed(1)} ${sy(Math.max(spec.yMin, Math.min(spec.yMax, y))).toFixed(1)} `;
    pen = true;
  }
  const xs = tickStep(spec.xMax - spec.xMin), ys = tickStep(spec.yMax - spec.yMin);
  const xt: number[] = [], yt: number[] = [], xg: number[] = [], yg: number[] = [];
  for (let x = Math.ceil(spec.xMin); x <= spec.xMax; x++) if (x !== 0) { xg.push(x); if (x % xs === 0) xt.push(x); }
  for (let y = Math.ceil(spec.yMin); y <= spec.yMax; y++) if (y !== 0) { yg.push(y); if (y % ys === 0) yt.push(y); }
  return (
    <g>
      {xg.map((x) => <line key={"gx" + x} x1={sx(x)} y1={GPAD} x2={sx(x)} y2={GH - GPAD} stroke="var(--field-border)" strokeWidth="0.5" />)}
      {yg.map((y) => <line key={"gy" + y} x1={GPAD} y1={sy(y)} x2={GW - GPAD} y2={sy(y)} stroke="var(--field-border)" strokeWidth="0.5" />)}
      <line x1={GPAD} y1={sy(0)} x2={GW - GPAD} y2={sy(0)} stroke="var(--ink-soft)" strokeWidth="1.2" />
      <line x1={sx(0)} y1={GPAD} x2={sx(0)} y2={GH - GPAD} stroke="var(--ink-soft)" strokeWidth="1.2" />
      {xt.map((x) => <text key={"tx" + x} x={sx(x)} y={sy(0) + 16} fontSize="11" textAnchor="middle" fill="var(--muted)">{x}</text>)}
      {yt.map((y) => <text key={"ty" + y} x={sx(0) - 7} y={sy(y) + 4} fontSize="11" textAnchor="end" fill="var(--muted)">{y}</text>)}
      <text x={GW - GPAD + 4} y={sy(0) + 4} fontSize="13" fontStyle="italic" fill="var(--ink)">x</text>
      <text x={sx(0) + 6} y={GPAD - 8} fontSize="13" fontStyle="italic" fill="var(--ink)">y</text>
      {d && <path d={d} fill="none" stroke="#b5441c" strokeWidth="2.4" />}
      {spec.markX !== undefined && Number.isFinite(f(spec.markX)) && (
        <circle cx={sx(spec.markX)} cy={sy(f(spec.markX))} r="4.5" fill="var(--accent)" stroke="var(--ink)" />)}
      {spec.point && <>
        {xg.map((x) => <line key={"hx" + x} x1={sx(x - 0.5)} y1={GPAD} x2={sx(x - 0.5)} y2={GH - GPAD} stroke="var(--line)" strokeWidth="0.4" strokeDasharray="2 3" />)}
        {yg.map((y) => <line key={"hy" + y} x1={GPAD} y1={sy(y - 0.5)} x2={GW - GPAD} y2={sy(y - 0.5)} stroke="var(--line)" strokeWidth="0.4" strokeDasharray="2 3" />)}
        <circle cx={sx(spec.point[0])} cy={sy(spec.point[1])} r="5.5" fill="#b5441c" stroke="var(--ink)" /></>}
    </g>
  );
}

/** The screen-reader text for a graph: summary (as the svg label) plus a hidden table of values. */
function ValuesTable({ id, rows }: { id: string; rows: [number, number][] }) {
  const { t } = useT();
  if (!rows.length) return null;
  return (
    <table id={id} className="srOnly">
      <caption>{t("Values on the graph")}</caption>
      <thead><tr><th scope="col">x</th><th scope="col">y</th></tr></thead>
      <tbody>{rows.map(([x, y]) => <tr key={x}><td>{x}</td><td>{y}</td></tr>)}</tbody>
    </table>
  );
}

/** a and b ranges for the sliders, by family (what the parameters mean). */
const SLIDE: Partial<Record<GraphSpec["fn"], { a?: string; b?: string }>> = {
  line: { a: "slope", b: "y-intercept" }, x2: { a: "stretch", b: "vertical shift" }, x3: { a: "stretch" }, piece: { a: "step at x", b: "lower level" },
};

export default function FunctionGraph({ spec: given, trace = true, sliders = false, children }: {
  spec: GraphSpec; trace?: boolean; sliders?: boolean; children?: ReactNode;
}) {
  const { t, lang } = useT(); // (tx below is the traced x, not the translator's)
  // The graph in words (lib/graph.ts), sentence by sentence in the page's language.
  const inWords = (s: string) => (lang === "en" ? s : s.split(/(?<=[.!?]) /).map((x) => t(x)).join(" "));
  const [a, setA] = useState(given.a ?? 1), [b, setB] = useState(given.b ?? 0);
  useEffect(() => { setA(given.a ?? 1); setB(given.b ?? 0); }, [given]);
  const spec: GraphSpec = sliders ? { ...given, a, b } : given;
  const { sx, sy, ix } = graphScale(spec);
  // Screen readers get the picture in words plus a table of values (P1-9).
  const { summary, rows } = describeGraph(spec);
  const tableId = useId(), hintId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const canTrace = trace && spec.fn !== "none";
  const [tx, setTx] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const lastSaid = useRef(0), sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ty = tx === null ? NaN : graphValue(spec, tx);
  const span = spec.xMax - spec.xMin;
  const fine = span <= 8 ? 0.1 : span <= 20 ? 0.25 : 0.5;
  const clampX = (x: number) => Math.min(spec.xMax, Math.max(spec.xMin, x));
  const readout = tx === null ? "" : Number.isFinite(ty) ? `(${fmt(tx)}, ${fmt(ty)})` : t("({x}, undefined)", { x: fmt(tx) });

  // Announce the traced point, at most every 400 ms (the last position always gets said).
  useEffect(() => {
    if (!readout) return;
    const text = Number.isFinite(ty) ? t("x {x}, y {y}", { x: fmt(tx!), y: fmt(ty) }) : t("x {x}, y undefined", { x: fmt(tx!) });
    const wait = Math.max(0, 400 - (Date.now() - lastSaid.current));
    if (sayTimer.current) clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => { lastSaid.current = Date.now(); setSaid(text); }, wait);
    return () => { if (sayTimer.current) clearTimeout(sayTimer.current); };
  }, [readout, tx, ty, t]);

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    if (!canTrace || !svgRef.current) return;
    if (e.type === "pointermove" && e.pointerType !== "mouse" && e.buttons === 0) return;
    const [px] = svgPoint(svgRef.current, e.clientX, e.clientY);
    setTx(clampX(Math.round(ix(px) / fine) * fine));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!canTrace) return;
    const step = e.shiftKey ? fine * 10 : fine;
    let nx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") nx = (tx ?? (spec.xMin <= 0 && spec.xMax >= 0 ? 0 : spec.xMin)) + step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") nx = (tx ?? (spec.xMin <= 0 && spec.xMax >= 0 ? 0 : spec.xMin)) - step;
    else if (e.key === "Home") nx = spec.xMin;
    else if (e.key === "End") nx = spec.xMax;
    else if (e.key === "Escape") { setTx(null); return; }
    if (nx === null) return;
    e.preventDefault(); e.stopPropagation();
    setTx(clampX(Math.round(nx / fine) * fine));
  };
  const showDot = tx !== null && Number.isFinite(ty) && ty >= spec.yMin && ty <= spec.yMax;

  const svg = (
    <svg ref={svgRef} viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label={inWords(summary)} aria-describedby={rows.length ? tableId : undefined}
      className={canTrace ? "graphSvg traceable" : "graphSvg"}
      onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={(e) => { if (e.pointerType === "mouse") setTx(null); }}
      style={{ width: "100%", maxWidth: 560, height: "auto", display: "block", margin: "0.6rem auto", background: "var(--surface)" }}>
      <GraphLayers spec={spec} />
      {children}
      {tx !== null && canTrace && <g className="noprint" aria-hidden="true">
        <line x1={sx(tx)} y1={GPAD} x2={sx(tx)} y2={GH - GPAD} stroke="var(--primary)" strokeWidth="0.8" strokeDasharray="3 3" />
        {showDot && <circle cx={sx(tx)} cy={sy(ty)} r="5" fill="var(--primary)" stroke="var(--surface)" strokeWidth="1.5" />}
        <rect x={GW - GPAD - 128} y={GPAD - 26} width="128" height="22" rx="5" fill="var(--surface)" stroke="var(--line)" />
        <text x={GW - GPAD - 64} y={GPAD - 11} fontSize="13" textAnchor="middle" fill="var(--ink)">{readout}</text>
      </g>}
    </svg>
  );

  const slide = SLIDE[given.fn];
  return (<>
    {canTrace ? (
      <div className="graphExplore" tabIndex={0} role="group" onKeyDown={onKey}
        aria-label={t("Graph explorer")} aria-describedby={hintId}>
        {svg}
        <p id={hintId} className="graphHint muted small noprint">{t("Hover or drag along the curve to trace it — or focus the graph and use the arrow keys (Shift for bigger steps).")}</p>
        <p className="srOnly" aria-live="polite">{said}</p>
      </div>
    ) : svg}
    {sliders && slide && (
      <div className="graphSliders noprint">
        {slide.a && <label>a = {fmt(a)} <span className="muted small">({t(slide.a)})</span>
          <input type="range" min={-5} max={5} step={0.5} value={a} onChange={(e) => setA(Number(e.target.value))} aria-valuetext={t("a equals {v}", { v: fmt(a) })} /></label>}
        {slide.b && <label>b = {fmt(b)} <span className="muted small">({t(slide.b)})</span>
          <input type="range" min={-5} max={5} step={0.5} value={b} onChange={(e) => setB(Number(e.target.value))} aria-valuetext={t("b equals {v}", { v: fmt(b) })} /></label>}
        {(a !== (given.a ?? 1) || b !== (given.b ?? 0)) && <button type="button" className="link" onClick={() => { setA(given.a ?? 1); setB(given.b ?? 0); }}>{t("Reset")}</button>}
      </div>
    )}
    <ValuesTable id={tableId} rows={rows} />
  </>);
}
