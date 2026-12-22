"use client";
// A match-pairs board (the maths online puzzles): each left tile gets a
// partner from the tray. Drag a tile onto its partner, or click one tile and
// then the other (works with touch and keyboard: tiles are buttons). A
// placed tile can be moved to another row, dragged back to the tray, or
// removed with its ✕ button. Without onChange the board is read-only (results).
import { useState, type DragEvent } from "react";
import MathText from "@/components/MathText";
import { useT } from "@/lib/lang";

export type Pairs = (number | null)[];
type Sel = { side: "L" | "R"; i: number } | null;

export default function PairBoard({ board, html, pairs: given, onChange, marks }: {
  board: { left: string[]; right: string[]; match: number[]; why?: string[] }; // why: shown under each wrong row after checking
  html?: boolean;
  pairs: Pairs;
  onChange?: (p: Pairs) => void;   // absent: read-only
  marks?: boolean[];               // after checking: which pairs are right (shows the correct partner of wrong ones)
}) {
  const { t } = useT();
  const [sel, setSel] = useState<Sel>(null);
  const pairs = board.left.map((_, i) => given[i] ?? null);
  const live = !!onChange && !marks;
  const T = (text: string) => <MathText text={text} html={html} />;
  const placed = new Set(pairs.filter((j): j is number => j != null));
  const tray = board.right.map((_, j) => j).filter((j) => !placed.has(j));

  const assign = (i: number, j: number | null) => {
    if (!onChange) return;
    const next = pairs.map((x) => (x === j ? null : x));
    next[i] = j;
    onChange(next); setSel(null);
  };
  const clickLeft = (i: number) => {
    if (sel?.side === "R") return assign(i, sel.i);
    setSel(sel?.side === "L" && sel.i === i ? null : { side: "L", i });
  };
  const clickRight = (j: number) => {
    if (sel?.side === "L") return assign(sel.i, j);
    setSel(sel?.side === "R" && sel.i === j ? null : { side: "R", i: j });
  };
  // A placed tile: with a right tile selected, swap it in; otherwise pick it up to move it.
  const clickPlaced = (i: number) => {
    if (sel?.side === "R") return assign(i, sel.i);
    if (sel?.side === "L") return assign(sel.i, pairs[i]);
    clickRight(pairs[i]!);
  };

  const drag = (side: "L" | "R", i: number) => (e: DragEvent) => { e.dataTransfer.setData("text/plain", `${side}:${i}`); e.dataTransfer.effectAllowed = "move"; };
  const got = (e: DragEvent) => { const [s, k] = e.dataTransfer.getData("text/plain").split(":"); return { side: s, i: Number(k) }; };
  const over = (e: DragEvent) => { if (live) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } };
  const dropOnRow = (i: number) => (e: DragEvent) => { e.preventDefault(); const d = got(e); if (live && d.side === "R") assign(i, d.i); };
  const dropOnTrayTile = (j: number) => (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); const d = got(e); if (!live) return; if (d.side === "L") assign(d.i, j); else unplace(d.i); };
  const dropOnTray = (e: DragEvent) => { e.preventDefault(); const d = got(e); if (live && d.side === "R") unplace(d.i); };
  const unplace = (j: number) => { const i = pairs.indexOf(j); if (i >= 0) assign(i, null); };

  const isSel = (side: "L" | "R", i: number) => sel?.side === side && sel.i === i;
  const selText = sel ? (sel.side === "L" ? t("Tile selected — now click its partner in the tray.") : t("Tile selected — now click the row it belongs to.")) : "";

  return (
    <div className="board">
      <div className="boardRows">
        {board.left.map((l, i) => {
          const j = pairs[i], mark = marks ? (marks[i] ? " right" : " wrong") : "";
          return (
            <div key={i} className={`boardRow${mark}`} onDragOver={over} onDrop={dropOnRow(i)}>
              {live
                ? <button type="button" className={`ptile${isSel("L", i) ? " sel" : ""}${j != null ? " paired" : ""}`} aria-pressed={isSel("L", i)}
                    draggable onDragStart={drag("L", i)} onClick={() => clickLeft(i)}>{T(l)}</button>
                : <div className="ptile">{T(l)}</div>}
              <span className="boardArrow" aria-hidden>↔</span>
              <div className="slot">
                {j != null
                  ? live
                    ? <><button type="button" className={`ptile placed${isSel("R", j) ? " sel" : ""}`} aria-pressed={isSel("R", j)} draggable onDragStart={drag("R", j)}
                        onClick={() => clickPlaced(i)}>{T(board.right[j])}</button>
                      <button type="button" className="unpair" onClick={() => assign(i, null)} aria-label={t("Remove the partner of tile {n}", { n: i + 1 })} title={t("Put back")}>✕</button></>
                    : <div className={`ptile placed${mark}`}>{T(board.right[j])}</div>
                  : live
                    ? <button type="button" className={`ptile empty${sel ? " target" : ""}`} onClick={() => clickLeft(i)} aria-label={t("Empty place for the partner of tile {n}", { n: i + 1 })}>{sel?.side === "R" ? t("Put it here") : t("Drop its partner here")}</button>
                    : <div className="ptile empty">{t("(not paired)")}</div>}
                {marks && !marks[i] && <div className="partner"><span className="ok">{t("Partner:")}</span> {T(board.right[board.match[i]])}</div>}
              </div>
              {marks && <span className={marks[i] ? "ok boardMark" : "bad boardMark"} aria-label={marks[i] ? t("right") : t("wrong")}>{marks[i] ? "✓" : "✗"}</span>}
              {marks && !marks[i] && board.why?.[i] && <div className="pairWhy"><span className="muted">{t("Why:")}</span> {T(board.why[i])}</div>}
            </div>);
        })}
      </div>
      {live && <div className="tray" onDragOver={over} onDrop={dropOnTray} aria-label={t("Tiles to place")}>
        <h3>{t("Tiles to place")}</h3>
        {tray.length ? <div className="trayTiles">{tray.map((j) =>
          <button key={j} type="button" className={`ptile${isSel("R", j) ? " sel" : ""}`} aria-pressed={isSel("R", j)} draggable onDragStart={drag("R", j)}
            onDragOver={over} onDrop={dropOnTrayTile(j)} onClick={() => clickRight(j)}>{T(board.right[j])}</button>)}</div>
          : <p className="muted small">{t("Every tile is placed — check your answer, or move tiles to change pairs.")}</p>}
        <p className="muted small" role="status" aria-live="polite">{selText}</p>
      </div>}
    </div>);
}
