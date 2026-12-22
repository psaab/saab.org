"use client";
// Place-the-point answers (P2-1): click or tap the grid to put the point
// (snapped to the grid), drag it, nudge it with the arrow keys when the grid
// has focus, or type x and y in the two boxes — every way gives the same
// answer (WCAG 2.5.7: no pointer-only interaction). With `marks` the grid is
// read-only and shows the learner's point next to the right one.
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { GraphSpec } from "@/lib/graph";
import { describeGraph } from "@/lib/graph";
import { GraphLayers, GH, GW, graphScale, svgPoint } from "@/components/FunctionGraph";
import { useT } from "@/lib/lang";

const fmt = (v: number) => String(Math.round(v * 100) / 100).replace(/^-/, "−");
const pt = (p: [number, number]) => `(${fmt(p[0])}, ${fmt(p[1])})`;
const parseNum = (s: string) => {
  const t = s.trim().replace(/−/g, "-").replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
};

export default function PlotInput({ spec, value, onChange, marks, step = 1 }: {
  spec: GraphSpec; value?: [number, number] | null; onChange?: (p: [number, number]) => void;
  marks?: { right: [number, number]; ok: boolean }; step?: number;
}) {
  const { t, lang } = useT();
  // The graph in words (lib/graph.ts), sentence by sentence in the page's language.
  const said = (s: string) => (lang === "en" ? s : s.split(/(?<=[.!?]) /).map((x) => t(x)).join(" "));
  const { sx, sy, ix, iy } = graphScale(spec);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const ro = !onChange || !!marks;
  const [fx, setFx] = useState(value ? String(value[0]) : ""), [fy, setFy] = useState(value ? String(value[1]) : "");
  const xId = useId(), hintId = useId();
  // Keep the boxes in step with points placed on the grid (but not while typing a partial number).
  useEffect(() => {
    if (!value) return;
    if (parseNum(fx) !== value[0]) setFx(String(value[0]));
    if (parseNum(fy) !== value[1]) setFy(String(value[1]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.[0], value?.[1]]);

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const snap = (v: number) => Math.round(v / step) * step;
  const place = (x: number, y: number) => {
    if (ro) return;
    onChange!([clamp(snap(x), Math.ceil(spec.xMin / step) * step, Math.floor(spec.xMax / step) * step),
      clamp(snap(y), Math.ceil(spec.yMin / step) * step, Math.floor(spec.yMax / step) * step)]);
  };
  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    if (ro || !svgRef.current) return;
    if (e.type === "pointerdown") { dragging.current = true; svgRef.current.setPointerCapture?.(e.pointerId); }
    else if (!dragging.current) return;
    const [px, py] = svgPoint(svgRef.current, e.clientX, e.clientY);
    place(ix(px), iy(py));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (ro) return;
    const [x, y] = value ?? [0, 0];
    const k = e.shiftKey ? 5 * step : step;
    const moves: Record<string, [number, number]> = { ArrowRight: [x + k, y], ArrowLeft: [x - k, y], ArrowUp: [x, y + k], ArrowDown: [x, y - k] };
    const to = moves[e.key] ?? (e.key === " " && !value ? [0, 0] as [number, number] : null);
    if (!to) return;
    e.preventDefault(); e.stopPropagation();
    place(to[0], to[1]);
  };
  const typed = (nx: string, ny: string) => {
    setFx(nx); setFy(ny);
    const x = parseNum(nx), y = parseNum(ny);
    if (!ro && x !== null && y !== null) onChange!([x, y]);
  };

  const mine = value ?? null;
  const label = ro
    ? `${said(describeGraph(spec).summary)} ${mine ? t("Your point: {p}.", { p: pt(mine) }) : t("No point placed.")}${marks ? ` ${t("The right point: {p}.", { p: pt(marks.right) })}` : ""}`
    : `${t("Coordinate grid for placing a point.")} ${mine ? t("Your point is at {p}.", { p: pt(mine) }) : t("No point placed yet.")}`;
  return (
    <div className={`plotInput${ro ? " isRead" : ""}`}>
      <div className="plotStage" tabIndex={ro ? undefined : 0} role={ro ? undefined : "group"} onKeyDown={onKey}
        aria-label={ro ? undefined : t("Place the point")} aria-describedby={ro ? undefined : hintId}>
        <svg ref={svgRef} viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label={label}
          onPointerDown={onPointer} onPointerMove={onPointer} onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
          style={{ width: "100%", maxWidth: 560, height: "auto", display: "block", margin: "0.6rem auto", background: "var(--surface)", touchAction: ro ? "auto" : "none", cursor: ro ? "default" : "crosshair" }}>
          <GraphLayers spec={spec} />
          {marks && (marks.ok ? null : <g>
            <circle cx={sx(marks.right[0])} cy={sy(marks.right[1])} r="9" fill="none" stroke="var(--good)" strokeWidth="3" />
            <text x={sx(marks.right[0]) + 12} y={sy(marks.right[1]) - 10} fontSize="13" fontWeight="700" fill="var(--good)">{pt(marks.right)}</text>
          </g>)}
          {mine && mine[0] >= spec.xMin && mine[0] <= spec.xMax && mine[1] >= spec.yMin && mine[1] <= spec.yMax && <g>
            <line x1={sx(mine[0])} y1={sy(0)} x2={sx(mine[0])} y2={sy(mine[1])} stroke="var(--primary)" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={sx(0)} y1={sy(mine[1])} x2={sx(mine[0])} y2={sy(mine[1])} stroke="var(--primary)" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={sx(mine[0])} cy={sy(mine[1])} r="7" fill={marks ? (marks.ok ? "var(--good)" : "var(--bad)") : "var(--primary)"} stroke="var(--surface)" strokeWidth="2" />
            <text x={sx(mine[0]) + 10} y={sy(mine[1]) + 18} fontSize="12" fill="var(--ink-soft)">{pt(mine)}</text>
          </g>}
        </svg>
      </div>
      {!ro && <p id={hintId} className="muted small plotHint">{t("Click or tap the grid to place the point (drag to move it), use the arrow keys when the grid is focused, or type the coordinates.")}</p>}
      <div className="plotFields">
        <label htmlFor={xId}>x =</label>
        <input id={xId} value={fx} disabled={ro} inputMode="decimal" autoComplete="off" aria-label={t("x coordinate")}
          onChange={(e) => typed(e.target.value, fy)} />
        <label>y = <input value={fy} disabled={ro} inputMode="decimal" autoComplete="off" aria-label={t("y coordinate")}
          onChange={(e) => typed(fx, e.target.value)} /></label>
      </div>
    </div>
  );
}
