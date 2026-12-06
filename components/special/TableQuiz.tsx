"use client";
// Addition / multiplication table for youngsters (saab/additiontable.cgi,
// saab/multiplicationtable.cgi): every cell of the 0..n table is blank; fill
// them all in and check. Right cells turn blue and lock, wrong cells turn red
// and stay editable for corrections. Empty cells are never "right" (the
// original addition table counted an empty 0+0 as correct).
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { saveResult } from "@/lib/progress";

const SIZES = [3, 4, 5, 6, 7, 8, 9, 10, 12]; // original 3-9 (default 3); capped at 12
type Mark = "right" | "wrong";

export default function TableQuiz({ mult }: { mult: boolean }) {
  const [size, setSize] = useState(3);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [checks, setChecks] = useState(0);
  const tableRef = useRef<HTMLTableElement>(null);
  const sym = mult ? "×" : "+", name = mult ? "Multiplication" : "Addition";
  const cells = useMemo(() => Array.from({ length: (size + 1) ** 2 }, (_, k) => [Math.floor(k / (size + 1)), k % (size + 1)] as const), [size]);
  const ans = (a: number, b: number) => (mult ? a * b : a + b);
  const key = (a: number, b: number) => `${a},${b}`;
  const total = cells.length;
  const right = cells.filter(([a, b]) => marks[key(a, b)] === "right").length;
  const filled = cells.filter(([a, b]) => (vals[key(a, b)] ?? "").trim() !== "").length;
  const done = checks > 0 && right === total;

  const reset = (n = size) => { setSize(n); setVals({}); setMarks({}); setChecks(0); };
  const check = () => {
    const m: Record<string, Mark> = {};
    for (const [a, b] of cells) {
      const v = (vals[key(a, b)] ?? "").trim();
      m[key(a, b)] = /^\d+$/.test(v) && +v === ans(a, b) ? "right" : "wrong";
    }
    setMarks(m); setChecks((c) => c + 1);
    if (checks === 0) {
      const firstRight = cells.filter(([a, b]) => m[key(a, b)] === "right").length;
      saveResult({ suite: mult ? "multiplication-table" : "addition-table", title: `${name} Table for Youngsters`, total, correct: firstRight, when: Date.now(), seed: size, kind: `0–${size}` });
    }
    // focus the first cell that still needs work
    setTimeout(() => tableRef.current?.querySelector<HTMLInputElement>("input.tqWrong")?.focus(), 0);
  };
  // Enter moves to the next cell (row by row), like filling in on paper.
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const inputs = tableRef.current?.querySelectorAll<HTMLInputElement>("input:not([readonly])");
    if (!inputs) return;
    const list = [...inputs], cur = list.indexOf(e.currentTarget);
    if (cur >= 0 && cur + 1 < list.length) list[cur + 1].focus(); else check();
  };

  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb">← All tests</Link><h1>{name} Table for Youngsters</h1>
    <div className="card">
      <p className="muted" style={{ marginTop: 0 }}>Fill in every box of the {name.toLowerCase()} table, then press <strong>Check my table</strong>.
        Each box is the row number {sym} the column number.</p>
      <h3 style={{ margin: "0 0 .2rem" }}>Table size</h3>
      <div className="segmented" role="group" aria-label="Table size">
        {SIZES.map((n) => <button key={n} aria-pressed={size === n} onClick={() => reset(n)}>{`0–${n}`}</button>)}
      </div>
      <div className="tqScroll">
        <table className="tq" ref={tableRef}>
          <thead><tr><th scope="col" className="tqCorner">{sym}</th>
            {Array.from({ length: size + 1 }, (_, b) => <th key={b} scope="col">{b}</th>)}</tr></thead>
          <tbody>{Array.from({ length: size + 1 }, (_, a) => (
            <tr key={a}><th scope="row">{a}</th>
              {Array.from({ length: size + 1 }, (_, b) => {
                const k = key(a, b), mk = marks[k], locked = mk === "right";
                return <td key={b}><input
                  className={mk === "right" ? "tqRight" : mk === "wrong" ? "tqWrong" : undefined}
                  aria-label={`${a} ${sym} ${b}`} aria-invalid={mk === "wrong" || undefined}
                  value={vals[k] ?? ""} readOnly={locked} inputMode="numeric" autoComplete="off" maxLength={4}
                  onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, ""); setVals((s) => ({ ...s, [k]: v }));
                    if (mk === "wrong") setMarks((s) => { const c = { ...s }; delete c[k]; return c; }); }}
                  onKeyDown={onKey} /></td>;
              })}</tr>))}</tbody>
        </table>
      </div>
      <div className="row">
        {!done && <button className="primary" onClick={check}>{checks ? "Check my corrections" : "Check my table"}</button>}
        <button onClick={() => reset()}>Start over</button>
        <Link className="btn" href="/">All tests</Link>
      </div>
      <div role="status" aria-live="polite">
        {!checks && <p className="muted small">{filled} of {total} boxes filled in.</p>}
        {checks > 0 && !done && <p>You got <strong>{right}</strong> of <strong>{total}</strong> right ({Math.round(right / total * 100)}%).
          The right answers have <span className="tqKeyRight">blue</span> borders, the wrong ones <span className="tqKeyWrong">red</span> borders. Make your corrections and check again.</p>}
        {done && <><p className="ok">Excellent, you got it right{checks > 1 ? ` after ${checks} checks` : " the first time"}!</p>
          <p className="tqSmileys" aria-label={`${size + 1} smiley faces`}>{"😀".repeat(size + 1)}</p>
          <div className="row"><button className="primary" onClick={() => reset(SIZES[Math.min(SIZES.indexOf(size) + 1, SIZES.length - 1)])}>Try a bigger table</button></div></>}
      </div>
    </div></main>);
}
