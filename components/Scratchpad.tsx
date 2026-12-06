"use client";
import { useCallback, useEffect, useRef, useState } from "react";

interface Stroke {
  tool: "pen" | "accent" | "erase";
  pts: Array<[number, number]>;
}

export default function Scratchpad({ resetKey }: { resetKey: string | number }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const drawingRef = useRef(false);
  const [tool, setTool] = useState<"pen" | "accent" | "erase">("pen");
  const [grid, setGrid] = useState(true);
  const [count, setCount] = useState(0);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const dark = document.documentElement.dataset.theme === "dark";
    const penColor = dark ? "#e2e8f0" : "#181c26";
    const accentColor = dark ? "#6b96ff" : "#2452d6";

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const s of strokesRef.current) {
      if (!s.pts.length) continue;
      ctx.save();
      if (s.tool === "erase") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineWidth = 18;
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = s.tool === "accent" ? accentColor : penColor;
        ctx.lineWidth = 2.4;
      }
      ctx.beginPath();
      ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      if (s.pts.length === 1) {
        ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1] + 0.1);
      } else {
        for (let i = 1; i < s.pts.length; i++) {
          ctx.lineTo(s.pts[i][0], s.pts[i][1]);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  const syncSize = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const rect = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const nextW = Math.max(1, Math.round(rect.width * dpr));
    const nextH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
      redraw();
    }
  }, [redraw]);

  useEffect(() => {
    syncSize();
    const ro = new ResizeObserver(() => syncSize());
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [syncSize]);

  // Clear automatically when moving to a fresh question
  useEffect(() => {
    strokesRef.current = [];
    setCount(0);
    redraw();
  }, [resetKey, redraw]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    strokesRef.current.push({ tool, pts: [point(e)] });
    setCount(strokesRef.current.length);
    redraw();
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const cur = strokesRef.current[strokesRef.current.length - 1];
    if (!cur) return;
    cur.pts.push(point(e));
    redraw();
  };

  const onUp = () => {
    drawingRef.current = false;
  };

  const undo = () => {
    if (!strokesRef.current.length) return;
    strokesRef.current.pop();
    setCount(strokesRef.current.length);
    redraw();
  };

  const clear = () => {
    strokesRef.current = [];
    setCount(0);
    redraw();
  };

  return (
    <aside className="scratchCard" aria-label="Scratchpad">
      <div className="scratchHead">
        <span className="scratchTitle">Scratchpad</span>
        <div className="scratchTools">
          <button type="button" aria-pressed={tool === "pen"} onClick={() => setTool("pen")}>Ink</button>
          <button type="button" aria-pressed={tool === "accent"} onClick={() => setTool("accent")}>Blue</button>
          <button type="button" aria-pressed={tool === "erase"} onClick={() => setTool("erase")}>Erase</button>
          <button type="button" aria-pressed={grid} onClick={() => setGrid((g) => !g)}>Grid</button>
          <button type="button" disabled={count === 0} onClick={undo}>Undo</button>
          <button type="button" disabled={count === 0} onClick={clear}>Clear</button>
        </div>
      </div>
      <div ref={stageRef} className={`scratchStage${grid ? " hasGrid" : ""}`}>
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Drawing scratchpad canvas"
        />
      </div>
      <div className="scratchFoot">
        <span>Draw with mouse, touch, or stylus</span>
        <span>Clears on next problem</span>
      </div>
    </aside>
  );
}
