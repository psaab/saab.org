"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { loadResults, clearResults, importResults, type Result } from "@/lib/progress";
import { fmtScore } from "@/lib/grade";

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export default function Progress() {
  const [rows, setRows] = useState<Result[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setRows(loadResults()), []);
  if (rows === null) return <main className="wrap"><h1>Your Progress</h1></main>;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `saab-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url);
  };
  const onImport = async (f: File) => {
    if (f.size > 1024 * 1024) { setMsg({ ok: false, text: "File too large (1 MB max)." }); return; }
    const res = importResults(await f.text());
    if (res.ok) { setRows(res.rows); setMsg({ ok: true, text: `Imported ${res.added} new ${res.added === 1 ? "run" : "runs"}.` }); }
    else setMsg({ ok: false, text: res.error });
  };

  const totalQ = rows.reduce((s, r) => s + r.total, 0), totalC = rows.reduce((s, r) => s + r.correct, 0);
  // Per test: runs, problems, score, best, last.
  const by = new Map<string, { title: string; runs: number; total: number; correct: number; best: number; last: number }>();
  for (const r of rows) {
    const g = by.get(r.suite) ?? { title: r.title, runs: 0, total: 0, correct: 0, best: 0, last: 0 };
    g.runs++; g.total += r.total; g.correct += r.correct; g.best = Math.max(g.best, pct(r.correct, r.total)); g.last = Math.max(g.last, r.when);
    by.set(r.suite, g);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].last - a[1].last);
  const retakeHref = (r: Result) => r.suite === "worksheet"
    ? `/worksheet?seed=${r.seed}${r.o ? `&${r.o}` : ""}${r.n ? `&n=${r.n}` : ""}&mode=online`
    : `/test/${r.suite}?seed=${r.seed}${r.o ? `&o=${r.o}` : ""}${r.n ? `&n=${r.n}` : ""}`;
  return (<main className="wrap"><h1>Your Progress</h1>
    <p className="muted">Stored only in this browser, on this device — no account, nothing sent anywhere. Export a backup file to move your history to another browser.</p>
    <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />
    {msg && <p role="status" className={msg.ok ? "ok" : "warn"}>{msg.text}</p>}
    {rows.length === 0 ? <div className="card"><p>No tests taken yet. <Link href="/">Pick a test</Link>.</p>
      <div className="row"><button type="button" onClick={() => fileRef.current?.click()}>Import backup JSON</button></div></div> : <>
      <div className="card">
        <p className="bigscore">{fmtScore(totalC)} / {totalQ} correct overall ({pct(totalC, totalQ)}%)</p>
        <h2>By test</h2>
        <table className="wide"><thead><tr><th>Test</th><th>Runs</th><th>Correct</th><th>Score</th><th>Best</th></tr></thead>
          <tbody>{groups.map(([id, g]) => <tr key={id}><td><Link href={id === "worksheet" ? "/worksheet" : `/test/${id}`}>{g.title}</Link></td><td>{g.runs}</td><td>{fmtScore(g.correct)}/{g.total}</td><td>{pct(g.correct, g.total)}%</td><td>{g.best}%</td></tr>)}</tbody></table>
      </div>
      <div className="card"><h2 style={{ marginTop: 0 }}>Every run</h2>
        <table className="wide"><thead><tr><th>Test</th><th>Options</th><th>Score</th><th>When</th><th>Retake</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>{r.title}</td><td>{r.kind ?? ""}</td><td>{fmtScore(r.correct)}/{r.total}</td><td>{new Date(r.when).toLocaleString()}</td>
            <td><Link href={retakeHref(r)}>Same problems</Link></td></tr>)}</tbody></table>
        <div className="row">
          <button type="button" onClick={exportJson}>Export backup JSON</button>
          <button type="button" onClick={() => fileRef.current?.click()}>Import backup JSON</button>
          <button onClick={() => { if (confirm("Delete all saved results from this browser?")) { clearResults(); setRows([]); setMsg(null); } }}>Clear my progress</button>
        </div>
      </div></>}
  </main>);
}
