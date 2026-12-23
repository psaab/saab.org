"use client";
// Practice your own problem set: a spreadsheet (or pasted rows, or a canned bank's JSON) read in
// the browser only, run with the Runner, never uploaded or recorded. "Share" makes a link that
// carries the whole set in its #fragment (lib/customset.ts).
import { useEffect, useState } from "react";
import Link from "@/components/Link";
import Runner from "@/components/Runner";
import { mulberry32 } from "@/lib/rng";
import { useT } from "@/lib/lang";
import { MAX_FILE, MAX_LINK, SAMPLE_CSV, SET_OPTIONS, decodeSet, encodeSet, loadSet, setProblems, type Loaded } from "@/lib/customset";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function CustomSet() {
  const { t, tx } = useT();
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
      decodeSet(code).then((x) => { if ("error" in x) { setErr(t(x.error)); setLoaded(null); } else { setLoaded({ ...x, shared: true }); setRun((n) => n + 1); } }).finally(() => setBusy(false));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const use = (text: string, name = title) => {
    setErr(""); setLink(null);
    const x = loadSet(text, name.trim() || t("Your problem set"));
    if ("error" in x) { setErr(t(x.error)); return; }
    setLoaded(x); setRun((n) => n + 1);
  };
  const onFile = async (f: File) => {
    if (f.size > MAX_FILE) { setErr(t("That file is over 1 MB.")); return; }
    const name = title.trim() || f.name.replace(/\.[a-z]+$/i, "").replace(/[-_]+/g, " ");
    setTitle(name);
    use(await f.text(), name);
  };
  const share = async () => {
    if (!loaded) return;
    const code = await encodeSet(loaded.set);
    if (code.length > MAX_LINK) { setLink({ note: t("This set is too big for a link ({size} kB; the limit is {max} kB). Share the spreadsheet file instead.", { size: Math.round(code.length / 1000), max: MAX_LINK / 1000 }) }); return; }
    const url = `${window.location.origin}/test/custom-set#s=${code}`;
    let copied = false;
    try { await navigator.clipboard.writeText(url); copied = true; } catch { /* shown below to copy by hand */ }
    setLink({ url, note: copied ? t("Link copied. Anyone who opens it gets this set, in their own browser.") : t("Copy this link:") });
  };

  if (busy) return <main className="wrap wrapNarrow"><p className="muted">{t("Opening the problem set…")}</p></main>;
  if (loaded) {
    const n = loaded.set.items.length;
    const counts = [...new Set([...[5, 10, 15, 20, 30].filter((c) => c < n), n])];
    return <>
      <div className="wrap" style={{ paddingBottom: 0 }}>
        {loaded.shared
          ? <p className="card small" role="note">{tx("A shared problem set: {title}. It was written by whoever sent you the link, not by saab.org, and it isn't saved in your progress.", { title: <strong>{loaded.set.title}</strong> })}</p>
          : <div className="card small">
              <p style={{ marginTop: 0 }}>{loaded.skipped.length
                ? tx("{ready}; {k} skipped. Nothing was uploaded, and runs of your own set aren't saved in your progress.", { ready: <strong>{n === 1 ? t("1 problem ready") : t("{n} problems ready", { n })}</strong>, k: loaded.skipped.length })
                : tx("{ready}. Nothing was uploaded, and runs of your own set aren't saved in your progress.", { ready: <strong>{n === 1 ? t("1 problem ready") : t("{n} problems ready", { n })}</strong> })}</p>
              {loaded.skipped.length > 0 && <details><summary>{t("Why some were skipped")}</summary><ul>{loaded.skipped.map((s, i) => <li key={i}><strong>{s.where}</strong>: {s.why}</li>)}</ul></details>}
              <div className="row">
                <button type="button" onClick={share}>{t("Share this set as a link")}</button>
                <button type="button" onClick={() => { setLoaded(null); setLink(null); history.replaceState(null, "", window.location.pathname); }}>{t("Load another set")}</button>
              </div>
              {link && <p>{link.note}{link.url && <><br /><input readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label={t("Share link")} style={{ width: "100%" }} /></>}</p>}
            </div>}
      </div>
      <Runner key={run} id="custom-set" title={loaded.shared ? t("Shared set (not by saab.org): {title}", { title: loaded.set.title }) : loaded.set.title} counts={counts} options={SET_OPTIONS} shareable={false}
        gen={async (seed, k, o) => setProblems(loaded.set, mulberry32(seed), k, o)} />
    </>;
  }
  return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">{t("← All tests")}</Link>
      <h1>{t("Practice Your Own Problem Set")}</h1>
      <div className="card">
        <p className="muted" style={{ marginTop: 0 }}>{t("Write problems in a spreadsheet, one row per problem, and practise them here with hints, solutions, multiple choice or typed answers, and printing. The file is read only in your browser: nothing is uploaded.")}</p>
        <p><button type="button" onClick={() => download("problem-set-sample.csv", SAMPLE_CSV)}>{t("Download the sample spreadsheet")}</button> <span className="muted small">{t("Open it in Google Sheets, Excel or LibreOffice, replace the problems with yours, and save it as CSV.")}</span></p>
        <label className="small">{t("Title")} <input value={title} placeholder={t("Chapter 4 review")} onChange={(e) => setTitle(e.target.value)} style={{ width: "18rem" }} /></label>
        <label className="fileDrop">
          <strong>{t("Choose a spreadsheet (.csv or .tsv, max 1 MB)")}</strong>
          <input type="file" accept=".csv,.tsv,.txt,.json,text/csv" aria-label={t("Problem set file")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
        </label>
        <details>
          <summary>{t("Or paste rows copied from a spreadsheet")}</summary>
          <textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} className="pasteRows" aria-label={t("Pasted rows")} placeholder={"id\tprompt\tanswer\tsolution\nq1\tWhat is $6 \\times 7$?\t42\t$6 \\times 7 = 42$."} style={{ width: "100%", fontFamily: "ui-monospace, monospace" }} />
          <button type="button" className="primary" disabled={!paste.trim()} onClick={() => use(paste)}>{t("Use these problems")}</button>
        </details>
        {err && <p role="alert" className="warn">{err}</p>}
        <details>
          <summary>{t("How to write the spreadsheet")}</summary>
          <ul className="small">
            <li>{tx("The first row names the columns. Only {id} (a short name for each problem, like {q1}), {prompt} and {answer} are needed; add {solution}, {hint} or {steps} to help.", { id: <code>id</code>, q1: <code>q1</code>, prompt: <code>prompt</code>, answer: <code>answer</code>, solution: <code>solution</code>, hint: <code>hint</code>, steps: <code>steps</code> })}</li>
            <li>{tx("{b}: a number ({num}), a fraction ({frac}), words (one accepted answer per line in the cell), or several numbers ({several}, one per line).", { b: <strong>{t("Answers")}</strong>, num: <code>42</code>, frac: <code>3/4</code>, several: <code>x = 3</code> })}</li>
            <li>{tx("{b}: put the choices in {choices}, one per line in the cell (Alt+Enter), and the right letter in {correct} ({one}, or {many} for several). {why} lines like {line} explain a wrong pick. Or give a typed problem a few wrong answers in {distractors} so it can be asked either way.", { b: <strong>{t("Multiple choice")}</strong>, choices: <code>choices</code>, correct: <code>correct</code>, one: <code>B</code>, many: <code>A, C</code>, why: <code>why_wrong</code>, line: <code>B: …</code>, distractors: <code>distractors</code> })}</li>
            <li>{tx("{b}: write it between dollar signs, {frac}, {power}, {times}; write money as {money}.", { b: <strong>{t("Math")}</strong>, frac: <code>$\frac{"{3}{4}"}$</code>, power: <code>$x^2$</code>, times: <code>$6 \times 7$</code>, money: <code>\$3</code> })}</li>
            <li>{tx("{b}: more rows with the same {id} and {variant} 1, 2, … give the same problem with other numbers.", { b: <strong>{t("Other versions")}</strong>, id: <code>id</code>, variant: <code>variant</code> })}</li>
            <li>{tx("Spreadsheets turn {half} into a date: format the answer column as plain text first.", { half: <code>1/2</code> })}</li>
          </ul>
        </details>
      </div>
    </main>
  );
}
