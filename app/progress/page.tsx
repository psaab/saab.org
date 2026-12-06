"use client";
import { useEffect, useState } from "react";
import { loadResults, type Result } from "@/lib/progress";
export default function Progress() {
  const [rows, setRows] = useState<Result[]>([]);
  useEffect(() => setRows(loadResults()), []);
  const totalQ = rows.reduce((s, r) => s + r.total, 0), totalC = rows.reduce((s, r) => s + r.correct, 0);
  return (<main className="wrap"><h1>Your Progress</h1>
    <p className="muted">Stored only in this browser — the original site kept shared files on the server for everyone.</p>
    <div className="card">{rows.length === 0 ? <p>No tests taken yet. <a href="/">Pick a test</a>.</p> : <>
      <p className="bigscore">{totalC} / {totalQ} correct overall ({totalQ ? Math.round(totalC / totalQ * 100) : 0}%)</p>
      <table><thead><tr><th>Test</th><th>Score</th><th>When</th><th>Seed</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td>{r.title}</td><td>{r.correct}/{r.total}</td><td>{new Date(r.when).toLocaleString()}</td><td>{r.seed}</td></tr>)}</tbody></table></>}
    </div></main>);
}
