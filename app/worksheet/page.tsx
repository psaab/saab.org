"use client";
import { useState } from "react";
import { mulberry32, ri, pick } from "@/lib/rng";
export default function Worksheet() {
  const [digits, setDigits] = useState(2); const [count, setCount] = useState(20); const [sheet, setSheet] = useState<{ q: string; a: number }[] | null>(null);
  const make = () => { const r = mulberry32(Math.floor(Math.random() * 1e9)), max = Math.pow(10, digits) - 1;
    setSheet(Array.from({ length: count }, () => { const op = pick(r, ["+", "−", "×"] as const), x = ri(r, 2, max), y = ri(r, 2, op === "×" ? 12 : max);
      return { q: `${x} ${op} ${y} = ____`, a: op === "+" ? x + y : op === "−" ? x - y : x * y }; })); };
  return (<main className="wrap"><h1>Worksheet Generator</h1>
    <div className="card noprint"><label>Digits in first number <select value={digits} onChange={(e) => setDigits(+e.target.value)}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></label>
      <label>Problems <select value={count} onChange={(e) => setCount(+e.target.value)}>{[10, 20, 30].map((n) => <option key={n}>{n}</option>)}</select></label>
      <div className="row"><button className="primary" onClick={make}>Generate worksheet</button>{sheet && <button onClick={() => window.print()}>Print</button>}</div></div>
    {sheet && <><div className="card"><h2>Worksheet</h2><ol>{sheet.map((s, i) => <li key={i}>{s.q}</li>)}</ol></div>
      <div className="card"><h2>Answer key</h2><ol>{sheet.map((s, i) => <li key={i}>{s.a}</li>)}</ol></div></>}
  </main>);
}
