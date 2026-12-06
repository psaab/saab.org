"use client";
import { useState } from "react";
import { gcd } from "@/lib/rng";
export default function Tools() {
  const [a, setA] = useState("1 1/2"), [b, setB] = useState("2 1/3"), [op, setOp] = useState("×"), [res, setRes] = useState("");
  const [amt, setAmt] = useState(10000), [rate, setRate] = useState(5), [yrs, setYrs] = useState(5), [rows, setRows] = useState<number[][] | null>(null);
  const parse = (s: string) => { const m = s.match(/^(-?\d+)(?:\s+(\d+)\/(\d+)|\/(\d+))?$/); if (!m) return null;
    if (m[4]) return [+m[1], +m[4]]; if (m[2]) return [+m[1] * +m[3] + +m[2], +m[3]]; return [+m[1], 1]; };
  const calc = () => { const x = parse(a), y = parse(b); if (!x || !y) { setRes("Enter fractions like 3/4 or 1 1/2."); return; }
    let n = 0, d = 1; if (op === "×") { n = x[0] * y[0]; d = x[1] * y[1]; } else if (op === "÷") { n = x[0] * y[1]; d = x[1] * y[0]; }
    else if (op === "+") { n = x[0] * y[1] + y[0] * x[1]; d = x[1] * y[1]; } else { n = x[0] * y[1] - y[0] * x[1]; d = x[1] * y[1]; }
    const g = gcd(n, d) || 1; setRes(`${a} ${op} ${b} = ${n / g}/${d / g}`); };
  const amortize = () => { const r = rate / 100 / 12, n = yrs * 12, pmt = (amt * r) / (1 - Math.pow(1 + r, -n)); let bal = amt; const out: number[][] = [];
    for (let m = 1; m <= n; m++) { const interest = bal * r, princ = pmt - interest; bal -= princ; if (m % 12 === 0 || m === n) out.push([Math.ceil(m / 12), Math.round(pmt * 12), Math.round(bal)]); }
    setRows(out); };
  return (<main className="wrap"><h1>Tools</h1>
    <div className="card"><h2>Fraction Calculator</h2>
      <label>First number <input value={a} onChange={(e) => setA(e.target.value)} /></label>
      <label>Operation <select value={op} onChange={(e) => setOp(e.target.value)}>{["+", "−", "×", "÷"].map((o) => <option key={o}>{o}</option>)}</select></label>
      <label>Second number <input value={b} onChange={(e) => setB(e.target.value)} /></label>
      <button className="primary" onClick={calc}>Calculate</button>{res && <p role="status">{res}</p>}</div>
    <div className="card"><h2>Loan Amortization Schedule</h2>
      <label>Loan amount ($) <input type="number" value={amt} onChange={(e) => setAmt(+e.target.value)} /></label>
      <label>Yearly interest rate (%) <input type="number" value={rate} onChange={(e) => setRate(+e.target.value)} /></label>
      <label>Years <input type="number" value={yrs} onChange={(e) => setYrs(+e.target.value)} /></label>
      <button className="primary" onClick={amortize}>Show schedule</button>
      {rows && <table><thead><tr><th>Year</th><th>Paid that year</th><th>Balance</th></tr></thead><tbody>{rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>)}</tbody></table>}</div>
  </main>);
}
