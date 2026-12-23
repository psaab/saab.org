"use client";
// Addition / multiplication table for youngsters (saab/additiontable.cgi,
// saab/multiplicationtable.cgi): every cell of the 0..n table is blank; fill
// them all in and check. Right cells turn blue and lock, wrong cells turn red
// and stay editable for corrections. Empty cells are never "right" (the
// original addition table counted an empty 0+0 as correct).
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "@/components/Link";
import { saveResult } from "@/lib/progress";
import ToyBox from "@/components/kid/Toys";
import { useT } from "@/lib/lang";
import { westernDigits } from "@/lib/i18n";
import { Buddy, ItemIcon, KidFinish, KidHero, kidStyle, useKid } from "@/components/kid/Kid";

const SIZES = [3, 4, 5, 6, 7, 8, 9, 10, 12]; // original 3-9 (default 3); capped at 12
type Mark = "right" | "wrong";

export default function TableQuiz({ mult }: { mult: boolean }) {
  const { t, tx } = useT();
  const [size, setSize] = useState(3);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [checks, setChecks] = useState(0);
  const tableRef = useRef<HTMLTableElement>(null);
  // The playful look (docs/KID.md): a right box collects one thing; fewer checks win a better sticker.
  const { quest, setOff, available } = useKid(mult ? "multiplication-table" : "addition-table");
  const sym = mult ? "×" : "+", name = mult ? "Multiplication" : "Addition", title = `${name} Table for Youngsters`;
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
      saveResult({ suite: mult ? "multiplication-table" : "addition-table", title, total, correct: firstRight, when: Date.now(), seed: size, kind: `0–${size}` });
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

  return (<main className={`wrap wrapNarrow${quest ? " kd" : ""}`} style={quest ? kidStyle(quest) : undefined}><Link href={quest ? "/?level=elementary" : "/"} className="crumb">{t("← All tests")}</Link><h1 className={quest ? "kdTitle" : undefined}>{t(title)}</h1>
    {quest && <KidHero quest={quest} goal={t(`Fill in all ${total} boxes: one ${quest.one} for every right box.`)} />}
    <div className="card">
      <p className="muted" style={{ marginTop: 0 }}>{tx("Fill in every box of the table, then press {button}.", { button: <strong>{t("Check my table")}</strong> })}{" "}
        {t("Each box is the row number {sym} the column number.", { sym })}</p>
      <h3 style={{ margin: "0 0 .2rem" }}>{t("Table size")}</h3>
      <div className="segmented" role="group" aria-label={t("Table size")}>
        {SIZES.map((n) => <button key={n} aria-pressed={size === n} onClick={() => reset(n)}><bdi dir="ltr">{`0–${n}`}</bdi></button>)}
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
                  onChange={(e) => { const v = westernDigits(e.target.value).replace(/[^\d]/g, ""); setVals((s) => ({ ...s, [k]: v }));
                    if (mk === "wrong") setMarks((s) => { const c = { ...s }; delete c[k]; return c; }); }}
                  onKeyDown={onKey} /></td>;
              })}</tr>))}</tbody>
        </table>
      </div>
      <div className="row">
        {!done && <button className={`primary${quest ? " startBtn" : ""}`} onClick={check}>{checks ? t("Check my corrections") : t("Check my table")}</button>}
        <button onClick={() => reset()}>{t("Start over")}</button>
        <Link className="btn" href="/">{t("All tests")}</Link>
      </div>
      <div role="status" aria-live="polite">
        {!checks && <p className="muted small">{t("{n} of {total} boxes filled in.", { n: filled, total })}</p>}
        {quest && checks > 0 && !done && <Buddy quest={quest} size={64} mood="kind" say={`${right} ${right === 1 ? quest.one : quest.many}\nso far! Fix the red boxes and we’ll get them all.`} />}
        {quest && checks > 0 && right > 0 && !done && <p className="kdHaul" aria-hidden="true">{Array.from({ length: Math.min(right, 40) }, (_, i) => <ItemIcon key={i} item={quest.item} size={22} />)}</p>}
        {quest && done && <KidFinish quest={quest} right={total} answered={total} counts tier={checks === 1 ? 3 : checks === 2 ? 2 : 1} />}
        {checks > 0 && !done && <p>{tx("You got {right} of {total} right.", { right: <strong>{right}</strong>, total: <strong>{total}</strong> })}{" "}
          {tx("The right answers have {blue} borders, the wrong ones {red} borders. Make your corrections and check again.", { blue: <span className="tqKeyRight">{t("blue")}</span>, red: <span className="tqKeyWrong">{t("red")}</span> })}</p>}
        {done && <><p className="ok">{checks > 1 ? t("Excellent, you got it right after {n} checks!", { n: checks }) : t("Excellent, you got it right the first time!")}</p>
          {!quest && <p className="tqSmileys" aria-label={t("{n} smiley faces", { n: size + 1 })}>{"😀".repeat(size + 1)}</p>}
          <div className="row"><button className="primary" onClick={() => reset(SIZES[Math.min(SIZES.indexOf(size) + 1, SIZES.length - 1)])}>{t("Try a bigger table")}</button></div></>}
      </div>
      {quest && !done && <div className="kdToyInline"><ToyBox toy={quest.toy} /></div>}
      {available && <p className="muted small" style={{ marginBottom: 0 }}><button type="button" className="link" onClick={() => setOff(!!quest)}>{quest ? t("Use the plain look on this device") : t("Switch to the playful look")}</button></p>}
    </div></main>);
}
