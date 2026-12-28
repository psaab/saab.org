"use client";
// Corrections to the imported problems (MATHCOUNTS, calculus, high school, actuarial, elementary)
// in the web editor: find a problem, correct any text of any version (and make the same change in
// its other versions), hide it, give the French, Spanish and Arabic of new sentences, and commit
// it all at once. What is stored is data/edits/<suite>.json (lib/edits.ts), never the import.
import { useEffect, useMemo, useRef, useState } from "react";
import { SUITES, applyEdits, editsJson, fieldName, fieldsOf, getField, sameChange, setHidden, setText, suiteOf, type EditFile, type Field, type TextEdit } from "@/lib/edits";
import { EDIT_LANGS, LANG_NAME, fileErrors, lineError, linesToAdd, neededLines, variantErrors, type Books, type EditLang } from "@/lib/edits-check";
import { describeEdits, type EditCommit } from "@/lib/github-edits";
import { loadRawBank, plainText, toProblem, type BankItem } from "@/lib/legacy";
import { mulberry32 } from "@/lib/rng";
import { texErrors } from "@/components/MathText";
import ProblemCard from "./ProblemCard";

export interface EditBackend {
  load(): Promise<Record<string, { text: string; file: EditFile }>>;
  books(book: string): Promise<Books>;
  save(c: EditCommit): Promise<{ ok: string } | { errors: string[]; conflict?: boolean }>;
  saveLabel: string;
}
interface At { bank: string; id: string; v: number }
/** "#edit=mathcounts/p553/2": the problem "Edit this problem" on the site asks for (version 2). */
function atHash(): At | null {
  const m = /^#edit=(.+)\/([^/]+)\/(\d+)$/.exec(decodeURIComponent(location.hash));
  return m && suiteOf(m[1]) ? { bank: m[1], id: m[2], v: +m[3] - 1 } : null;
}
const keyOf = (e: object) => JSON.stringify(e);
const MAX = 40;

export default function ImportedBanks({ backend, onDirty }: { backend: EditBackend; onDirty: (d: boolean) => void }) {
  const [saved, setSaved] = useState<Record<string, { text: string; file: EditFile }> | null>(null);
  const [files, setFiles] = useState<Record<string, EditFile>>({});
  const [suite, setSuite] = useState("mathcounts");
  const [raw, setRaw] = useState<Record<string, BankItem[]>>({});
  const [q, setQ] = useState(""), [only, setOnly] = useState<"all" | "corrected" | "hidden">("all");
  const [at, setAt] = useState<At | null>(null);
  const [books, setBooks] = useState<Record<string, Books>>({});
  const [given, setGiven] = useState<Record<string, Partial<Record<EditLang, string>>>>({}); // "<book>\n<key>" → translations
  const [tex, setTex] = useState<Record<string, string[]>>({}); // text → formulas that can't be read
  const [msg, setMsg] = useState<{ ok?: string; errors?: string[]; conflict?: boolean }>({}), [saving, setSaving] = useState(false);
  const [swap, setSwap] = useState({ a: "", b: "" }), [note, setNote] = useState("");
  const editor = useRef<HTMLElement>(null);

  const load = async () => {
    try { const s = await backend.load(); setSaved(s); setFiles(Object.fromEntries(Object.entries(s).map(([k, x]) => [k, x.file]))); } catch (e) { setSaved({}); setMsg({ errors: [(e as Error).message] }); }
  };
  useEffect(() => { load(); const h = atHash(); if (h) { setSuite(suiteOf(h.bank)!); setAt(h); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    for (const b of SUITES[suite].banks) if (!raw[b]) loadRawBank(b).then((items) => setRaw((r) => ({ ...r, [b]: items })), () => setMsg({ errors: [`The problems of ${b} did not load: check the connection and reload the page.`] }));
  }, [suite]); // eslint-disable-line react-hooks/exhaustive-deps

  const file = files[suite], ready = SUITES[suite].banks.every((b) => raw[b]);
  const banks = useMemo(() => (ready && file ? SUITES[suite].banks.map((b) => ({ bank: b, items: applyEdits(b, raw[b], file, false) })) : []), [ready, file, suite, raw]);
  const marks = useMemo(() => ({ fixed: new Set(file?.texts.map((e) => `${e.bank}/${e.id}`)), hidden: new Set(file?.hidden.map((e) => `${e.bank}/${e.id}`)) }), [file]);
  // Unsaved text edits, everywhere: what was imported (or saved before) → what it says now.
  const changes = useMemo(() => Object.entries(files).flatMap(([s, f]) => {
    const was = new Set(saved?.[s]?.file.texts.map(keyOf)), before = new Map(saved?.[s]?.file.texts.map((e) => [`${e.bank}/${e.id}/${e.v}/${e.f}`, e.to]));
    return f.texts.filter((e) => !was.has(keyOf(e))).map((e) => ({ ...e, suite: s, from: before.get(`${e.bank}/${e.id}/${e.v}/${e.f}`) ?? e.from }));
  }), [files, saved]);
  const dirty = Object.keys(files).filter((s) => saved?.[s] && keyOf(files[s]) !== keyOf(saved[s].file));
  const isDirty = dirty.length > 0;
  useEffect(() => { onDirty(isDirty); }, [isDirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const usedBooks = [...new Set(changes.map((c) => SUITES[c.suite].book))].join();
  useEffect(() => {
    for (const b of usedBooks.split(",").filter(Boolean)) if (!books[b]) backend.books(b).then((x) => setBooks((o) => ({ ...o, [b]: x })), (e) => setMsg({ errors: [`The ${b} phrase books did not load: ${(e as Error).message}`] }));
  }, [usedBooks]); // eslint-disable-line react-hooks/exhaustive-deps
  const inBook = (b: string) => changes.filter((c) => SUITES[c.suite].book === b);
  const needed = useMemo(() => usedBooks.split(",").filter((b) => books[b]).flatMap((b) => neededLines(inBook(b), books[b]).map((n) => ({ ...n, book: b, k: `${b}\n${n.key}` }))), [changes, books, usedBooks]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every changed text's formulas, read by MathJax a moment after typing stops.
  useEffect(() => {
    const todo = [...new Set(changes.map((c) => c.to))].filter((t) => !(t in tex));
    if (!todo.length) return;
    const h = setTimeout(async () => { for (const t of todo) { const e = await texErrors(t).catch((x) => [(x as Error).message]); setTex((o) => ({ ...o, [t]: e })); } }, 400);
    return () => clearTimeout(h);
  }, [changes]); // eslint-disable-line react-hooks/exhaustive-deps

  const problems = useMemo(() => {
    const out: { bank: string; id: string; v: number; what: string }[] = [], seen = new Map<string, TextEdit[]>();
    for (const c of changes) { const k = `${c.bank}/${c.id}/${c.v}`; seen.set(k, [...(seen.get(k) ?? []), c]); }
    for (const list of seen.values()) {
      const { bank, id, v } = list[0], it = raw[bank] && applyEdits(bank, raw[bank], files[suiteOf(bank)!], false).find((x) => x.id === id);
      if (!it) continue;
      for (const e of variantErrors(it.v[v], list.map((x) => x.f))) out.push({ bank, id, v, what: e });
      for (const x of list) for (const e of tex[x.to] ?? []) out.push({ bank, id, v, what: `${fieldName(x.f)}: a formula can't be read: ${e}` });
    }
    return out;
  }, [changes, tex, raw]); // eslint-disable-line react-hooks/exhaustive-deps
  const whole = dirty.flatMap((s) => fileErrors(files[s], (b) => SUITES[s].banks.includes(b)));
  const untranslated = needed.flatMap((n) => n.langs.filter((l) => lineError(n.key, given[n.k]?.[l] ?? "")));
  const checking = changes.some((c) => !(c.to in tex)) || usedBooks.split(",").some((b) => b && !books[b]);

  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), out: { bank: string; it: BankItem }[] = [];
    for (const { bank, items } of banks) for (const it of items) {
      const k = `${bank}/${it.id}`;
      if ((only === "corrected" && !marks.fixed.has(k)) || (only === "hidden" && !marks.hidden.has(k))) continue;
      if (words.length) {
        const hay = `${bank} ${it.id} ${it.v.map((v) => [v.q, v.a, v.s, ...v.d].join(" ")).join(" ")}`.toLowerCase(), bare = plainText(hay);
        if (!words.every((w) => hay.includes(w) || bare.includes(w))) continue;
      }
      out.push({ bank, it });
    }
    return out;
  }, [banks, q, only, marks]);

  const change = (f: (x: EditFile) => EditFile) => { setFiles((o) => ({ ...o, [suite]: f(o[suite]) })); setMsg({}); };
  const open = (a: At) => { setAt(a); setNote(""); setSwap({ a: "", b: "" }); requestAnimationFrame(() => editor.current?.scrollIntoView({ block: "start" })); };
  const rawItem = at && raw[at.bank]?.find((x) => x.id === at.id), item = at && banks.find((b) => b.bank === at.bank)?.items.find((x) => x.id === at.id);
  const v = item?.v[at!.v];
  const put = (k: number, f: Field, to: string) => change((x) => setText(x, at!.bank, at!.id, k, rawItem!.v[k], f, to));
  const spread = (f: Field) => {
    const from = getField(rawItem!.v[at!.v], f)!, to = getField(v!, f)!;
    let n = 0; const skipped: number[] = [];
    let x = files[suite];
    rawItem!.v.forEach((r, k) => {
      if (k === at!.v) return;
      const was = getField(r, f), next = was === undefined ? null : sameChange(from, to, was);
      if (next === null) skipped.push(k + 1); else { x = setText(x, at!.bank, at!.id, k, r, f, next); n++; }
    });
    change(() => x);
    setNote(`${fieldName(f)}: made the same change in ${n} other version${n === 1 ? "" : "s"}.${skipped.length ? ` Not in version ${skipped.join(", ")}, where that place wasn't found: correct it there by hand.` : ""}`);
  };
  const replaceAll = () => {
    let x = files[suite], n = 0;
    item!.v.forEach((w, k) => { for (const f of fieldsOf(w)) { const t = getField(w, f)!; if (t.includes(swap.a)) { x = setText(x, at!.bank, at!.id, k, rawItem!.v[k], f, t.split(swap.a).join(swap.b)); n++; } } });
    change(() => x);
    setNote(n ? `Replaced in ${n} text${n === 1 ? "" : "s"} of this problem's versions.` : "That text is in no version of this problem (it must match exactly, tags included).");
  };

  const save = async () => {
    setSaving(true); setMsg({});
    const lines = usedBooks.split(",").filter(Boolean).flatMap((b) => EDIT_LANGS.map((lang) => {
      const mine = Object.fromEntries(needed.filter((n) => n.book === b && n.langs.includes(lang)).map((n) => [n.key, given[n.k]![lang]!]));
      return { lang, book: b, add: linesToAdd(inBook(b), mine, books[b][lang], lang) };
    }));
    const head = dirty.map((s) => describeEdits(saved![s].file, files[s])).join("; ");
    const r = await backend.save({ files: dirty.map((s) => ({ suite: s, before: saved![s].text, file: files[s] })), lines, message: head[0].toUpperCase() + head.slice(1) })
      .catch((e): { errors: string[]; conflict?: boolean } => ({ errors: [(e as Error).message] }));
    setSaving(false);
    if ("errors" in r) { setMsg(r); return; }
    setMsg({ ok: r.ok }); setGiven({});
    // (What was committed is what is on the branch now; asking GitHub again at once can still give the old files.)
    setSaved((o) => ({ ...o!, ...Object.fromEntries(dirty.map((s) => [s, { text: editsJson(files[s]), file: files[s] }])) }));
    setBooks((o) => { const n = { ...o }; for (const l of lines) n[l.book] = { ...n[l.book], [l.lang]: { ...n[l.book][l.lang], ...l.add } }; return n; });
  };

  if (!saved) return <p className="muted">Loading…</p>;
  const isHidden = at && marks.hidden.has(`${at.bank}/${at.id}`), why = at && file?.hidden.find((h) => h.bank === at.bank && h.id === at.id)?.why;
  return (
    <>
      <p className="small">Problems imported from the original site. A correction is kept apart from the import, so it survives a re-import and can always be undone.</p>
      <div className="row">
        <label>Problems <select value={suite} onChange={(e) => { setSuite(e.target.value); setAt(null); }}>{Object.entries(SUITES).map(([k, s]) => <option key={k} value={k}>{s.title}</option>)}</select></label>
        <label>Find <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="words, a number, or p553" style={{ width: "18rem" }} /></label>
        <div className="segmented" role="group" aria-label="Show">{(["all", "corrected", "hidden"] as const).map((s) => <button key={s} type="button" aria-pressed={only === s} onClick={() => setOnly(s)}>{s}</button>)}</div>
      </div>
      {!ready ? <p className="muted">Loading the problems…</p> : <p className="muted small">{found.length} problem{found.length === 1 ? "" : "s"}{found.length > MAX ? `, the first ${MAX} shown: search to narrow them` : ""}</p>}
      <div className={`adminSources${at ? " edList" : ""}`}>
        {found.slice(0, MAX).map(({ bank, it }) => {
          const k = `${bank}/${it.id}`;
          return <button key={k} type="button" className={`adminSrc${at?.bank === bank && at.id === it.id ? " isSel" : ""}`} onClick={() => open({ bank, id: it.id, v: 0 })}>
            <strong>{it.id}{marks.hidden.has(k) ? " · hidden" : marks.fixed.has(k) ? " · corrected" : ""}</strong>
            <span>{bank.includes("/") ? `${bank.split("/")[1]} · ` : ""}{plainText(it.v[0].q).replace(/\\[()[\]]/g, "").slice(0, 70)}…</span></button>;
        })}
      </div>
      {at && ready && !item && <p className="warn">{at.bank} {at.id} is not in the imported problems.</p>}
      {at && item && rawItem && v && (
        <section ref={editor} className="card cedCard" aria-label={`Problem ${at.id}`}>
          <h2 style={{ marginTop: 0 }}>{at.id} <span className="muted small"><code>{at.bank}</code> · {item.v.length} stored version{item.v.length === 1 ? "" : "s"}, the same problem with other numbers</span></h2>
          <div className="segmented" role="group" aria-label="Version">
            {item.v.map((_, k) => <button key={k} type="button" aria-pressed={k === at.v} onClick={() => setAt({ ...at, v: k })}>Version {k + 1}{file!.texts.some((e) => e.bank === at.bank && e.id === at.id && e.v === k) ? " ✎" : ""}</button>)}
          </div>
          {problems.filter((p) => p.bank === at.bank && p.id === at.id).map((p, i) => <p key={i} className="adminFlag">✗ Version {p.v + 1}: {p.what}</p>)}
          {note && <p className="ok small" role="status">{note}</p>}
          <div className="cedWrap">
            <div className="cedForm">
              {fieldsOf(v).map((f) => {
                const now = getField(v, f)!, was = getField(rawItem.v[at.v], f)!, touched = now !== was;
                return (
                  <div key={`${at.v}${f}`} className="cedFull">
                    <label htmlFor={`ed-${f}`}>{fieldName(f)}{touched && <strong className="warn"> (corrected)</strong>}</label>
                    <textarea id={`ed-${f}`} className="cedRaw" spellCheck rows={Math.min(12, Math.max(1, Math.ceil(now.length / 62)))} value={now} onChange={(e) => put(at.v, f, e.target.value)} />
                    {touched && <div className="row small">
                      {item.v.length > 1 && <button type="button" onClick={() => spread(f)}>Same change in the other versions</button>}
                      <button type="button" onClick={() => put(at.v, f, was)}>Back to the original</button>
                      <details><summary>Original</summary><p className="cedRaw">{was}</p></details>
                    </div>}
                  </div>
                );
              })}
              <p className="muted small">Formulas are LaTeX between <code>\(</code> and <code>\)</code>; <code>&lt;br&gt;</code> starts a new line; write <code>&amp;lt;</code> for &lt; and <code>&amp;amp;</code> for &amp;.</p>
              <fieldset className="cedAnswer"><legend className="small">Replace in every version and every text</legend>
                <div className="row"><label>Find <input value={swap.a} onChange={(e) => setSwap({ ...swap, a: e.target.value })} /></label><label>Replace with <input value={swap.b} onChange={(e) => setSwap({ ...swap, b: e.target.value })} /></label>
                  <button type="button" disabled={!swap.a} onClick={replaceAll}>Replace</button></div>
              </fieldset>
              {at.bank !== "mathcounts157" && <div className="cedAnswer">
                <label className="edHide"><input type="checkbox" checked={!!isHidden} onChange={(e) => change((x) => setHidden(x, at.bank, at.id, e.target.checked ? "" : null))} /> <span>Hide this problem: no test asks it (older links and reviews may then show another problem)</span></label>
                {isHidden && <label className="cedFull">Why? <input value={why ?? ""} onChange={(e) => change((x) => setHidden(x, at.bank, at.id, e.target.value))} placeholder="the answer key is wrong and can't be worked out" /></label>}
              </div>}
            </div>
            <div className="cedSide"><ProblemCard p={toProblem(mulberry32(1), { ...item, v: [v] }, "mc")} title={`Version ${at.v + 1}, as students see it`} /></div>
          </div>
        </section>
      )}
      {needed.length > 0 && (
        <section className="card" aria-label="Translations">
          <h2 style={{ marginTop: 0 }}>Translations needed ({untranslated.length} left)</h2>
          <p className="small">These sentences are new, so the site has no French, Spanish or Arabic for them yet. Keep every ⟦1⟧, ⟦2⟧ (the numbers and formulas) and every tag; they may change places.</p>
          {needed.map((n) => (
            <div key={n.k} className="cedAnswer">
              <p className="cedRaw">{n.key}</p>
              {n.langs.map((l) => {
                const val = given[n.k]?.[l] ?? "", err = lineError(n.key, val), old = n.was ? books[n.book]?.[l]?.[n.was] : undefined;
                const set = (s: string) => setGiven((g) => ({ ...g, [n.k]: { ...g[n.k], [l]: s } }));
                return (
                  <div key={l} className="cedFull">
                    <label htmlFor={`tr-${l}-${n.k}`}>{LANG_NAME[l]}{val && err ? <span className="warn"> — {err}</span> : val ? <span className="ok"> ✓</span> : null}</label>
                    <textarea id={`tr-${l}-${n.k}`} className="cedRaw" lang={l} dir={l === "ar" ? "rtl" : "ltr"} rows={Math.min(8, Math.max(2, Math.ceil(n.key.length / 90)))} value={val} onChange={(e) => set(e.target.value)} />
                    {old && !val && <div className="row small"><button type="button" onClick={() => set(old)}>Start from the translation of the old sentence</button></div>}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      )}
      <section className="card edSave" aria-label="Commit">
        {msg.ok && <p className="ok">✓ {msg.ok}</p>}
        {msg.errors?.map((e, i) => <p key={i} className="adminFlag">Not saved: {e}</p>)}
        {msg.conflict && <p className="small"><button type="button" onClick={() => { if (window.confirm("Drop your unsaved corrections and load the version on GitHub?")) { setMsg({}); load(); } }}>Load the version on GitHub (drops your changes)</button></p>}
        {isDirty ? (
          <>
            <p className="small">{dirty.map((s) => describeEdits(saved[s].file, files[s])).join("; ")}</p>
            {problems.map((p, i) => <p key={i} className="adminFlag">✗ <button type="button" className="link" onClick={() => { setSuite(suiteOf(p.bank)!); open(p); }}>{p.bank} {p.id}, version {p.v + 1}</button>: {p.what}</p>)}
            {whole.map((e, i) => <p key={i} className="adminFlag">✗ {e}</p>)}
            {untranslated.length > 0 && <p className="warn small">{untranslated.length} translation{untranslated.length === 1 ? "" : "s"} to write above before you can commit.</p>}
            <div className="row">
              <button type="button" className="primary" disabled={saving || checking || problems.length > 0 || whole.length > 0 || untranslated.length > 0} onClick={save}>{saving ? "Committing…" : checking ? "Checking…" : backend.saveLabel}</button>
              <button type="button" disabled={saving} onClick={() => { if (window.confirm("Discard all unsaved corrections?")) { setFiles(Object.fromEntries(Object.entries(saved).map(([k, x]) => [k, x.file]))); setGiven({}); setMsg({}); } }}>Discard changes</button>
            </div>
          </>
        ) : !msg.ok && <p className="muted small" style={{ margin: 0 }}>No unsaved corrections.</p>}
      </section>
    </>
  );
}
