"use client";
import { use, useState } from "react";
import Runner from "@/components/Runner";
import { SUITES, type Problem } from "@/lib/generators";
import { VOCAB_LISTS, vocabProblem, dmvProblem } from "@/lib/banks";
import { mulberry32, ri } from "@/lib/rng";

export default function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  if (id === "custom-vocab") return <CustomVocab />;
  if (id === "addition-table" || id === "multiplication-table") return <TableQuiz mult={id.startsWith("mult")} />;
  const suite = SUITES[id];
  if (suite) return <Runner id={id} title={suite.title} timed={suite.timed} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => suite.gen(r)); }} />;
  const vocab = VOCAB_LISTS[id];
  if (vocab) return <Runner id={id} title={vocab.title} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => vocabProblem(r, vocab.rows)); }} />;
  if (id === "dmv") return <Runner id={id} title="California Written Driving Test" gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => dmvProblem(r)); }} />;
  return <main className="wrap"><h1>Test not found</h1><p><a href="/">Back to all tests</a></p></main>;
}

function CustomVocab() {
  const [rows, setRows] = useState<string[][] | null>(null); const [err, setErr] = useState("");
  const MAX = 1024 * 1024; // 1 MB cap, parsed locally — replaces the old server upload (fup.cgi)
  const onFile = async (f: File) => {
    if (f.size > MAX) { setErr("File too large (1 MB max)."); return; }
    const text = await f.text();
    const parsed = text.split(/\r?\n/).map((l) => l.split(/\t|,| {2,}/).map((s) => s.trim())).filter((p) => p.length >= 2 && p[0] && p[1]).slice(0, 5000) as string[][];
    if (parsed.length < 10) { setErr("Need at least 10 lines of “word <tab> definition”."); return; }
    setErr(""); setRows(parsed);
  };
  if (rows) return <Runner id="custom-vocab" title="Your Vocabulary List" gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => vocabProblem(r, rows, true)); }} />;
  return (<main className="wrap"><h1>Practice Your Own Vocabulary List</h1><div className="card">
    <p>Choose a text file with one “word &lt;tab&gt; definition” per line. It is read only in your browser — nothing is uploaded (the original site uploaded it to a shared server folder).</p>
    <input type="file" accept=".txt,.csv,.all" aria-label="Vocabulary file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    {err && <p role="alert" className="warn">{err}</p>}</div></main>);
}

function TableQuiz({ mult }: { mult: boolean }) {
  const [size, setSize] = useState(5); const [cell, setCell] = useState<[number, number] | null>(null); const [val, setVal] = useState(""); const [msg, setMsg] = useState("");
  const answer = cell ? (mult ? cell[0] * cell[1] : cell[0] + cell[1]) : 0;
  return (<main className="wrap"><h1>{mult ? "Multiplication" : "Addition"} Table for Youngsters</h1><div className="card">
    <label>Table size <select value={size} onChange={(e) => setSize(+e.target.value)}>{[3, 5, 8, 10, 12].map((n) => <option key={n}>{n}</option>)}</select></label>
    <p className="muted">Click any cell to answer that problem.</p>
    <table><tbody>{Array.from({ length: size + 1 }, (_, a) => (<tr key={a}>{Array.from({ length: size + 1 }, (_, b) => (
      <td key={b}><button className="link" onClick={() => { setCell([a, b]); setVal(""); setMsg(""); }}>{cell && cell[0] === a && cell[1] === b ? "?" : mult ? a * b : a + b}</button></td>))}</tr>))}</tbody></table>
    {cell && <form onSubmit={(e) => { e.preventDefault(); setMsg(+val === answer ? "Correct!" : `Not quite — ${cell[0]} ${mult ? "×" : "+"} ${cell[1]} = ${answer}`); }}>
      <label>{cell[0]} {mult ? "×" : "+"} {cell[1]} = <input value={val} onChange={(e) => setVal(e.target.value)} aria-label="Answer" /></label>
      <button className="primary">Check</button>{msg && <p role="status">{msg}</p>}</form>}
  </div></main>);
}
