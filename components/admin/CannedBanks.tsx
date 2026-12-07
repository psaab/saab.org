"use client";
// Canned banks (data/canned/*.json): every item and variant (drafts and retired too) in each
// answer mode, the validator's messages, which tests serve each item, and the editor. Where the
// banks come from and how a save is written is the backend's business: the local admin
// (app/admin/canned, files on this machine) or the remote editor (app/cms, GitHub).
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { newItem, tidyItem, validateBank, type CannedBank, type CannedItem } from "@/lib/canned";
import { TESTS } from "@/lib/registry";
import { bankToRows, importRows, parseCsv, toCsv, type ImportReport } from "@/lib/canned-csv";
import CannedEditor, { Preview, PicturesContext, type Pictures } from "./CannedEditor";

/** A bank as loaded: `version` is the backend's (an mtime, a git blob sha; null = not saved yet),
 *  `base` what students may already have (permanent ids are checked against it; default `bank`). */
export type Loaded = { name: string; version: unknown; bank?: CannedBank; base?: CannedBank | null; error?: string };
export interface Backend {
  load(): Promise<Loaded[]>;
  save(b: Loaded, bank: CannedBank): Promise<{ ok: string } | { errors: string[]; conflict?: boolean }>;
  saveLabel(name: string): string;  // "Save x.json"
  intro: ReactNode;                 // what saving does
  reloadLabel: string;              // after a conflict: drop the changes, load the saved version
  newBankNote?: ReactNode;
  pictures?: Pictures;              // upload a picture; find one for a preview
}
const today = () => new Date().toISOString().slice(0, 10);
const same = (a?: CannedBank, b?: CannedBank) => JSON.stringify(a) === JSON.stringify(b);
/** The messages about one item ("bank/id: …", "bank/id variant 2: …"). */
const about = (bank: string, id: string, list: string[]) => list.filter((m) => m.startsWith(`${bank}/${id}:`) || m.startsWith(`${bank}/${id} variant `));

/** What importing a spreadsheet would do, row by row, before it is applied to the page. */
function ImportPanel({ name, file, rep, onApply, onCancel }: { name: string; file: string; rep: ImportReport; onApply: () => void; onCancel: () => void }) {
  const bad = rep.rows.filter((r) => r.errors.length), advice = rep.rows.filter((r) => r.advice.length);
  const where = (r: ImportReport["rows"][number]) => `Row ${r.row} · ${r.id || "(no id)"}${r.variant ? ` variant ${r.variant}` : ""}`;
  return (
    <div className="card cedCard">
      <h3 style={{ marginTop: 0 }}>Import {file} into {name}</h3>
      <p>{rep.added.length} new, {rep.changed.length} changed, {rep.unchanged.length} unchanged. Items not in the sheet stay as they are.
        {rep.added.length > 0 && <><br /><span className="small">New: {rep.added.join(", ")}</span></>}
        {rep.changed.length > 0 && <><br /><span className="small">Changed (replaced by the sheet&apos;s version): {rep.changed.join(", ")}</span></>}</p>
      {rep.errors.map((e, i) => <p key={i} className="adminFlag">✗ {e}</p>)}
      {bad.length > 0 && <ul className="small">{bad.flatMap((r) => r.errors.map((e, i) => <li key={`${r.row}-${i}`} className="bad"><strong>{where(r)}</strong>: {e}</li>))}</ul>}
      {advice.length > 0 && <details className="small"><summary>Advice ({advice.reduce((n, r) => n + r.advice.length, 0)})</summary><ul>{advice.flatMap((r) => r.advice.map((a, i) => <li key={`${r.row}-${i}`}><strong>{where(r)}</strong>: {a}</li>))}</ul></details>}
      {rep.ok ? <p className="ok small">✓ No errors.</p> : rep.blocking.length ? <p className="warn small">{rep.blocking.length} of these errors are in live or retired items (or the sheet itself): fix them in the sheet and import again.</p>
        : <p className="warn small">The errors are all in drafts: you can apply and fix them here, but <code>npm test</code> fails until they are fixed.</p>}
      <div className="row">
        <button type="button" className="primary" disabled={rep.blocking.length > 0 || !(rep.added.length + rep.changed.length)} onClick={onApply}>Apply to the page</button>
        <button type="button" onClick={onCancel}>Cancel</button>
        <span className="muted small">Applying changes this page only; then check the items and Save.</span>
      </div>
    </div>
  );
}

function Item({ bank, it, servedBy, onEdit, onDuplicate }: { bank: string; it: CannedItem; servedBy: string[]; onEdit: () => void; onDuplicate: () => void }) {
  return (
    <details className="card" open={it.status === "draft"}>
      <summary>
        <strong>{it.id}</strong> <span className={`adminTag${it.status === "live" ? " good" : it.status === "draft" ? "" : " bad"}`}>{it.status}</span>{" "}
        <span className="adminTag">{it.skill}</span> <span className="muted small">{1 + (it.variants?.length ?? 0)} {it.variants?.length ? "versions" : "version"} · {it.provenance?.origin}, {it.provenance?.created}</span>
        {servedBy.length > 0 && <span className="muted small"> · in {servedBy.join(", ")}</span>}
      </summary>
      <div className="row small">
        <button type="button" className="primary" onClick={onEdit}>Edit</button>
        <button type="button" onClick={onDuplicate}>Duplicate as a new draft</button>
        <span className="muted">Provenance: {it.provenance?.basis} ({it.provenance?.license}{it.provenance?.attribution ? `; ${it.provenance.attribution}` : ""})</span>
      </div>
      <Preview bank={bank} it={it} />
    </details>
  );
}

export default function CannedBanks({ backend }: { backend: Backend }) {
  const [disk, setDisk] = useState<Loaded[] | null>(null);
  const [edits, setEdits] = useState<Record<string, CannedBank>>({}); // bank name → edited copy
  const [editing, setEditing] = useState<{ bank: string; i: number } | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok?: string; errors?: string[]; conflict?: boolean }>>({});
  const [served, setServed] = useState<Map<string, string[]>>(new Map());
  const [show, setShow] = useState<"all" | "live" | "draft" | "retired">("all");
  const [newBank, setNewBank] = useState({ name: "", title: "" });
  const [imp, setImp] = useState<{ name: string; file: string; rep: ImportReport } | null>(null);
  const readCsv = (f: File, then: (table: string[][]) => void) => {
    if (f.size > 2_000_000) { window.alert("That file is over 2 MB."); return; }
    f.text().then((t) => then(parseCsv(t)));
  };
  const exportCsv = (bank: CannedBank) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + toCsv(bankToRows(bank))], { type: "text/csv;charset=utf-8" }));
    a.download = `${bank.bank}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const load = () => backend.load().then(setDisk).catch((e) => { setDisk([]); setMsg({ "": { errors: [(e as Error).message] } }); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // which tests serve each item
    (async () => {
      const m = new Map<string, string[]>();
      for (const t of Object.values(TESTS)) {
        const insp = await t.inspect?.().catch(() => null);
        if (!insp) continue;
        for (const k of insp.kinds) if (!k.mixed) for (const s of await k.sources().catch(() => [])) if (s.bank?.startsWith("canned/"))
          m.set(`${s.bank.slice(7)}/${s.id}`, [...new Set([...(m.get(`${s.bank.slice(7)}/${s.id}`) ?? []), `${t.id} → ${k.label}`])]);
      }
      setServed(m);
    })();
  }, []);
  const banks = useMemo(() => [...(disk ?? []), ...Object.keys(edits).filter((n) => !disk?.some((d) => d.name === n)).map((name): Loaded => ({ name, version: null }))], [disk, edits]);
  const baseOf = (b: Loaded) => (b.base === undefined ? b.bank : b.base ?? undefined);
  // Skills some test serves, per bank: a live item of another skill fails npm test (it isn't served).
  const servedSkills = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const b of disk ?? []) for (const it of baseOf(b)?.items ?? []) if (served.has(`${b.name}/${it.id}`)) m.set(b.name, new Set([...(m.get(b.name) ?? []), it.skill]));
    return m;
  }, [disk, served]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = (b: Loaded) => edits[b.name] ?? b.bank;
  const dirty = (b: Loaded) => !!edits[b.name] && !same(edits[b.name], b.bank);
  const anyDirty = banks.some(dirty);
  useEffect(() => {
    if (!anyDirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyDirty]);
  const checks = useMemo(() => new Map(banks.filter((b) => current(b)).map((b) => [b.name, validateBank(b.name, current(b))])), [banks, edits]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (name: string, f: (b: CannedBank) => CannedBank) => {
    const b = banks.find((x) => x.name === name)!;
    setEdits({ ...edits, [name]: f(structuredClone(current(b)!)) });
    setMsg({ ...msg, [name]: {} });
  };
  const unserved = (name: string, it: CannedItem) => (it.status === "live" && !served.has(`${name}/${it.id}`) && !servedSkills.get(name)?.has(it.skill)
    ? [`no test asks for the skill “${it.skill}” from this bank yet, so it can't be live (npm test fails): use a skill a test serves, keep it a draft, or add a kind in lib/tests/canned.ts`] : []);
  const freshId = (b: CannedBank, base: string) => { let id = base, n = 2; while (b.items.some((x) => x.id === id)) id = `${base}-${n++}`; return id; };
  const add = (name: string, it: CannedItem) => {
    change(name, (b) => ({ ...b, items: [...b.items, it] }));
    setEditing({ bank: name, i: current(banks.find((x) => x.name === name)!)!.items.length });
    setShow("all");
  };
  const [saving, setSaving] = useState("");
  const pictures = useMemo(() => backend.pictures ?? {}, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (b: Loaded) => {
    const bank = { ...current(b)!, items: current(b)!.items.map(tidyItem) };
    setSaving(b.name);
    const x: Awaited<ReturnType<Backend["save"]>> = await backend.save(b, bank).catch((e) => ({ errors: [(e as Error).message] }));
    setSaving("");
    if ("errors" in x) { setMsg({ ...msg, [b.name]: { errors: x.errors, conflict: "conflict" in x && !!x.conflict } }); return; }
    const left = validateBank(b.name, bank).errors.length;
    const { [b.name]: _, ...rest } = edits; void _;
    setEdits(rest);
    setMsg({ ...msg, [b.name]: { ok: `${x.ok}${left ? ` ${left} errors are left in drafts (npm test fails until they're fixed).` : ""}` } });
    await load();
  };

  return (
    <PicturesContext.Provider value={pictures}>
      {backend.intro}
      {msg[""]?.errors?.map((e, i) => <p key={i} className="adminFlag">{e}</p>)}
      <div className="segmented" role="group" aria-label="Show">
        {(["all", "live", "draft", "retired"] as const).map((s) => <button key={s} aria-pressed={show === s} onClick={() => setShow(s)}>{s}</button>)}
      </div>
      {!disk ? <p className="muted">Loading…</p> : banks.map((b) => {
        const bank = current(b), check = checks.get(b.name), m = msg[b.name] ?? {};
        const skills = [...new Set((bank?.items ?? []).map((x) => x.skill).filter(Boolean))];
        return (
          <section key={b.name} className="cedBank">
            <div className="cedBankHead">
              <h2>{bank?.title ?? b.name} <span className="muted small"><code>{b.name}</code> · {bank?.items.length ?? 0} items{b.version == null ? " · new, not saved yet" : ""}</span></h2>
              <div className="row">
                <button type="button" className="primary" disabled={!dirty(b) || !!saving} onClick={() => save(b)}>{saving === b.name ? "Saving…" : backend.saveLabel(b.name)}</button>
                <button type="button" disabled={!dirty(b)} onClick={() => { const { [b.name]: _, ...rest } = edits; void _; setEdits(rest); setEditing(null); }}>Discard changes</button>
                {bank && <button type="button" onClick={() => add(b.name, newItem(freshId(bank, "new-item"), skills[0] ?? "", today()))}>+ New item</button>}
                {bank && <button type="button" onClick={() => exportCsv(bank)}>Export CSV</button>}
                {bank && <label className="cedFile">Import CSV<input type="file" accept=".csv,.tsv,text/csv" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) readCsv(f, (t) => setImp({ name: b.name, file: f.name, rep: importRows(b.name, current(b) ?? null, t) })); }} /></label>}
                {dirty(b) && <span className="warn small">Unsaved changes</span>}
              </div>
            </div>
            {imp?.name === b.name && <ImportPanel name={b.name} file={imp.file} rep={imp.rep} onCancel={() => setImp(null)}
              onApply={() => { setEdits({ ...edits, [b.name]: imp.rep.bank }); setMsg({ ...msg, [b.name]: { ok: `Applied ${imp.file}: ${imp.rep.added.length} new, ${imp.rep.changed.length} changed. Not saved yet.` } }); setImp(null); setEditing(null); }} />}
            {m.ok && <p className="ok small">✓ {m.ok}</p>}
            {m.errors?.map((e, i) => <p key={i} className="adminFlag">Not saved: {e}</p>)}
            {m.conflict && <p className="small"><button type="button" onClick={() => { if (!window.confirm(`Drop your unsaved changes to ${b.name}.json and load the saved version?`)) return; const { [b.name]: _, ...rest } = edits; void _; setEdits(rest); setEditing(null); setMsg({ ...msg, [b.name]: {} }); load(); }}>{backend.reloadLabel}</button> <span className="muted">Or copy what you need from “Edit as JSON” first.</span></p>}
            {b.error && <p className="warn">{b.error}</p>}
            {check?.errors.filter((e) => !bank?.items.some((it) => about(b.name, it.id, [e]).length)).map((e, i) => <p key={i} className="adminFlag">✗ {e}</p>)}
            {check && <p className={check.errors.length ? "warn small" : "ok small"}>{check.errors.length ? `✗ ${check.errors.length} errors` : "✓ No errors"}{check.warnings.length ? `, ${check.warnings.length} warnings` : ""} in this bank{check.errors.length ? " (shown with their items)" : ""}.</p>}
            {bank && <label className="small">Title <input value={bank.title} onChange={(e) => change(b.name, (x) => ({ ...x, title: e.target.value }))} style={{ width: "24rem" }} /></label>}
            {bank?.items.map((it, i) => ({ it, i })).filter(({ it }) => show === "all" || it.status === show).map(({ it, i }) => {
              if (editing?.bank === b.name && editing.i === i) {
                const was = baseOf(b)?.items.find((x) => x.id === it.id && x.status !== "draft");
                return (
                  <div key={i} className="card cedCard">
                    <h3 style={{ marginTop: 0 }}>Editing {it.id}</h3>
                    <CannedEditor bank={b.name} it={it} skills={skills}
                      locked={{ id: !!was, variants: was?.variants?.length ?? 0 }}
                      problems={{ errors: about(b.name, it.id, check?.errors ?? []), warnings: [...unserved(b.name, it), ...about(b.name, it.id, check?.warnings ?? [])] }}
                      onChange={(nit) => change(b.name, (x) => ({ ...x, items: x.items.map((y, j) => (j === i ? nit : y)) }))}
                      onClose={() => setEditing(null)} />
                    {!baseOf(b)?.items.some((x) => x.id === it.id && x.status !== "draft") && (
                      <button type="button" className="cedDelete" onClick={() => { change(b.name, (x) => ({ ...x, items: x.items.filter((_, j) => j !== i) })); setEditing(null); }}>Delete this draft</button>
                    )}
                  </div>
                );
              }
              const errs = [...about(b.name, it.id, check?.errors ?? []), ...unserved(b.name, it)];
              return (
                <div key={i}>
                  {errs.map((e, j) => <p key={j} className="adminFlag">✗ {e}</p>)}
                  <Item bank={b.name} it={it} servedBy={served.get(`${b.name}/${it.id}`) ?? []} onEdit={() => setEditing({ bank: b.name, i })}
                    onDuplicate={() => add(b.name, { ...structuredClone(it), id: freshId(bank, it.id), status: "draft", provenance: { ...it.provenance, created: today() } })} />
                </div>
              );
            })}
          </section>
        );
      })}
      {disk && (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Start a new bank</h2>
          {backend.newBankNote}
          <p className="muted small">A bank is one file, <code>data/canned/&lt;name&gt;.json</code>. A spreadsheet has one row per version of a problem; <strong>Export CSV</strong> on a bank above gives you the columns to start from (<code>docs/CANNED.md</code>). Students get its items once a test uses it (<code>lib/tests/canned.ts</code>, then <code>lib/catalog.ts</code> and <code>lib/levels.ts</code> for a new test).</p>
          <div className="row">
            <label>File name <input value={newBank.name} placeholder="fractions-stories" onChange={(e) => setNewBank({ ...newBank, name: e.target.value.toLowerCase() })} /></label>
            <label>Title <input value={newBank.title} placeholder="Fraction stories" onChange={(e) => setNewBank({ ...newBank, title: e.target.value })} style={{ width: "20rem" }} /></label>
            <button type="button" disabled={!/^[a-z0-9][a-z0-9-]*$/.test(newBank.name) || banks.some((x) => x.name === newBank.name) || !newBank.title.trim()}
              onClick={() => { setEdits({ ...edits, [newBank.name]: { bank: newBank.name, title: newBank.title.trim(), items: [newItem("first-item", "", today())] } }); setEditing({ bank: newBank.name, i: 0 }); setNewBank({ name: "", title: "" }); }}>Create</button>
            <label className={`cedFile${!/^[a-z0-9][a-z0-9-]*$/.test(newBank.name) || banks.some((x) => x.name === newBank.name) || !newBank.title.trim() ? " isOff" : ""}`}>or create it from a CSV
              <input type="file" accept=".csv,.tsv,text/csv" disabled={!/^[a-z0-9][a-z0-9-]*$/.test(newBank.name) || banks.some((x) => x.name === newBank.name) || !newBank.title.trim()}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const { name, title } = newBank; readCsv(f, (t) => {
                  const rep = importRows(name, null, t, title.trim());
                  setEdits((x) => ({ ...x, [name]: { bank: name, title: title.trim(), items: [] } })); setImp({ name, file: f.name, rep }); setNewBank({ name: "", title: "" }); }); }} /></label>
          </div>
        </section>
      )}
    </PicturesContext.Provider>
  );
}
