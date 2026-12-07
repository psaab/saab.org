"use client";
// One test, all of it: options, kinds → sources (templates / generator slots) → every stored
// variant with its answer and solution; and samples of gen() for any options and seed.
// Deep links: ?kind=&src=&k= (a source's variant), ?seed=&o= (a sample).
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { TESTS } from "@/lib/registry";
import { CATALOG } from "@/lib/catalog";
import { LEVELS, levelOf } from "@/lib/levels";
import { encodeRun } from "@/lib/sharelink";
import type { Inspect, InspectSource } from "@/lib/tests/types";
import type { Problem } from "@/lib/problem";
import ProblemCard from "@/components/admin/ProblemCard";
import { useReport, FLAG_LABEL, where, flagHref } from "@/components/admin/report";

const PAGE = 40, VARIANTS = 8;

function Browser() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const t = TESTS[id], c = CATALOG.find((x) => x.id === id);
  const { report } = useReport();
  const flags = useMemo(() => (report?.flags ?? []).filter((f) => f.t === id), [report, id]);

  // ---- kinds and sources (suites)
  const [insp, setInsp] = useState<Inspect | null | undefined>(undefined);
  const [kind, setKind] = useState(Number(sp.get("kind") ?? 0));
  const [srcs, setSrcs] = useState<InspectSource[] | null>(null);
  const [src, setSrc] = useState<number | null>(sp.get("src") !== null ? Number(sp.get("src")) : null);
  const [kFrom, setKFrom] = useState(Math.max(0, Number(sp.get("k") ?? 0) - 0));
  const [mode, setMode] = useState(0);
  const [vSeed, setVSeed] = useState(1);
  const [variants, setVariants] = useState<(Problem | null)[]>([]);
  const [srcPage, setSrcPage] = useState(0);
  const [filter, setFilter] = useState("");
  useEffect(() => { if (t?.inspect) t.inspect().then((x) => setInsp(x)).catch(() => setInsp(null)); else setInsp(null); }, [t]);
  useEffect(() => {
    if (!insp) return;
    setSrcs(null);
    insp.kinds[kind]?.sources().then(setSrcs).catch(() => setSrcs([]));
  }, [insp, kind]);
  useEffect(() => {
    if (!insp || src === null || !srcs?.[src]) { setVariants([]); return; }
    const size = srcs[src].size, ks = Array.from({ length: Math.min(VARIANTS, size - kFrom) }, (_, i) => kFrom + i);
    Promise.all(ks.map((k) => insp.sample(kind, src, k, insp.answers[mode] ?? "mc", vSeed).catch(() => null))).then(setVariants);
  }, [insp, kind, src, srcs, kFrom, mode, vSeed]);

  // ---- samples of gen() (every test)
  const [opts, setOpts] = useState<number[]>(() => {
    const o = sp.get("o")?.split(".").map(Number) ?? [];
    return (t?.options ?? []).map((g, i) => o[i] ?? g.default ?? 0);
  });
  const [seed, setSeed] = useState(Number(sp.get("seed") ?? 1));
  const [count, setCount] = useState(t?.timed ? 10 : (t?.counts?.[1] ?? 10));
  const [sample, setSample] = useState<Problem[] | null>(null), [err, setErr] = useState("");
  const generate = async () => {
    if (!t) return;
    setErr(""); setSample(null);
    try { setSample(await t.gen(seed, count, opts)); } catch (e) { setErr((e as Error).message); }
  };
  useEffect(() => { if (sp.get("seed")) generate(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  if (!t) return <p>No test “{id}” in the registry{c ? " (it is a special page: " : ""}{c && <Link href={`/test/${id}`}>open it</Link>}{c ? ")" : ""}.</p>;
  const shown = (srcs ?? []).map((s, i) => ({ s, i })).filter(({ s, i }) => !filter || `${s.id ?? ""} ${s.bank ?? ""} ${i}`.toLowerCase().includes(filter.toLowerCase()));
  const srcFlags = (i: number) => flags.filter((f) => f.kind === kind && f.src === i);
  const link = `/test/${id}?p=${encodeRun(seed, opts, t.timed ? undefined : count, { o: (t.options ?? []).map((g) => g.default ?? 0), n: t.counts?.[1] ?? 10 })}`;

  return (
    <>
      <p className="crumb"><Link href="/admin">← All content</Link></p>
      <h1>{t.title}</h1>
      <p className="muted">
        <code>{id}</code> · {LEVELS.find((l) => l.id === levelOf.get(id))?.name ?? "no level"} · {c?.category}{t.timed ? ` · timed ${t.timed}s` : ""}{t.recall ? " · fact recall (review repeats the item)" : ""}
        {" · "}<Link href={`/test/${id}`}>Open the test</Link>
      </p>
      {c?.desc && <p>{c.desc}</p>}
      {t.intro && <p className="muted small">Setup text: {t.intro}</p>}
      {(t.options ?? []).length > 0 && (
        <details className="card"><summary><strong>Options</strong> ({(t.options ?? []).length} groups)</summary>
          {(t.options ?? []).map((g) => <p key={g.label} className="small"><strong>{g.label}</strong>: {g.choices.map((x, i) => `${i}: ${x}${i === (g.default ?? 0) ? " (default)" : ""}`).join(" · ")}</p>)}
          {t.presets && <p className="small"><strong>Presets</strong>: {t.presets.map((q) => `${q.label} (${q.n}${q.minutes ? `, ${q.minutes} min` : ""})`).join(" · ")}</p>}
        </details>
      )}
      {flags.length > 0 && (
        <details className="card"><summary><strong className="bad">{flags.length} quality {flags.length === 1 ? "flag" : "flags"}</strong></summary>
          <ul className="small">{flags.slice(0, 50).map((f, i) => <li key={i}><Link href={flagHref(f)} onClick={() => { if (f.kind !== undefined) { setKind(f.kind); setSrc(f.src ?? 0); setKFrom(f.k ?? 0); } }}>{FLAG_LABEL[f.type] ?? f.type}</Link> — {where(f)}: {f.msg}</li>)}</ul>
        </details>
      )}

      {insp === undefined ? <p className="muted">Reading the test…</p> : insp ? (
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Kinds and sources</h2>
          <div className="tqScroll">
            <table className="wide adminTable">
              <thead><tr><th>#</th><th>Kind</th><th>Sources</th></tr></thead>
              <tbody>{insp.kinds.map((k, i) => (
                <tr key={i} className={i === kind ? "isSel" : undefined}>
                  <td>{i}</td>
                  <td><button className="link" onClick={() => { setKind(i); setSrc(null); setSrcPage(0); }}>{k.label}</button>{k.mixed && <span className="muted small"> · mixes the kinds above</span>}{k.note && <span className="muted small"> · {k.note}</span>}</td>
                  <td className="small">{report?.tests.find((r) => r.id === id)?.kinds[i] ? `${report.tests.find((r) => r.id === id)!.kinds[i].sources} sources, ${report.tests.find((r) => r.id === id)!.kinds[i].variants} variants` : ""}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <h3>{insp.kinds[kind]?.label}: {srcs ? `${srcs.length} sources` : "loading…"}</h3>
          <input type="search" placeholder="Filter by template id or bank" value={filter} onChange={(e) => { setFilter(e.target.value); setSrcPage(0); }} className="adminSearch" aria-label="Filter sources" />
          <div className="adminSources">
            {shown.slice(srcPage * PAGE, (srcPage + 1) * PAGE).map(({ s, i }) => (
              <button key={i} type="button" className={`adminSrc${src === i ? " isSel" : ""}${srcFlags(i).length ? " hasFlag" : ""}`} onClick={() => { setSrc(i); setKFrom(0); }}>
                <strong>{s.id ?? `#${i}`}</strong><span>{s.bank ?? (s.keepSlot ? "generator" : "")}</span><span>{s.size} {s.keepSlot ? "slots" : s.size === 1 ? "variant" : "variants"}{srcFlags(i).length ? ` · ⚑ ${srcFlags(i).length}` : ""}</span>
              </button>
            ))}
          </div>
          {shown.length > PAGE && <p className="row small">
            <button disabled={srcPage === 0} onClick={() => setSrcPage(srcPage - 1)}>← Previous</button>
            <span>{srcPage * PAGE + 1}–{Math.min(shown.length, (srcPage + 1) * PAGE)} of {shown.length}</span>
            <button disabled={(srcPage + 1) * PAGE >= shown.length} onClick={() => setSrcPage(srcPage + 1)}>Next →</button>
          </p>}
          {src !== null && srcs?.[src] && (
            <div className="adminVariants">
              <div className="row">
                <strong>{srcs[src].id ?? `Source ${src}`}</strong>
                <label className="small">Answer mode <select value={mode} onChange={(e) => setMode(+e.target.value)}>{insp.answers.map((a, i) => <option key={a} value={i}>{a}</option>)}</select></label>
                <label className="small">Seed <input type="number" value={vSeed} min={1} onChange={(e) => setVSeed(Math.max(1, +e.target.value || 1))} style={{ width: "7rem" }} /></label>
                <span className="small">{srcs[src].keepSlot ? "Slots" : "Variants"} {kFrom + 1}–{Math.min(srcs[src].size, kFrom + VARIANTS)} of {srcs[src].size}</span>
                <button disabled={kFrom === 0} onClick={() => setKFrom(Math.max(0, kFrom - VARIANTS))}>←</button>
                <button disabled={kFrom + VARIANTS >= srcs[src].size} onClick={() => setKFrom(kFrom + VARIANTS)}>→</button>
              </div>
              {variants.map((p, j) => p ? <ProblemCard key={`${src}-${kFrom + j}-${mode}-${vSeed}`} p={p} title={`${srcs[src].keepSlot ? "Slot" : "Variant"} ${kFrom + j}`}
                flags={flags.filter((f) => f.kind === kind && f.src === src && f.k === kFrom + j).map((f) => `${FLAG_LABEL[f.type] ?? f.type}: ${f.msg}`)} /> : <p key={j} className="muted">Variant {kFrom + j}: nothing</p>)}
            </div>
          )}
        </section>
      ) : null}

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Samples, as a student gets them</h2>
        <div className="row">
          {(t.options ?? []).map((g, gi) => (
            <label key={g.label} className="small">{g.label}{" "}
              <select value={opts[gi]} onChange={(e) => setOpts(opts.map((x, j) => (j === gi ? +e.target.value : x)))}>{g.choices.map((x, i) => <option key={i} value={i}>{x}</option>)}</select>
            </label>
          ))}
          <label className="small">Seed <input type="number" value={seed} min={1} onChange={(e) => setSeed(Math.max(1, +e.target.value || 1))} style={{ width: "8rem" }} /></label>
          <label className="small">Count <input type="number" value={count} min={1} max={60} onChange={(e) => setCount(Math.min(60, Math.max(1, +e.target.value || 1)))} style={{ width: "5rem" }} /></label>
          <button className="primary" onClick={generate}>Generate</button>
          <button onClick={() => { setSeed(1 + Math.floor(Math.random() * 1e9)); }}>Random seed</button>
          {sample && <Link href={link} target="_blank">Open these in the test ↗</Link>}
        </div>
        {err && <p className="warn">{err}</p>}
        {sample?.map((p, i) => <ProblemCard key={`${seed}-${i}`} p={p} title={`#${i + 1}`}
          flags={flags.filter((f) => f.seed === seed && f.i === i && (f.opts ?? []).join(".") === opts.join(".")).map((f) => `${FLAG_LABEL[f.type] ?? f.type}: ${f.msg}`)} />)}
      </section>
    </>
  );
}

export default function AdminTest() {
  return <main className="wrap adminWrap"><Suspense fallback={<p className="muted">Loading…</p>}><Browser /></Suspense></main>;
}
