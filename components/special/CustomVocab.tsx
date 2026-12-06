"use client";
// Practise your own word list. The file is read in the browser only (1 MB cap,
// never uploaded) — replaces the original fup.cgi/fup2.cgi server uploads.
import { useState } from "react";
import Runner from "@/components/Runner";
import { mulberry32 } from "@/lib/rng";
import { VOCAB_LANG, loadVocab, vocabTest, type Rows } from "@/lib/banks";

const MAX = 1024 * 1024;
type Mode = "defs" | "vocab-sat" | "vocab-french" | "vocab-spanish" | "vocab-german";
// "word<TAB>definition" is the format of the original lists; without a tab,
// the first " - ", " = ", ":" or "," separates word from definition, so
// definitions may themselves contain commas.
export function parseList(text: string): Rows {
  return text.split(/\r?\n/).map((l) => {
    const t = l.trim(); if (!t) return null;
    const m = t.includes("\t") ? t.split("\t") : t.split(/\s+[-=–]\s+|:\s*|,\s*/);
    const w = m[0]?.trim(), d = m.slice(1).join(t.includes("\t") ? " " : ", ").trim();
    return w && d ? [w, d] : null;
  }).filter((x): x is string[] => !!x).slice(0, 5000);
}

export default function CustomVocab() {
  const [rows, setRows] = useState<{ rows: Rows; lang?: string } | null>(null);
  const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [mode, setMode] = useState<Mode>("defs");
  const onFile = async (f: File) => {
    setErr(""); setNote("");
    if (f.size > MAX) { setErr("File too large (1 MB max)."); return; }
    const text = await f.text();
    if (mode === "defs") {
      const parsed = parseList(text);
      if (parsed.length < 5 || new Set(parsed.map((p) => p[1])).size < 5) { setErr("Need at least 5 lines of “word <tab> definition” with different definitions."); return; }
      setRows({ rows: parsed }); return;
    }
    // Word-only list: look each word up in a built-in list.
    const list = await loadVocab(mode), dict = new Map<string, string>();
    for (const [w, d] of list) if (!dict.has(w.toLowerCase())) dict.set(w.toLowerCase(), d);
    const words = text.split(/\r?\n/).map((l) => l.split(/\t|,/)[0].trim()).filter(Boolean).slice(0, 5000);
    const found: Rows = []; let missing = 0;
    for (const w of words) { const d = dict.get(w.toLowerCase()); if (d) found.push([w, d]); else missing++; }
    if (found.length < 5) { setErr(`Only ${found.length} of your words are in that list — need at least 5.`); return; }
    setNote(`${found.length} words found${missing ? `; ${missing} not in the list were skipped` : ""}.`);
    setRows({ rows: found, lang: VOCAB_LANG[mode] });
  };
  if (rows) return <>
    {note && <p className="wrap muted" style={{ paddingBottom: 0 }}>{note}</p>}
    <Runner id="custom-vocab" title="Your Vocabulary List" counts={[10, 20, 30, 40, 50]}
      gen={(seed, n) => vocabTest(mulberry32(seed), rows.rows, Math.min(n, rows.rows.length), rows.lang)} />
  </>;
  return (<main className="wrap"><h1>Practise Your Own Vocabulary List</h1><div className="card">
    <p>Choose a text file. It is read only in your browser — nothing is uploaded.</p>
    <label>What is in the file? <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
      <option value="defs">Word and definition on each line (tab, “ - ”, “:” or comma between them)</option>
      <option value="vocab-sat">English words only — look up definitions (SAT list)</option>
      <option value="vocab-french">English words only — translate to French</option>
      <option value="vocab-spanish">English words only — translate to Spanish</option>
      <option value="vocab-german">English words only — translate to German</option>
    </select></label>
    <input type="file" accept=".txt,.csv,.tsv,.all" aria-label="Vocabulary file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    {err && <p role="alert" className="warn">{err}</p>}</div></main>);
}
