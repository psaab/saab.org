"use client";
// A scratchpad beside the problem: draw with a mouse, a finger or a stylus (Apple Pencil).
// - One stroke at a time: a second finger never starts a stray line.
// - Palm rejection: while a pen is drawing, or for a moment after it lifts, touches are
//   ignored; a pen that lands while a touch stroke is going (the palm came first) replaces it.
// - Every sample counts (getCoalescedEvents: the Pencil reports up to 240 a second), the pen's
//   pressure sets the line width, and only the new piece of a stroke is drawn on each move
//   (the whole pad is repainted only on undo, clear, resize and theme changes).
// - The stage has touch-action: none (no scrolling, zooming or long-press menu while drawing).
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/lang";

type Tool = "pen" | "accent" | "erase";
type Pt = [x: number, y: number, w: number]; // w: line width at this point
interface Stroke { tool: Tool; pts: Pt[] }

const PALM_MS = 600; // touches are ignored this long after the pen lifts
// The drawing for the current problem outlives the pad: closing and reopening the scratchpad
// (or rotating the tablet) on the same problem keeps it; a new problem starts clean.
let kept: { key: string | number; strokes: Stroke[] } | null = null;

export default function Scratchpad({ resetKey }: { resetKey: string | number }) {
  const { t } = useT();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeRef = useRef<{ id: number; type: string } | null>(null); // the pointer drawing now
  const penUpAt = useRef(0), penDown = useRef(false);
  const [tool, setTool] = useState<Tool>("pen");
  const [grid, setGrid] = useState(true);
  const [count, setCount] = useState(0);

  const colors = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    return { pen: dark ? "#e2e8f0" : "#181c26", accent: dark ? "#6b96ff" : "#2452d6" };
  };
  const context = () => {
    const canvas = canvasRef.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return null;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    return ctx;
  };
  // Draw the part of a stroke from point `from` on (from = 0: a dot or the whole stroke).
  const paint = (ctx: CanvasRenderingContext2D, s: Stroke, from: number, c = colors()) => {
    ctx.globalCompositeOperation = s.tool === "erase" ? "destination-out" : "source-over";
    ctx.strokeStyle = ctx.fillStyle = s.tool === "accent" ? c.accent : c.pen;
    const p = s.pts;
    if (p.length === 1) { ctx.beginPath(); ctx.arc(p[0][0], p[0][1], p[0][2] / 2, 0, Math.PI * 2); ctx.fill(); return; }
    for (let i = Math.max(1, from); i < p.length; i++) {
      ctx.beginPath(); ctx.lineWidth = (p[i - 1][2] + p[i][2]) / 2;
      ctx.moveTo(p[i - 1][0], p[i - 1][1]); ctx.lineTo(p[i][0], p[i][1]); ctx.stroke();
    }
  };
  const redraw = useCallback(() => {
    const ctx = context(), canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const c = colors();
    for (const s of strokesRef.current) paint(ctx, s, 0, c);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const syncSize = useCallback(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(rect.width * dpr)), h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; redraw(); }
  }, [redraw]);

  useEffect(() => {
    syncSize();
    const ro = new ResizeObserver(() => syncSize());
    if (stageRef.current) ro.observe(stageRef.current);
    // Ink colors follow the theme.
    const mo = new MutationObserver(() => redraw());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [syncSize, redraw]);

  // A fresh problem gets a clean pad; the same problem gets its drawing back.
  useEffect(() => {
    if (kept?.key !== resetKey) kept = { key: resetKey, strokes: [] };
    strokesRef.current = kept.strokes; activeRef.current = null;
    setCount(kept.strokes.length); redraw();
  }, [resetKey, redraw]);

  const width = (e: PointerEvent, t: Tool) => {
    if (t === "erase") return 22;
    // Pens report pressure (0–1); mice report 0.5 while pressed, touches 0 or 1: use a fixed width.
    return e.pointerType === "pen" && e.pressure > 0 ? 1.3 + e.pressure * 2.6 : 2.4;
  };
  const at = (e: PointerEvent, rect: DOMRect, t: Tool): Pt => [e.clientX - rect.left, e.clientY - rect.top, width(e, t)];

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const type = e.pointerType;
    if (type === "touch" && (penDown.current || performance.now() - penUpAt.current < PALM_MS)) return; // a palm
    const active = activeRef.current;
    if (active) {
      // A pen landing while a touch stroke is going: the touch was the palm. Drop its stroke.
      if (type === "pen" && active.type === "touch") { strokesRef.current.pop(); redraw(); }
      else return; // one stroke at a time
    }
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Safari: the pointer is already gone */ }
    if (type === "pen") penDown.current = true;
    activeRef.current = { id: e.pointerId, type };
    const s: Stroke = { tool, pts: [at(e.nativeEvent, e.currentTarget.getBoundingClientRect(), tool)] };
    strokesRef.current.push(s);
    setCount(strokesRef.current.length);
    const ctx = context(); if (ctx) paint(ctx, s, 0);
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeRef.current?.id !== e.pointerId) return;
    const s = strokesRef.current[strokesRef.current.length - 1];
    if (!s) return;
    const rect = e.currentTarget.getBoundingClientRect(), from = s.pts.length;
    const evs = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of evs.length ? evs : [e.nativeEvent]) s.pts.push(at(ev, rect, s.tool));
    const ctx = context(); if (ctx) paint(ctx, s, from);
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "pen") { penDown.current = false; penUpAt.current = performance.now(); }
    if (activeRef.current?.id === e.pointerId) activeRef.current = null;
  };

  const undo = () => {
    if (!strokesRef.current.length) return;
    strokesRef.current.pop(); activeRef.current = null;
    setCount(strokesRef.current.length); redraw();
  };
  const clear = () => { strokesRef.current.length = 0; activeRef.current = null; setCount(0); redraw(); };

  return (
    <aside className="scratchCard" aria-label={t("Scratchpad")}>
      <div className="scratchHead">
        <span className="scratchTitle">{t("Scratchpad")}</span>
        <div className="scratchTools">
          <button type="button" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}>{t("Ink")}</button>
          <button type="button" aria-pressed={tool === "accent"} onClick={() => setTool("accent")}>{t("Blue")}</button>
          <button type="button" aria-pressed={tool === "erase"} onClick={() => setTool("erase")}>{t("Erase")}</button>
          <button type="button" aria-pressed={grid} onClick={() => setGrid((g) => !g)}>{t("Grid")}</button>
          <button type="button" disabled={count === 0} onClick={undo}>{t("Undo")}</button>
          <button type="button" disabled={count === 0} onClick={clear}>{t("Clear")}</button>
        </div>
      </div>
      <div ref={stageRef} className={`scratchStage${grid ? " hasGrid" : ""}${tool === "erase" ? " erasing" : ""}`}>
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onLostPointerCapture={onUp}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={t("Drawing scratchpad canvas")}
        />
      </div>
      <div className="scratchFoot">
        <span className="scratchHow">{t("Draw with a finger, a pencil or the mouse")}</span>
        <span>{t("Clears on next problem")}</span>
      </div>
    </aside>
  );
}
