"use client";
// Practice your own problem set: a spreadsheet (or pasted rows, or a canned bank's JSON) read in
// the browser only, run with the Runner, never uploaded or recorded. "Share" makes a link that
// carries the whole set in its #fragment (lib/customset.ts).
import { useEffect, useState } from "react";
import Link from "next/link";
import Runner from "@/components/Runner";
import { mulberry32 } from "@/lib/rng";
import { MAX_FILE, MAX_LINK, SAMPLE_CSV, SET_OPTIONS, decodeSet, encodeSet, loadSet, setProblems, type Loaded } from "@/lib/customset";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function CustomSet() {
  const [loaded, setLoaded] = useState<(Loaded & { shared?: boolean }) | null>(null);
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(""), [paste, setPaste] = useState("");
  const [link, setLink] = useState<{ url?: string; note: string } | null>(null);
  const [run, setRun] = useState(0); // remounts the Runner for a new set

  // A shared set: #s=<code> (on load, and when a link is opened in a tab already on this page).
  useEffect(() => {
    const open = () => {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("s");
      if (!code) return;
      setBusy(true); setErr(""); setLink(null);
      decodeSet(code).then((x) => { if ("error" in x) { setErr(x.error); setLoaded(null); } else { setLoaded({ ...x, shared: true }); setRun((n) => n + 1); } }).finally(() => setBusy(false));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const use = (text: string, name = title) => {
    setErr(""); setLink(null);
    const x = loadSet(text, name.trim() || "Your problem set");
    if ("error" in x) { setErr(x.error); return; }
    setLoaded(x); setRun((n) => n + 1);
  };
  const onFile = async (f: File) => {
    if (f.size > MAX_FILE) { setErr("That file is over 1 MB."); return; }
    const name = title.trim() || f.name.replace(/\.[a-z]+$/i, "").replace(/[-_]+/g, " ");
    setTitle(name);
    use(await f.text(), name);
  };
  const share = async () => {
    if (!loaded) return;
    const code = await encodeSet(loaded.set);
    if (code.length > MAX_LINK) { setLink({ note: `This set is too big for a link (${Math.round(code.length / 1000)} kB; the limit is ${MAX_LINK / 1000} kB). Share the spreadsheet file instead.` }); return; }
    const url = `${window.location.origin}/test/custom-set#s=${code}`;
    let copied = false;
    try { await navigator.clipboard.writeText(url); copied = true; } catch { /* shown below to copy by hand */ }
    setLink({ url, note: copied ? "Link copied. Anyone who opens it gets this set, in their own browser." : "Copy this link:" });
  };

  if (busy) return <main className="wrap wrapNarrow"><p className="muted">Opening the problem set…</p></main>;
  if (loaded) {
    const n = loaded.set.items.length;
    const counts = [...new Set([...[5, 10, 15, 20, 30].filter((c) => c < n), n])];
    return <>
      <div className="wrap" style={{ paddingBottom: 0 }}>
        {loaded.shared
          ? <p className="card small" role="note">A shared problem set: <strong>{loaded.set.title}</strong>. It was written by whoever sent you the link, not by saab.org, and it isn&apos;t saved in your progress.</p>
          : <div className="card small">
              <p style={{ marginTop: 0 }}><strong>{n} {n === 1 ? "problem" : "problems"} ready</strong>{loaded.skipped.length ? `; ${loaded.skipped.length} skipped` : ""}. Nothing was uploaded, and runs of your own set aren&apos;t saved in your progress.</p>
              {loaded.skipped.length > 0 && <details><summary>Why some were skipped</summary><ul>{loaded.skipped.map((s, i) => <li key={i}><strong>{s.where}</strong>: {s.why}</li>)}</ul></details>}
              <div className="row">
                <button type="button" onClick={share}>Share this set as a link</button>
                <button type="button" onClick={() => { setLoaded(null); setLink(null); history.replaceState(null, "", window.location.pathname); }}>Load another set</button>
              </div>
              {link && <p>{link.note}{link.url && <><br /><input readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Share link" style={{ width: "100%" }} /></>}</p>}
            </div>}
      </div>
      <Runner key={run} id="custom-set" title={loaded.shared ? `Shared set (not by saab.org): ${loaded.set.title}` : loaded.set.title} counts={counts} options={SET_OPTIONS} shareable={false}
        gen={async (seed, k, o) => setProblems(loaded.set, mulberry32(seed), k, o)} />
    </>;
  }
  return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">← All tests</Link>
      <h1>Practice Your Own Problem Set</h1>
      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>Write problems in a spreadsheet, one row per problem, and practise them here with hints, solutions, multiple choice or typed answers, and printing. The file is read only in your browser: nothing is uploaded.</p>
        <p><button type="button" onClick={() => download("problem-set-sample.csv", SAMPLE_CSV)}>Download the sample spreadsheet</button> <span className="muted small">Open it in Google Sheets, Excel or LibreOffice, replace the problems with yours, and save it as CSV.</span></p>
        <label className="small">Title <input value={title} placeholder="Chapter 4 review" onChange={(e) => setTitle(e.target.value)} style={{ width: "18rem" }} /></label>
        <label className="fileDrop">
          <strong>Choose a spreadsheet (.csv or .tsv, max 1 MB)</strong>
          <input type="file" accept=".csv,.tsv,.txt,.json,text/csv" aria-label="Problem set file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
        </label>
        <details>
          <summary>Or paste rows copied from a spreadsheet</summary>
          <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} className="pasteRows" aria-label="Pasted rows" placeholder={"id\tprompt\tanswer\tsolution\nq1\tWhat is $6 \\times 7$?\t42\t$6 \\times 7 = 42$."} style={{ width: "100%", fontFamily: "ui-monospace, monospace" }} />
          <button type="button" className="primary" disabled={!paste.trim()} onClick={() => use(paste)}>Use these problems</button>
        </details>
        {err && <p role="alert" className="warn">{err}</p>}
        <details>
          <summary>How to write the spreadsheet</summary>
          <ul className="small">
            <li>The first row names the columns. Only <code>id</code> (a short name for each problem, like <code>q1</code>), <code>prompt</code> and <code>answer</code> are needed; add <code>solution</code>, <code>hint</code> or <code>steps</code> to help.</li>
            <li><strong>Answers</strong>: a number (<code>42</code>), a fraction (<code>3/4</code>), words (one accepted answer per line in the cell), or several numbers (<code>x = 3</code>, one per line).</li>
            <li><strong>Multiple choice</strong>: put the choices in <code>choices</code>, one per line in the cell (Alt+Enter), and the right letter in <code>correct</code> (<code>B</code>, or <code>A, C</code> for several). <code>why_wrong</code> lines like <code>B: …</code> explain a wrong pick. Or give a typed problem a few wrong answers in <code>distractors</code> so it can be asked either way.</li>
            <li><strong>Math</strong>: write it between dollar signs, <code>$\frac{"{3}{4}"}$</code>, <code>$x^2$</code>, <code>$6 \times 7$</code>; write money as <code>\$3</code>.</li>
            <li><strong>Other versions</strong>: more rows with the same <code>id</code> and <code>variant</code> 1, 2, … give the same problem with other numbers.</li>
            <li>Spreadsheets turn <code>1/2</code> into a date: format the answer column as plain text first.</li>
          </ul>
        </details>
      </div>
    </main>
  );
}
