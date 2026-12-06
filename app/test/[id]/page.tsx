"use client";
import { use, useState } from "react";
import Runner from "@/components/Runner";
import { SUITES, CALC_KINDS, HSM_KINDS, ACTUARIAL_KINDS, MATHCOUNTS_KINDS, makeCalcProblem, makeHsmProblem, makeActuarialProblem, makeMathcountsProblem, type Problem } from "@/lib/generators";
import { MOE_TESTS } from "@/lib/moe";
import { VOCAB_LISTS, vocabProblem, dmvProblem } from "@/lib/banks";
import { mulberry32, ri } from "@/lib/rng";

export default function TestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  if (id === "custom-vocab") return <CustomVocab />;
  if (id === "addition-table" || id === "multiplication-table") return <TableQuiz mult={id.startsWith("mult")} />;
  if (id === "calculus") return <Runner id={id} title="Calculus" variants={[...CALC_KINDS]} gen={(seed, n, v) => { const r = mulberry32(seed); return Array.from({ length: n }, () => makeCalcProblem(r, v)); }} />;
  if (id === "hsm") return <Runner id={id} title="High School & Middle School Math" variants={HSM_KINDS} gen={(seed, n, v) => { const r = mulberry32(seed); return Array.from({ length: n }, () => makeHsmProblem(r, v)); }} />;
  if (id === "actuarial") return <Runner id={id} title="Actuarial Exams" variants={ACTUARIAL_KINDS} gen={(seed, n, v) => { const r = mulberry32(seed); return Array.from({ length: n }, () => makeActuarialProblem(r, v)); }} />;
  if (id === "mathcounts") return <Runner id={id} title="MATHCOUNTS Drills" variants={MATHCOUNTS_KINDS} gen={(seed, n, v) => { const r = mulberry32(seed); return Array.from({ length: n }, () => makeMathcountsProblem(r, MATHCOUNTS_KINDS[v])); }} />;
  const moe = MOE_TESTS.find((m) => m.id === id);
  if (moe) return <Runner id={id} title={`${moe.title} — maths online (${moe.type})`} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => moe.gen(r)); }} />;
  const suite = SUITES[id];
  if (suite && id === "mathcounts-bank") return <Runner id={id} title={suite.title} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, (_, i) => { const p = suite.gen(r); return { ...p, prompt: `Problem ${i + 1} of 157: ${p.prompt}` }; }); }} />;
  if (suite) return <Runner id={id} title={suite.title} timed={suite.timed} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => suite.gen(r)); }} />;
  const vocab = VOCAB_LISTS[id];
  if (vocab) { const blocks = Math.ceil(vocab.rows.length / 30);
    const variants = ["Random words (any)", ...Array.from({ length: blocks }, (_, i) => `Words ${i * 30 + 1} to ${Math.min((i + 1) * 30, vocab.rows.length)}`)];
    return <Runner id={id} title={vocab.title} variants={variants} counts={[10, 20, 30, 40, 50]} gen={(seed, n, v) => { const r = mulberry32(seed); const rows = v === 0 ? vocab.rows : vocab.rows.slice((v - 1) * 30, (v - 1) * 30 + 30); return Array.from({ length: n }, () => vocabProblem(r, rows)); }} />; }
  if (id === "dmv") return <Runner id={id} title="California Written Driving Test" counts={[10, 20, 30, 40]} gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => dmvProblem(r)); }} />;
  return <main className="wrap"><h1>Test not found</h1><p><a href="/">Back to all tests</a></p></main>;
}

function CustomVocab() {
  const [rows, setRows] = useState<string[][] | null>(null); const [err, setErr] = useState("");
  const [mode, setMode] = useState<"defs" | "french" | "spanish" | "german" | "sat">("defs"); const [note, setNote] = useState("");
  const MAX = 1024 * 1024; // 1 MB cap, parsed locally only (no server upload)
  const onFile = async (f: File) => {
    if (f.size > MAX) { setErr("File too large (1 MB max)."); return; }
    const text = await f.text();
    if (mode === "defs") {
      const parsed = text.split(/\r?\n/).map((l) => l.split(/\t|,| {2,}/).map((s) => s.trim())).filter((p) => p.length >= 2 && p[0] && p[1]).slice(0, 5000) as string[][];
      if (parsed.length < 10) { setErr("Need at least 10 lines of “word <tab> definition”."); return; }
      setErr(""); setNote(""); setRows(parsed); return;
    }
    // Translate mode: file has one English word per line (or word first);
    // definitions/translations are looked up in the built-in lists.
    const dict = new Map(VOCAB_LISTS["vocab-" + mode].rows.map(([w, d]) => [w.toLowerCase(), d]));
    const words = text.split(/\r?\n/).map((l) => l.split(/\t|,| {2,}/)[0].trim()).filter(Boolean).slice(0, 5000);
    const found: string[][] = []; let missing = 0;
    for (const w of words) { const d = dict.get(w.toLowerCase()); if (d) found.push([w, d]); else missing++; }
    if (found.length < 10) { setErr(`Only ${found.length} of your words were found in the ${mode} list — need at least 10. Try words from that list.`); return; }
    setErr(""); setNote(`${found.length} words translated${missing ? `, ${missing} not in the list and skipped` : ""}.`); setRows(found);
  };
  if (rows) return <><Runner id="custom-vocab" title="Your Vocabulary List" gen={(seed, n) => { const r = mulberry32(seed); return Array.from({ length: n }, () => vocabProblem(r, rows, true)); }} />{note && <p className="wrap muted">{note}</p>}</>;
  return (<main className="wrap"><h1>Practice Your Own Vocabulary List</h1><div className="card">
    <p>Choose a text file. It is read only in your browser — nothing is uploaded.</p>
    <label>File type <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label="File type">
      <option value="defs">Word &lt;tab&gt; definition, one per line</option>
      <option value="sat">English words only — look up definitions (SAT list)</option>
      <option value="french">English words only — translate to French</option>
      <option value="spanish">English words only — translate to Spanish</option>
      <option value="german">English words only — translate to German</option>
    </select></label>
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
