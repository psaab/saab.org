"use client";
// Canned banks (data/canned/*.json) as they are on disk: validator errors and warnings, every
// item and variant (drafts and retired too) in each answer mode, and which tests serve it.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { canChoose, canType, cannedProblem, validateBank, type CannedBank, type CannedItem } from "@/lib/canned";
import { mulberry32 } from "@/lib/rng";
import { TESTS } from "@/lib/registry";
import ProblemCard from "@/components/admin/ProblemCard";

type Loaded = { name: string; bank?: CannedBank; error?: string };

function Item({ bank, it, servedBy }: { bank: string; it: CannedItem; servedBy: string[] }) {
  const [k, setK] = useState(0), [mode, setMode] = useState<"original" | "mc" | "typed">("original"), [seed, setSeed] = useState(1);
  const body = k ? { ...it, ...it.variants![k - 1] } : it;
  const modes = (["original", ...(canChoose(body) ? ["mc"] : []), ...(canType(body) ? ["typed"] : [])] as ("original" | "mc" | "typed")[]);
  let p = null, err = "";
  try { p = cannedProblem(bank, it, k, modes.includes(mode) ? mode : "original", mulberry32(seed)); } catch (e) { err = (e as Error).message; }
  return (
    <details className="card" open={it.status === "draft"}>
      <summary>
        <strong>{it.id}</strong> <span className={`adminTag${it.status === "live" ? " good" : it.status === "draft" ? "" : " bad"}`}>{it.status}</span>{" "}
        <span className="adminTag">{it.skill}</span> <span className="muted small">{1 + (it.variants?.length ?? 0)} {it.variants?.length ? "versions" : "version"} · {it.provenance?.origin}, {it.provenance?.created}</span>
        {servedBy.length > 0 && <span className="muted small"> · in {servedBy.join(", ")}</span>}
      </summary>
      <div className="row small">
        <label>Version <select value={k} onChange={(e) => setK(+e.target.value)}>{[0, ...(it.variants ?? []).map((_, i) => i + 1)].map((v) => <option key={v} value={v}>{v === 0 ? "as written" : `variant ${v}`}</option>)}</select></label>
        <label>Asked as <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>{modes.map((m) => <option key={m} value={m}>{m === "original" ? "as written" : m === "mc" ? "multiple choice" : "typed"}</option>)}</select></label>
        <label>Choice order (seed) <input type="number" value={seed} min={1} onChange={(e) => setSeed(Math.max(1, +e.target.value || 1))} style={{ width: "6rem" }} /></label>
        <span className="muted">Provenance: {it.provenance?.basis} ({it.provenance?.license}{it.provenance?.attribution ? `; ${it.provenance.attribution}` : ""})</span>
      </div>
      {err ? <p className="warn">{err}</p> : p && <ProblemCard p={p} title={`${it.id}#${k}`} />}
    </details>
  );
}

export default function CannedAdmin() {
  const [banks, setBanks] = useState<Loaded[] | null>(null);
  const [served, setServed] = useState<Map<string, string[]>>(new Map());
  const [show, setShow] = useState<"all" | "live" | "draft" | "retired">("all");
  useEffect(() => { fetch("/api/admin/canned", { cache: "no-store" }).then((r) => r.json()).then((x) => setBanks(x.banks)).catch(() => setBanks([])); }, []);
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
  const checks = useMemo(() => new Map((banks ?? []).filter((b) => b.bank).map((b) => [b.name, validateBank(b.name, b.bank)])), [banks]);
  return (
    <main className="wrap adminWrap">
      <p className="crumb"><Link href="/admin">← All content</Link></p>
      <h1>Canned problems</h1>
      <p className="muted">Hand-written problems in <code>data/canned/&lt;bank&gt;.json</code> (format and rules: <code>docs/CANNED.md</code>). This page reads the files fresh: edit, save, reload. <code>npm test</code> runs the same checks plus MathJax, pictures and duplicates.</p>
      <div className="segmented" role="group" aria-label="Show">
        {(["all", "live", "draft", "retired"] as const).map((s) => <button key={s} aria-pressed={show === s} onClick={() => setShow(s)}>{s}</button>)}
      </div>
      {!banks ? <p className="muted">Loading…</p> : banks.map((b) => (
        <section key={b.name}>
          <h2>{b.bank?.title ?? b.name} <span className="muted small"><code>{b.name}</code> · {b.bank?.items.length ?? 0} items</span></h2>
          {b.error && <p className="warn">{b.error}</p>}
          {checks.get(b.name)?.errors.map((e, i) => <p key={i} className="adminFlag">✗ {e}</p>)}
          {checks.get(b.name)?.warnings.map((w, i) => <p key={i} className="muted small">⚠ {w}</p>)}
          {checks.get(b.name) && !checks.get(b.name)!.errors.length && <p className="ok small">✓ No errors.</p>}
          {b.bank?.items.filter((it) => show === "all" || it.status === show).map((it) => <Item key={it.id} bank={b.name} it={it} servedBy={served.get(`${b.name}/${it.id}`) ?? []} />)}
        </section>
      ))}
    </main>
  );
}
