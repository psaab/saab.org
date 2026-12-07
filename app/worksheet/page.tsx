"use client";
// Worksheet generator (saab/worksheet.cgi + mylibworksheet.cgi): one
// operation per sheet, digits chosen for each number, done online (scored
// once) or printed with the answer key on its own page. Seeded: the sheet
// number and options in the address bar always give the same sheet.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { makeWorksheet, WS_OPS, type WsProblem } from "@/lib/tools";
import { saveResult } from "@/lib/progress";

const DIGITS = [1, 2, 3, 4], COUNTS = [5, 10, 15, 20];
type Mode = "online" | "print";
const newSeed = () => 1 + Math.floor(Math.random() * 999_999);

function Stacked({ p, i, children }: { p: WsProblem; i: number; children?: ReactNode }) {
  return <div className="wsProb"><span className="wsNum">{i + 1}.</span>
    <div className="wsStack"><div>{p.a}</div><div><span className="wsOp">{p.op === "-" ? "−" : p.op}</span>{p.b}</div><div className="wsBar" /></div>
    {children}</div>;
}

export default function Worksheet() {
  const [d1, setD1] = useState(2), [d2, setD2] = useState(2), [op, setOp] = useState(0), [count, setCount] = useState(10);
  const [seed, setSeed] = useState<number | null>(null), [seedText, setSeedText] = useState("");
  const [sheet, setSheet] = useState<{ ps: WsProblem[]; mode: Mode; seed: number; d1: number; d2: number; op: number } | null>(null);
  const [given, setGiven] = useState<string[]>([]), [submitted, setSubmitted] = useState(false);
  const [withKey, setWithKey] = useState(true), [showKey, setShowKey] = useState(false);
  const [blankWarn, setBlankWarn] = useState<number[] | null>(null), [editing, setEditing] = useState(true);
  const sheetRef = useRef<HTMLDivElement>(null), scoreRef = useRef<HTMLDivElement>(null);
  const scrollTo = (el: () => HTMLElement | null) => setTimeout(() => el()?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);

  useEffect(() => { // ?seed=&d1=&d2=&op=&n=&mode= reproduces a sheet
    const q = new URLSearchParams(window.location.search), int = (k: string) => Number(q.get(k));
    const s = int("seed"), a = int("d1"), b = int("d2"), o = int("op"), n = int("n"), m = q.get("mode");
    const ok = Number.isInteger(s) && s > 0;
    if (DIGITS.includes(a)) setD1(a);
    if (DIGITS.includes(b)) setD2(b);
    if (Number.isInteger(o) && o >= 0 && o < WS_OPS.length && q.has("op")) setOp(o);
    if (COUNTS.includes(n)) setCount(n);
    const sd = ok ? s : newSeed(); setSeed(sd); setSeedText(String(sd));
    if (ok && (m === "online" || m === "print"))
      make(m, sd, DIGITS.includes(a) ? a : 2, DIGITS.includes(b) ? b : 2, q.has("op") && o >= 0 && o < 4 ? o : 0, COUNTS.includes(n) ? n : 10);
    // Read once; the address bar stays /worksheet (the sheet number is on the sheet).
    if ([...q.keys()].length) window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function make(mode: Mode, s = seed ?? newSeed(), a = d1, b = d2, o = op, n = count) {
    const ps = makeWorksheet(s, a, b, WS_OPS[o].op, n);
    setSheet({ ps, mode, seed: s, d1: a, d2: b, op: o }); setGiven(Array(n).fill("")); setSubmitted(false); setShowKey(false); setBlankWarn(null);
    setEditing(false);
    scrollTo(() => sheetRef.current);
  }
  const useSeedText = () => { const s = Number(seedText); if (Number.isInteger(s) && s > 0 && s < 1e9) { setSeed(s); return s; } setSeedText(String(seed)); return seed ?? newSeed(); };
  const fresh = () => { const s = newSeed(); setSeed(s); setSeedText(String(s)); return s; };

  const right = sheet ? sheet.ps.filter((p, i) => given[i].trim() !== "" && Number(given[i].trim()) === p.answer).length : 0;
  const seg = (label: string, vals: (string | number)[], cur: number, set: (i: number) => void) => <>
    <h3 style={{ margin: "0 0 .2rem" }}>{label}</h3>
    <div className="segmented" role="group" aria-label={label}>{vals.map((v, i) => <button key={v} aria-pressed={cur === i} onClick={() => set(i)}>{v}</button>)}</div></>;

  const submit = () => {
    if (!sheet || submitted) return;
    setSubmitted(true); setBlankWarn(null);
    const opName = WS_OPS[sheet.op]?.name ?? "Worksheet";
    saveResult({ suite: "worksheet", title: "Online Worksheet", total: sheet.ps.length, correct: right, when: Date.now(), seed: sheet.seed,
      kind: `${opName} · ${sheet.d1}×${sheet.d2} digits`, o: `d1=${sheet.d1}&d2=${sheet.d2}&op=${sheet.op}`, n: sheet.ps.length });
    scrollTo(() => scoreRef.current);
  };
  const blanks = sheet ? given.map((g, i) => (g.trim() === "" ? i : -1)).filter((i) => i >= 0) : [];

  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb noprint">← All tests</Link><h1 className="noprint">Worksheet Generator</h1>
    {sheet && !editing ? (
      <div className="card noprint wsSummary">
        <span><strong>{WS_OPS[sheet.op]?.name}</strong> · {sheet.d1}- and {sheet.d2}-digit numbers · {sheet.ps.length} problems · sheet #{sheet.seed}</span>
        <button className="link" onClick={() => setEditing(true)}>Change settings</button>
      </div>
    ) : <div className="card noprint">
      {seg("Digits in the first number", DIGITS, d1 - 1, (i) => setD1(i + 1))}
      {seg("Digits in the second number", DIGITS, d2 - 1, (i) => setD2(i + 1))}
      {seg("Kind of problems", WS_OPS.map((o) => o.name), op, setOp)}
      {WS_OPS[op].op === "÷" && <p className="muted small" style={{ marginTop: "-.6rem" }}>For division the first number is a multiple of the second, so every answer is a whole number.</p>}
      {seg("How many problems?", COUNTS, COUNTS.indexOf(count), (i) => setCount(COUNTS[i]))}
      <label>Sheet number <input value={seedText} inputMode="numeric" onChange={(e) => setSeedText(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: "12rem", display: "block" }} /></label>
      <p className="muted small" style={{ marginTop: "-.4rem" }}>The same sheet number and options always give the same worksheet. <button className="link" onClick={fresh}>New number</button></p>
      <div className="row">
        <button className="primary" onClick={() => make("online", useSeedText())}>Worksheet to do online</button>
        <button className="primary" onClick={() => make("print", useSeedText())}>Worksheet for printing</button>
      </div>
    </div>}

    {sheet?.mode === "online" && <div className="card" ref={sheetRef}>
      <h2 style={{ marginTop: 0 }}>{WS_OPS.find((o) => o.op === sheet.ps[0].op)?.name} worksheet <span className="muted small">#{sheet.seed}</span></h2>
      <form onSubmit={(e) => {
        e.preventDefault();
        if (submitted) return;
        // A worksheet is scored once: name the blanks before locking it.
        if (blanks.length && !blankWarn) { setBlankWarn(blanks); return; }
        submit();
      }}>
        <div className="wsGrid">{sheet.ps.map((p, i) => {
          const g = given[i].trim(), ok = g !== "" && Number(g) === p.answer;
          return <Stacked key={i} p={p} i={i}>
            <input className={submitted ? (ok ? "tqRight" : g === "" ? "tqBlank" : "tqWrong") : blankWarn?.includes(i) ? "tqBlank" : undefined} aria-label={`Answer to problem ${i + 1}`} inputMode="numeric" autoComplete="off"
              value={given[i]} readOnly={submitted} onChange={(e) => { const v = [...given]; v[i] = e.target.value.replace(/[^\d-]/g, ""); setGiven(v); }} />
            {submitted && !ok && <div className="wsFix">{g === "" ? "blank · " : ""}{p.answer}</div>}
          </Stacked>;
        })}</div>
        {!submitted ? <>
          {blankWarn && <div className="warnBox" role="alert">
            <p style={{ margin: 0 }}><strong>{blankWarn.length} {blankWarn.length === 1 ? "problem is" : "problems are"} blank:</strong> {blankWarn.map((i) => i + 1).join(", ")}. A worksheet is scored once — blanks count as wrong.</p>
            <div className="row"><button type="button" onClick={() => { setBlankWarn(null); (sheetRef.current?.querySelectorAll("input")[blankWarn[0]] as HTMLInputElement | undefined)?.focus(); }}>Keep working</button>
              <button type="button" className="primary" onClick={submit}>Submit anyway</button></div>
          </div>}
          {!blankWarn && <div className="row"><button className="primary" type="submit">Submit your work</button></div>}
        </>
          : <div role="status" ref={scoreRef}><p className="bigscore">You did {right} problems right out of {sheet.ps.length}{blanks.length ? ` (${blanks.length} left blank)` : ""}. Your score is {Math.round(right / sheet.ps.length * 100)} percent.</p>
            <p className="muted">Wrong answers are marked in red and blanks in grey, with the right answer underneath. A worksheet is scored once — make a new one to try again.</p>
            <div className="row"><button className="primary" onClick={() => make("online", fresh())}>New worksheet</button>
              <button onClick={() => make("online", sheet.seed)}>Same worksheet again</button><Link className="btn" href="/">All tests</Link></div></div>}
      </form>
    </div>}

    {sheet?.mode === "print" && <>
      <div className="card noprint" ref={sheetRef}><div className="row" style={{ marginTop: 0 }}>
        <button className="primary" onClick={() => window.print()}>Print</button>
        <button onClick={() => setShowKey(!showKey)}>{showKey ? "Hide" : "Show"} answer key</button>
        <label style={{ display: "flex", alignItems: "center", gap: ".4rem" }}><input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} style={{ width: "auto", margin: 0 }} /> Print the answer key on a separate page</label>
      </div></div>
      <section className="card wsSheet">
        <div className="wsHead"><span>Name: ____________________</span><span>Score: ________</span><span>Date: ____________</span></div>
        <h2>{WS_OPS.find((o) => o.op === sheet.ps[0].op)?.name} worksheet <span className="muted small">#{sheet.seed}</span></h2>
        <div className="wsGrid">{sheet.ps.map((p, i) => <Stacked key={i} p={p} i={i}><div className="wsBlank" /></Stacked>)}</div>
      </section>
      <section className={`card wsSheet wsKey${showKey ? "" : " wsHidden"}${withKey ? "" : " noprint"}`}>
        <h2>Answer key — {WS_OPS.find((o) => o.op === sheet.ps[0].op)?.name} worksheet <span className="muted small">#{sheet.seed}</span></h2>
        <div className="wsGrid">{sheet.ps.map((p, i) => <Stacked key={i} p={p} i={i}><div className="wsAns">{p.answer}</div></Stacked>)}</div>
      </section>
    </>}
  </main>);
}
