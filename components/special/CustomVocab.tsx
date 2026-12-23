"use client";
// Practice your own word list. The file is read in the browser only (1 MB cap,
// never uploaded) — replaces the original fup.cgi/fup2.cgi server uploads.
import { useState } from "react";
import Link from "@/components/Link";
import Runner from "@/components/Runner";
import { mulberry32 } from "@/lib/rng";
import { VOCAB_LANG, loadVocab, vocabTest, type Rows } from "@/lib/banks";
import { lookUpDictionary } from "@/lib/dictionary";
import { useT } from "@/lib/lang";

const MAX = 1024 * 1024;
type Mode = "defs" | "dict" | "vocab-french" | "vocab-spanish" | "vocab-german";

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
  const { t } = useT();
  const [rows, setRows] = useState<{ rows: Rows; lang?: string } | null>(null);
  const [err, setErr] = useState(""); const [note, setNote] = useState("");
  const [mode, setMode] = useState<Mode>("defs");
  const onFile = async (f: File) => {
    setErr(""); setNote("");
    if (f.size > MAX) { setErr(t("File too large (1 MB max).")); return; }
    const text = await f.text();
    if (mode === "defs") {
      const parsed = parseList(text);
      if (parsed.length < 5 || new Set(parsed.map((p) => p[1])).size < 5) { setErr(t("Need at least 5 lines of “word <tab> definition” with different definitions.")); return; }
      setRows({ rows: parsed }); return;
    }
    // Word-only list: look each word up (like the original: trimmed, de-duplicated).
    const words = [...new Map(text.split(/\r?\n/).map((l) => l.split(/\t|,/)[0].trim()).filter(Boolean)
      .map((w) => [w.toLowerCase(), w] as const)).values()].slice(0, 5000);
    let dict = new Map<string, string>();
    if (mode === "dict") {
      try { dict = await lookUpDictionary(words); } catch { setErr(t("Could not load the dictionary. Check your connection and try again.")); return; }
    } else for (const [w, d] of await loadVocab(mode)) if (!dict.has(w.toLowerCase())) dict.set(w.toLowerCase(), d);
    const found: Rows = []; let missing = 0;
    for (const w of words) { const d = dict.get(w.toLowerCase()); if (d) found.push([w, d]); else missing++; }
    if (found.length < 5 || new Set(found.map((f) => f[1])).size < 5) {
      setErr(mode === "dict" ? t("Only {n} of your words are in the dictionary — need at least 5.", { n: found.length }) : t("Only {n} of your words are in that list — need at least 5.", { n: found.length }));
      return;
    }
    setNote(!missing ? t("{n} words found.", { n: found.length })
      : mode === "dict" ? t("{n} words found; {m} not in the dictionary were skipped.", { n: found.length, m: missing })
      : t("{n} words found; {m} not in that list were skipped.", { n: found.length, m: missing }));
    setRows({ rows: found, lang: mode === "dict" ? undefined : VOCAB_LANG[mode] });
  };
  if (rows) return <>
    {note && <p className="wrap muted" style={{ paddingBottom: 0 }}>{note}</p>}
    <Runner id="custom-vocab" title="Your Vocabulary List" counts={[10, 20, 30, 40, 50]}
      gen={(seed, n) => vocabTest(mulberry32(seed), rows.rows, Math.min(n, rows.rows.length), rows.lang)} />
  </>;
  return (<main className="wrap wrapNarrow"><Link href="/" className="crumb">{t("← All tests")}</Link><h1>{t("Practice Your Own Vocabulary List")}</h1><div className="card">
    <p className="muted" style={{ marginTop: 0 }}>{t("Choose a text file. It is read only in your browser — nothing is ever uploaded.")}</p>
    <label><strong>{t("What is in the file?")}</strong> <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
      <option value="defs">{t("Word and definition on each line (tab, “ - ”, “:” or comma between them)")}</option>
      <option value="dict">{t("English words only — look up definitions (dictionary of 167,190 words)")}</option>
      <option value="vocab-french">{t("English words only — translate to French")}</option>
      <option value="vocab-spanish">{t("English words only — translate to Spanish")}</option>
      <option value="vocab-german">{t("English words only — translate to German")}</option>
    </select></label>
    <label className="fileDrop">
      <strong>{t("Choose a vocabulary file (.txt, .csv, .tsv, .all — max 1 MB)")}</strong>
      <input type="file" accept=".txt,.csv,.tsv,.all" aria-label={t("Vocabulary file")} onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
    </label>
    {err && <p role="alert" className="warn">{err}</p>}</div></main>);
}
