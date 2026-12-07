"use client";
// Client-side SVG function plot — the modern replacement for the original
// Mathematica-rendered GIF graphs (904 files in calculusgif/). No server,
// no images: the curve is sampled and drawn as vector graphics.
import type { GraphSpec } from "@/lib/graph";
import { describeGraph, graphValue } from "@/lib/graph";
import { useId } from "react";
export type { GraphSpec };

export default function FunctionGraph({ spec }: { spec: GraphSpec }) {
  const W = 560, H = 330, pad = 34;
  const sx = (x: number) => pad + ((x - spec.xMin) / (spec.xMax - spec.xMin)) * (W - 2 * pad);
  const sy = (y: number) => H - pad - ((y - spec.yMin) / (spec.yMax - spec.yMin)) * (H - 2 * pad);
  const f = (x: number) => graphValue(spec, x);
  // Screen readers get the picture in words plus a table of values (P1-9).
  const { summary, rows } = describeGraph(spec);
  const tableId = useId();
  let d = "", pen = false;
  for (let i = 0; i <= 260; i++) {
    const x = spec.xMin + (i / 260) * (spec.xMax - spec.xMin), y = f(x);
    if (!Number.isFinite(y) || y < spec.yMin - 1 || y > spec.yMax + 1) { pen = false; continue; }
    d += `${pen ? "L" : "M"}${sx(x).toFixed(1)} ${sy(Math.max(spec.yMin, Math.min(spec.yMax, y))).toFixed(1)} `;
    pen = true;
  }
  const xt = [], yt = [];
  for (let x = Math.ceil(spec.xMin); x <= spec.xMax; x++) if (x !== 0) xt.push(x);
  for (let y = Math.ceil(spec.yMin); y <= spec.yMax; y++) if (y !== 0) yt.push(y);
  return (<>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} aria-describedby={rows.length ? tableId : undefined} style={{ width: "100%", maxWidth: 560, height: "auto", display: "block", margin: "0.6rem auto", background: "var(--surface)" }}>
      {xt.map((x) => <line key={"gx" + x} x1={sx(x)} y1={pad} x2={sx(x)} y2={H - pad} stroke="var(--field-border)" strokeWidth="0.5" />)}
      {yt.map((y) => <line key={"gy" + y} x1={pad} y1={sy(y)} x2={W - pad} y2={sy(y)} stroke="var(--field-border)" strokeWidth="0.5" />)}
      <line x1={pad} y1={sy(0)} x2={W - pad} y2={sy(0)} stroke="var(--ink-soft)" strokeWidth="1.2" />
      <line x1={sx(0)} y1={pad} x2={sx(0)} y2={H - pad} stroke="var(--ink-soft)" strokeWidth="1.2" />
      {xt.map((x) => <text key={"tx" + x} x={sx(x)} y={sy(0) + 16} fontSize="11" textAnchor="middle" fill="var(--muted)">{x}</text>)}
      {yt.map((y) => <text key={"ty" + y} x={sx(0) - 7} y={sy(y) + 4} fontSize="11" textAnchor="end" fill="var(--muted)">{y}</text>)}
      <text x={W - pad + 4} y={sy(0) + 4} fontSize="13" fontStyle="italic" fill="var(--ink)">x</text>
      <text x={sx(0) + 6} y={pad - 8} fontSize="13" fontStyle="italic" fill="var(--ink)">y</text>
      <path d={d} fill="none" stroke="#b5441c" strokeWidth="2.4" />
      {spec.markX !== undefined && Number.isFinite(f(spec.markX)) && (
        <circle cx={sx(spec.markX)} cy={sy(f(spec.markX))} r="4.5" fill="var(--accent)" stroke="var(--ink)" />)}
      {spec.point && <>
        {xt.map((x) => <line key={"hx" + x} x1={sx(x - 0.5)} y1={pad} x2={sx(x - 0.5)} y2={H - pad} stroke="var(--line)" strokeWidth="0.4" strokeDasharray="2 3" />)}
        {yt.map((y) => <line key={"hy" + y} x1={pad} y1={sy(y - 0.5)} x2={W - pad} y2={sy(y - 0.5)} stroke="var(--line)" strokeWidth="0.4" strokeDasharray="2 3" />)}
        <circle cx={sx(spec.point[0])} cy={sy(spec.point[1])} r="5.5" fill="#b5441c" stroke="var(--ink)" /></>}
    </svg>
    {rows.length > 0 && (
      <table id={tableId} className="srOnly">
        <caption>Values on the graph</caption>
        <thead><tr><th scope="col">x</th><th scope="col">y</th></tr></thead>
        <tbody>{rows.map(([x, y]) => <tr key={x}><td>{x}</td><td>{y}</td></tr>)}</tbody>
      </table>
    )}
  </>);
}
