"use client";
// Worksheet generator (saab/worksheet.cgi + mylibworksheet.cgi): one
// operation per sheet, digits chosen for each number, done online (scored
// once) or printed with the answer key on its own page. Seeded: the sheet
// number and options in the address bar always give the same sheet.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/Link";
import { makeWorksheet, WS_OPS, type WsProblem } from "@/lib/tools";
import { saveResult } from "@/lib/progress";
import { useT } from "@/lib/lang";

const DIGITS = [1, 2, 3, 4], COUNTS = [5, 10, 15, 20];
type Mode = "online" | "print";
const newSeed = () => 1 + Math.floor(Math.random() * 999_999);

function Stacked({ p, i, children }: { p: WsProblem; i: number; children?: ReactNode }) {
  return <div className="wsProb"><span className="wsNum">{i + 1}.</span>
    <div className="wsStack"><div>{p.a}</div><div><span className="wsOp">{p.op === "-" ? "−" : p.op}</span>{p.b}</div><div className="wsBar" /></div>
    {children}</div>;
}

export default function Worksheet() {
  const { t } = useT();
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
    <div className="segmented" role="group" aria-label={label}>{vals.map((v, i) => <button key={v} aria-pressed={cur === i} onClick={() => set(i)}>{typeof v === "string" ? t(v) : v}</button>)}</div></>;

  // "Addition worksheet": one line per operation, so a language can order the words its own way.
  const sheetName = (o: WsProblem["op"]) => (o === "+" ? t("Addition worksheet") : o === "-" ? t("Subtraction worksheet") : o === "×" ? t("Multiplication worksheet") : t("Division worksheet"));

  const submit = () => {
    if (!sheet || submitted) return;
    setSubmitted(true); setBlankWarn(null);
    const opName = WS_OPS[sheet.op]?.name ?? "Worksheet";
    saveResult({ suite: "worksheet", title: "Online Worksheet", total: sheet.ps.length, correct: right, when: Date.now(), seed: sheet.seed,
      kind: `${opName} · ${sheet.d1}×${sheet.d2} digits`, o: `d1=${sheet.d1}&d2=${sheet.d2}&op=${sheet.op}`, n: sheet.ps.length });
    scrollTo(() => scoreRef.current);
  };
  const blanks = sheet ? given.map((g, i) => (g.trim() === "" ? i : -1)).filter((i) => i >= 0) : [];

  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb noprint">{t("← All tests")}</Link><h1 className="noprint">{t("Worksheet Generator")}</h1>
    {sheet && !editing ? (
      <div className="card noprint wsSummary">
        <span><strong>{t(WS_OPS[sheet.op]?.name ?? "")}</strong> · {t("{a}- and {b}-digit numbers · {n} problems · sheet #{seed}", { a: sheet.d1, b: sheet.d2, n: sheet.ps.length, seed: sheet.seed })}</span>
        <button className="link" onClick={() => setEditing(true)}>{t("Change settings")}</button>
      </div>
    ) : <div className="card noprint">
      {seg(t("Digits in the first number"), DIGITS, d1 - 1, (i) => setD1(i + 1))}
      {seg(t("Digits in the second number"), DIGITS, d2 - 1, (i) => setD2(i + 1))}
      {seg(t("Kind of problems"), WS_OPS.map((o) => o.name), op, setOp)}
      {WS_OPS[op].op === "÷" && <p className="muted small" style={{ marginTop: "-.6rem" }}>{t("For division the first number is a multiple of the second, so every answer is a whole number.")}</p>}
      {seg(t("How many problems?"), COUNTS, COUNTS.indexOf(count), (i) => setCount(COUNTS[i]))}
      <label>{t("Sheet number")} <input value={seedText} inputMode="numeric" onChange={(e) => setSeedText(e.target.value.replace(/\D/g, ""))} style={{ maxWidth: "12rem", display: "block" }} /></label>
      <p className="muted small" style={{ marginTop: "-.4rem" }}>{t("The same sheet number and options always give the same worksheet.")} <button className="link" onClick={fresh}>{t("New number")}</button></p>
      <div className="row">
        <button className="primary" onClick={() => make("online", useSeedText())}>{t("Worksheet to do online")}</button>
        <button className="primary" onClick={() => make("print", useSeedText())}>{t("Worksheet for printing")}</button>
      </div>
    </div>}

    {sheet?.mode === "online" && <div className="card" ref={sheetRef}>
      <h2 style={{ marginTop: 0 }}>{sheetName(sheet.ps[0].op)} <span className="muted small">#{sheet.seed}</span></h2>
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
            <input className={submitted ? (ok ? "tqRight" : g === "" ? "tqBlank" : "tqWrong") : blankWarn?.includes(i) ? "tqBlank" : undefined} aria-label={t("Answer to problem {n}", { n: i + 1 })} inputMode="numeric" autoComplete="off"
              value={given[i]} readOnly={submitted} onChange={(e) => { const v = [...given]; v[i] = e.target.value.replace(/[^\d-]/g, ""); setGiven(v); }} />
            {submitted && !ok && <div className="wsFix">{g === "" ? t("blank · {answer}", { answer: p.answer }) : p.answer}</div>}
          </Stacked>;
        })}</div>
        {!submitted ? <>
          {blankWarn && <div className="warnBox" role="alert">
            <p style={{ margin: 0 }}><strong>{blankWarn.length === 1 ? t("1 problem is blank:") : t("{n} problems are blank:", { n: blankWarn.length })}</strong> {blankWarn.map((i) => i + 1).join(", ")}. {t("A worksheet is scored once — blanks count as wrong.")}</p>
            <div className="row"><button type="button" onClick={() => { setBlankWarn(null); (sheetRef.current?.querySelectorAll("input")[blankWarn[0]] as HTMLInputElement | undefined)?.focus(); }}>{t("Keep working")}</button>
              <button type="button" className="primary" onClick={submit}>{t("Submit anyway")}</button></div>
          </div>}
          {!blankWarn && <div className="row"><button className="primary" type="submit">{t("Submit your work")}</button></div>}
        </>
          : <div role="status" ref={scoreRef}><p className="bigscore">{blanks.length
              ? t("You did {right} problems right out of {n} ({blank} left blank). Your score is {pct} percent.", { right, n: sheet.ps.length, blank: blanks.length, pct: Math.round(right / sheet.ps.length * 100) })
              : t("You did {right} problems right out of {n}. Your score is {pct} percent.", { right, n: sheet.ps.length, pct: Math.round(right / sheet.ps.length * 100) })}</p>
            <p className="muted">{t("Wrong answers are marked in red and blanks in grey, with the right answer underneath. A worksheet is scored once — make a new one to try again.")}</p>
            <div className="row"><button className="primary" onClick={() => make("online", fresh())}>{t("New worksheet")}</button>
              <button onClick={() => make("online", sheet.seed)}>{t("Same worksheet again")}</button><Link className="btn" href="/">{t("All tests")}</Link></div></div>}
      </form>
    </div>}

    {sheet?.mode === "print" && <>
      <div className="card noprint" ref={sheetRef}><div className="row" style={{ marginTop: 0 }}>
        <button className="primary" onClick={() => window.print()}>{t("Print")}</button>
        <button onClick={() => setShowKey(!showKey)}>{showKey ? t("Hide answer key") : t("Show answer key")}</button>
        <label style={{ display: "flex", alignItems: "center", gap: ".4rem" }}><input type="checkbox" checked={withKey} onChange={(e) => setWithKey(e.target.checked)} style={{ width: "auto", margin: 0 }} /> {t("Print the answer key on a separate page")}</label>
      </div></div>
      <section className="card wsSheet">
        <div className="wsHead"><span>{t("Name: ____________________")}</span><span>{t("Score: ________")}</span><span>{t("Date: ____________")}</span></div>
        <h2>{sheetName(sheet.ps[0].op)} <span className="muted small">#{sheet.seed}</span></h2>
        <div className="wsGrid">{sheet.ps.map((p, i) => <Stacked key={i} p={p} i={i}><div className="wsBlank" /></Stacked>)}</div>
      </section>
      <section className={`card wsSheet wsKey${showKey ? "" : " wsHidden"}${withKey ? "" : " noprint"}`}>
        <h2>{t("Answer key — {title}", { title: sheetName(sheet.ps[0].op) })} <span className="muted small">#{sheet.seed}</span></h2>
        <div className="wsGrid">{sheet.ps.map((p, i) => <Stacked key={i} p={p} i={i}><div className="wsAns">{p.answer}</div></Stacked>)}</div>
      </section>
    </>}
  </main>);
}
