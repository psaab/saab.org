"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadResults, clearResults, type Result } from "@/lib/progress";
import { fmtScore } from "@/lib/grade";

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export default function Progress() {
  const [rows, setRows] = useState<Result[] | null>(null);
  useEffect(() => setRows(loadResults()), []);
  if (rows === null) return <main className="wrap"><h1>Your Progress</h1></main>;
  const totalQ = rows.reduce((s, r) => s + r.total, 0), totalC = rows.reduce((s, r) => s + r.correct, 0);
  // Per test: runs, problems, score, best, last.
  const by = new Map<string, { title: string; runs: number; total: number; correct: number; best: number; last: number }>();
  for (const r of rows) {
    const g = by.get(r.suite) ?? { title: r.title, runs: 0, total: 0, correct: 0, best: 0, last: 0 };
    g.runs++; g.total += r.total; g.correct += r.correct; g.best = Math.max(g.best, pct(r.correct, r.total)); g.last = Math.max(g.last, r.when);
    by.set(r.suite, g);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].last - a[1].last);
  return (<main className="wrap"><h1>Your Progress</h1>
    <p className="muted">Stored only in this browser, on this device — no account, nothing sent anywhere.</p>
    {rows.length === 0 ? <div className="card"><p>No tests taken yet. <Link href="/">Pick a test</Link>.</p></div> : <>
      <div className="card">
        <p className="bigscore">{fmtScore(totalC)} / {totalQ} correct overall ({pct(totalC, totalQ)}%)</p>
        <h2>By test</h2>
        <table className="wide"><thead><tr><th>Test</th><th>Runs</th><th>Correct</th><th>Score</th><th>Best</th></tr></thead>
          <tbody>{groups.map(([id, g]) => <tr key={id}><td><Link href={`/test/${id}`}>{g.title}</Link></td><td>{g.runs}</td><td>{fmtScore(g.correct)}/{g.total}</td><td>{pct(g.correct, g.total)}%</td><td>{g.best}%</td></tr>)}</tbody></table>
      </div>
      <div className="card"><h2 style={{ marginTop: 0 }}>Every run</h2>
        <table className="wide"><thead><tr><th>Test</th><th>Options</th><th>Score</th><th>When</th><th>Retake</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>{r.title}</td><td>{r.kind ?? ""}</td><td>{fmtScore(r.correct)}/{r.total}</td><td>{new Date(r.when).toLocaleString()}</td>
            <td><Link href={`/test/${r.suite}?seed=${r.seed}${r.o ? `&o=${r.o}` : ""}${r.n ? `&n=${r.n}` : ""}`}>Same problems</Link></td></tr>)}</tbody></table>
        <div className="row"><button onClick={() => { if (confirm("Delete all saved results from this browser?")) { clearResults(); setRows([]); } }}>Clear my progress</button></div>
      </div></>}
  </main>);
}
