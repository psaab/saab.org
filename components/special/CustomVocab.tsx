"use client";
// Practice your own word list. The file is read in the browser only (1 MB cap,
// never uploaded) — replaces the original fup.cgi/fup2.cgi server uploads.
import { useState } from "react";
import Link from "next/link";
import Runner from "@/components/Runner";
import { mulberry32 } from "@/lib/rng";
import { VOCAB_LANG, loadVocab, vocabTest, type Rows } from "@/lib/banks";

const MAX = 1024 * 1024;
type Mode = "defs" | "dict" | "vocab-french" | "vocab-spanish" | "vocab-german";

// The original's dictionary (Webster 1913, 167,190 words) as public/dict/<letter>.json,
// fetched only for the letters a list needs (scripts/import-data.py).
async function lookUpDictionary(words: string[]): Promise<Map<string, string>> {
  const letters = [...new Set(words.map((w) => w[0]?.toLowerCase()).filter((c) => c >= "a" && c <= "z"))];
  const out = new Map<string, string>();
  await Promise.all(letters.map(async (c) => {
    const r = await fetch(`/dict/${c}.json`);
    if (!r.ok) throw new Error(`dictionary ${c}: HTTP ${r.status}`);
    const chunk = (await r.json()) as Record<string, string>;
    for (const w of words) if (w[0]?.toLowerCase() === c && chunk[w.toLowerCase()]) out.set(w.toLowerCase(), chunk[w.toLowerCase()]);
  }));
  return out;
}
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
    // Word-only list: look each word up (like the original: trimmed, de-duplicated).
    const words = [...new Map(text.split(/\r?\n/).map((l) => l.split(/\t|,/)[0].trim()).filter(Boolean)
      .map((w) => [w.toLowerCase(), w] as const)).values()].slice(0, 5000);
    let dict = new Map<string, string>();
    if (mode === "dict") {
      try { dict = await lookUpDictionary(words); } catch { setErr("Could not load the dictionary. Check your connection and try again."); return; }
    } else for (const [w, d] of await loadVocab(mode)) if (!dict.has(w.toLowerCase())) dict.set(w.toLowerCase(), d);
    const found: Rows = []; let missing = 0;
    for (const w of words) { const d = dict.get(w.toLowerCase()); if (d) found.push([w, d]); else missing++; }
    const where = mode === "dict" ? "the dictionary" : "that list";
    if (found.length < 5 || new Set(found.map((f) => f[1])).size < 5) { setErr(`Only ${found.length} of your words are in ${where} — need at least 5.`); return; }
    setNote(`${found.length} words found${missing ? `; ${missing} not in ${where} were skipped` : ""}.`);
    setRows({ rows: found, lang: mode === "dict" ? undefined : VOCAB_LANG[mode] });
  };
  if (rows) return <>
    {note && <p className="wrap muted" style={{ paddingBottom: 0 }}>{note}</p>}
    <Runner id="custom-vocab" title="Your Vocabulary List" counts={[10, 20, 30, 40, 50]}
      gen={(seed, n) => vocabTest(mulberry32(seed), rows.rows, Math.min(n, rows.rows.length), rows.lang)} />
  </>;
  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb">← All tests</Link><h1>Practice Your Own Vocabulary List</h1><div className="card">
    <p className="muted" style={{ marginTop: 0 }}>Choose a text file. It is read only in your browser — nothing is ever uploaded.</p>
    <label><strong>What is in the file?</strong> <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
      <option value="defs">Word and definition on each line (tab, “ - ”, “:” or comma between them)</option>
      <option value="dict">English words only — look up definitions (dictionary of 167,190 words)</option>
      <option value="vocab-french">English words only — translate to French</option>
      <option value="vocab-spanish">English words only — translate to Spanish</option>
      <option value="vocab-german">English words only — translate to German</option>
    </select></label>
    <label className="fileDrop">
      <strong>Choose a vocabulary file (.txt, .csv, .tsv, .all — max 1 MB)</strong>
      <input type="file" accept=".txt,.csv,.tsv,.all" aria-label="Vocabulary file" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </label>
    {err && <p role="alert" className="warn">{err}</p>}</div></main>);
}
