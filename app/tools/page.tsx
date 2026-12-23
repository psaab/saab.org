"use client";
// Tools: fraction calculator with a step-by-step solution (saab/fc1.cgi +
// mylib.cgi) and a loan amortization schedule (saab/amortization.cgi).
// The arithmetic lives in lib/tools.ts (unit-tested).
import { useState } from "react";
import Link from "@/components/Link";
import MathText from "@/components/MathText";
import { fractionSteps, amortize, amortValidate, money, AMORT_MAX_AMOUNT, AMORT_MAX_YEARS, type FracOp, type FracResult, type Amort } from "@/lib/tools";
import { useT, type T } from "@/lib/lang";

const OPS: { op: FracOp; name: string }[] = [{ op: "+", name: "Add" }, { op: "-", name: "Subtract" }, { op: "×", name: "Multiply" }, { op: "÷", name: "Divide" }];

// fractionSteps says which number is wrong, and quotes what was typed: translate around both.
function fracError(err: string, t: T["t"]): string {
  const m = /^(First|Second) number: ([\s\S]*)$/.exec(err);
  if (!m) return t(err);
  const q = /^"([\s\S]*)" is not a number\. Use forms like 3, 3\/4, 1 1\/2 or -1 1\/2\.$/.exec(m[2]);
  const body = q ? t("\"{typed}\" is not a number. Use forms like 3, 3/4, 1 1/2 or -1 1/2.", { typed: q[1] === "(empty)" ? t("(empty)") : q[1] }) : t(m[2]);
  return m[1] === "First" ? t("First number: {error}", { error: body }) : t("Second number: {error}", { error: body });
}

function FractionCalc() {
  const { t, tx } = useT();
  const [a, setA] = useState("5 2/3"), [b, setB] = useState("1 1/3");
  const [res, setRes] = useState<FracResult | null>(null), [err, setErr] = useState("");
  const run = (op: FracOp) => { const r = fractionSteps(a, op, b); if (r.ok) { setRes(r); setErr(""); } else { setRes(null); setErr(fracError(r.error, t)); } };
  return (<div className="card"><h2 style={{ marginTop: 0 }}>{t("Fraction Calculator")}</h2>
    <p className="muted">{tx("Type whole numbers, fractions or mixed numbers such as {a}, {b}, {c} or {d}, then choose an operation to see a detailed solution.", { a: <code>3</code>, b: <code>3/4</code>, c: <code>1 1/2</code>, d: <code>-1 1/2</code> })}</p>
    <form className="toolRow" onSubmit={(e) => { e.preventDefault(); run("+"); }}>
      <label>{t("First number")} <input value={a} onChange={(e) => setA(e.target.value)} autoComplete="off" /></label>
      <label>{t("Second number")} <input value={b} onChange={(e) => setB(e.target.value)} autoComplete="off" /></label>
    </form>
    <div className="row" style={{ marginTop: 0 }}>{OPS.map((o) => <button key={o.op} className="primary" onClick={() => run(o.op)}>{t(o.name)}</button>)}</div>
    <div role="status" aria-live="polite">
      {err && <p className="warn">{err}</p>}
      {res && <div className="fcSteps"><ol>{res.steps.slice(0, -1).map((s, i) => <li key={i}><MathText text={s} /></li>)}</ol>
        <p className="bigscore"><MathText text={`$${res.tex}$`} /></p></div>}
    </div>
  </div>);
}

function Amortization() {
  const { t, tx, lang } = useT();
  const [amt, setAmt] = useState("10000"), [rate, setRate] = useState("5"), [yrs, setYrs] = useState(5);
  const [out, setOut] = useState<{ s: Amort; amt: number; rate: number; yrs: number; when: string } | null>(null), [err, setErr] = useState("");
  const go = () => {
    const L = Number(amt.replace(/[$,\s]/g, "")), i = Number(rate.replace(/[%\s]/g, ""));
    const e = amortValidate(L, i, yrs);
    // (The amounts are named parts: "$0.01 and $100" would read as a formula between two dollar signs.)
    if (e) { setErr(L > 0 && L <= AMORT_MAX_AMOUNT ? t(e) : t("Enter a loan amount between {min} and {max}.", { min: "$0.01", max: "$" + AMORT_MAX_AMOUNT.toLocaleString("en-US") })); setOut(null); return; }
    setErr(""); setOut({ s: amortize(L, i, yrs), amt: L, rate: i, yrs, when: new Date().toLocaleDateString(lang === "en" ? "en-US" : lang === "ar" ? "ar-u-nu-latn" : lang, { dateStyle: "long" }) });
  };
  return (<div className="card"><h2 style={{ marginTop: 0 }}>{t("Loan Amortization Schedule")}</h2>
    <form className="toolRow" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label>{t("Amount of the loan ($)")} <input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" autoComplete="off" /></label>
      <label>{t("Yearly interest rate (%)")} <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" autoComplete="off" placeholder={t("5 or 7.5")} /></label>
      <label>{t("How many years")} <select value={yrs} onChange={(e) => setYrs(+e.target.value)}>{Array.from({ length: AMORT_MAX_YEARS }, (_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}</select></label>
      <button className="primary" type="submit" style={{ alignSelf: "center" }}>{t("Get the schedule")}</button>
    </form>
    <div role="status" aria-live="polite">{err && <p className="warn">{err}</p>}</div>
    {out && <>
      <p>{tx("This is the amortization schedule for a {years}-year loan of {amount} at an annual nominal rate of {rate} compounded monthly ({when}).", { years: out.yrs, amount: <strong>${money(out.amt)}</strong>, rate: <strong>{out.rate}%</strong>, when: out.when })}</p>
      <div className="stats amStats">
        <div><strong>${money(out.s.payment)}</strong><span>{t("monthly payment")}</span></div>
        <div><strong>${money(out.s.totalInterest)}</strong><span>{t("total interest paid")}</span></div>
        <div><strong>${money(out.s.totalPaid)}</strong><span>{t("total paid")}</span></div>
      </div>
      <h3>{t("Yearly summary")}</h3>
      <div className="tqScroll"><table className="amTable"><thead><tr><th>{t("Year")}</th><th>{t("Payments")}</th><th>{t("Interest")}</th><th>{t("Principal")}</th><th>{t("Balance at year end")}</th></tr></thead>
        <tbody>{out.s.years.map((y) => <tr key={y.year}><td>{y.year}</td><td>${money(y.payments)}</td><td>${money(y.interest)}</td><td>${money(y.principal)}</td><td>${money(y.balance)}</td></tr>)}</tbody></table></div>
      <h3>{t("Monthly schedule")}</h3>
      <div className="tqScroll amMonthly"><table className="amTable"><thead><tr><th>{t("End of month")}</th><th>{t("Payment")}</th><th>{t("Interest")}</th><th>{t("Principal")}</th><th>{t("Outstanding balance")}</th></tr></thead>
        <tbody>{out.s.rows.map((r) => <tr key={r.month}><td>{r.month}</td><td>${money(r.payment)}</td><td>${money(r.interest)}</td><td>${money(r.principal)}</td><td>${money(r.balance)}</td></tr>)}</tbody>
        <tfoot><tr><th>{t("Total")}</th><td>${money(out.s.totalPaid)}</td><td>${money(out.s.totalInterest)}</td><td>${money(out.amt)}</td><td /></tr></tfoot></table></div>
    </>}
  </div>);
}

export default function Tools() {
  const { t, tx } = useT();
  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb">{t("← All tests")}</Link><h1>{t("Math & Finance Tools")}</h1><p className="lede">{tx("Also: {link} with an answer key.", { link: <Link href="/worksheet">{t("printable arithmetic worksheets")}</Link> })}</p>
    <p className="lede">{t("Step-by-step fraction arithmetic and full monthly/yearly loan amortization schedules — computed locally in your browser.")}</p>
    <FractionCalc />
    <Amortization />
  </main>);
}
