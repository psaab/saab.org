"use client";
// Tools: fraction calculator with a step-by-step solution (saab/fc1.cgi +
// mylib.cgi) and a loan amortization schedule (saab/amortization.cgi).
// The arithmetic lives in lib/tools.ts (unit-tested).
import { useState } from "react";
import Link from "next/link";
import MathText from "@/components/MathText";
import { fractionSteps, amortize, amortValidate, money, AMORT_MAX_YEARS, type FracOp, type FracResult, type Amort } from "@/lib/tools";

const OPS: { op: FracOp; name: string }[] = [{ op: "+", name: "Add" }, { op: "-", name: "Subtract" }, { op: "×", name: "Multiply" }, { op: "÷", name: "Divide" }];

function FractionCalc() {
  const [a, setA] = useState("5 2/3"), [b, setB] = useState("1 1/3");
  const [res, setRes] = useState<FracResult | null>(null), [err, setErr] = useState("");
  const run = (op: FracOp) => { const r = fractionSteps(a, op, b); if (r.ok) { setRes(r); setErr(""); } else { setRes(null); setErr(r.error); } };
  return (<div className="card"><h2 style={{ marginTop: 0 }}>Fraction Calculator</h2>
    <p className="muted">Type whole numbers, fractions or mixed numbers such as <code>3</code>, <code>3/4</code>, <code>1 1/2</code> or <code>-1 1/2</code>, then choose an operation to see a detailed solution.</p>
    <form className="toolRow" onSubmit={(e) => { e.preventDefault(); run("+"); }}>
      <label>First number <input value={a} onChange={(e) => setA(e.target.value)} autoComplete="off" /></label>
      <label>Second number <input value={b} onChange={(e) => setB(e.target.value)} autoComplete="off" /></label>
    </form>
    <div className="row" style={{ marginTop: 0 }}>{OPS.map((o) => <button key={o.op} className="primary" onClick={() => run(o.op)}>{o.name}</button>)}</div>
    <div role="status" aria-live="polite">
      {err && <p className="warn">{err}</p>}
      {res && <div className="fcSteps"><ol>{res.steps.slice(0, -1).map((s, i) => <li key={i}><MathText text={s} /></li>)}</ol>
        <p className="bigscore"><MathText text={`$${res.tex}$`} /></p></div>}
    </div>
  </div>);
}

function Amortization() {
  const [amt, setAmt] = useState("10000"), [rate, setRate] = useState("5"), [yrs, setYrs] = useState(5);
  const [out, setOut] = useState<{ s: Amort; amt: number; rate: number; yrs: number; when: string } | null>(null), [err, setErr] = useState("");
  const go = () => {
    const L = Number(amt.replace(/[$,\s]/g, "")), i = Number(rate.replace(/[%\s]/g, ""));
    const e = amortValidate(L, i, yrs);
    if (e) { setErr(e); setOut(null); return; }
    setErr(""); setOut({ s: amortize(L, i, yrs), amt: L, rate: i, yrs, when: new Date().toLocaleDateString("en-US", { dateStyle: "long" }) });
  };
  return (<div className="card"><h2 style={{ marginTop: 0 }}>Loan Amortization Schedule</h2>
    <form className="toolRow" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <label>Amount of the loan ($) <input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" autoComplete="off" /></label>
      <label>Yearly interest rate (%) <input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="5 or 7.5" /></label>
      <label>How many years <select value={yrs} onChange={(e) => setYrs(+e.target.value)}>{Array.from({ length: AMORT_MAX_YEARS }, (_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}</select></label>
      <button className="primary" type="submit" style={{ alignSelf: "center" }}>Get the schedule</button>
    </form>
    <div role="status" aria-live="polite">{err && <p className="warn">{err}</p>}</div>
    {out && <>
      <p>This is the amortization schedule for a {out.yrs}-year loan of <strong>${money(out.amt)}</strong> at an annual nominal rate of <strong>{out.rate}%</strong> compounded monthly ({out.when}).</p>
      <div className="stats amStats">
        <div><strong>${money(out.s.payment)}</strong><span>monthly payment</span></div>
        <div><strong>${money(out.s.totalInterest)}</strong><span>total interest paid</span></div>
        <div><strong>${money(out.s.totalPaid)}</strong><span>total paid</span></div>
      </div>
      <h3>Yearly summary</h3>
      <div className="tqScroll"><table className="amTable"><thead><tr><th>Year</th><th>Payments</th><th>Interest</th><th>Principal</th><th>Balance at year end</th></tr></thead>
        <tbody>{out.s.years.map((y) => <tr key={y.year}><td>{y.year}</td><td>${money(y.payments)}</td><td>${money(y.interest)}</td><td>${money(y.principal)}</td><td>${money(y.balance)}</td></tr>)}</tbody></table></div>
      <h3>Monthly schedule</h3>
      <div className="tqScroll amMonthly"><table className="amTable"><thead><tr><th>End of month</th><th>Payment</th><th>Interest</th><th>Principal</th><th>Outstanding balance</th></tr></thead>
        <tbody>{out.s.rows.map((r) => <tr key={r.month}><td>{r.month}</td><td>${money(r.payment)}</td><td>${money(r.interest)}</td><td>${money(r.principal)}</td><td>${money(r.balance)}</td></tr>)}</tbody>
        <tfoot><tr><th>Total</th><td>${money(out.s.totalPaid)}</td><td>${money(out.s.totalInterest)}</td><td>${money(out.amt)}</td><td /></tr></tfoot></table></div>
    </>}
  </div>);
}

export default function Tools() {
  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb">← All tests</Link><h1>Math &amp; Finance Tools</h1><p className="lede">Also: <Link href="/worksheet">printable arithmetic worksheets</Link> with an answer key.</p>
    <p className="lede">Step-by-step fraction arithmetic and full monthly/yearly loan amortization schedules — computed locally in your browser.</p>
    <FractionCalc />
    <Amortization />
  </main>);
}
