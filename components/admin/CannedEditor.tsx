"use client";
// The canned-item editor: a form for every field of an item and its variants, a live preview in
// each answer mode, and the validator's messages for this item. Nothing is written here: the
// page keeps the edited bank and saves it (POST /api/admin/canned).
import { createContext, useContext, useEffect, useId, useState } from "react";
import { IMAGE_MAX, answerText, canChoose, canType, cannedProblem, checkImage, imageName, sizeSvg, type CannedAnswer, type CannedBody, type CannedItem } from "@/lib/canned";
import { mulberry32 } from "@/lib/rng";
import ProblemCard from "@/components/admin/ProblemCard";

/** Pictures: how the editor uploads one and finds one for a preview (the backend's business:
 *  public/canned/ on this machine, or a commit on GitHub). */
export interface Pictures {
  upload?(bank: string, name: string, bytes: Uint8Array): Promise<{ path: string; note?: string } | { errors: string[] }>;
  resolve?(path: string): Promise<string | null>; // a URL to show it (null: use the path)
}
export const PicturesContext = createContext<Pictures>({});
// Pictures uploaded in this page, as data: URLs, so previews show them before they are deployed.
const uploaded = new Map<string, string>();
const bytesToDataUrl = (name: string, bytes: Uint8Array) => { let bin = ""; for (const b of bytes) bin += String.fromCharCode(b); return `data:image/${name.endsWith(".svg") ? "svg+xml" : "png"};base64,${btoa(bin)}`; };
function usePicture(path?: string): string | undefined {
  const { resolve } = useContext(PicturesContext);
  const [src, setSrc] = useState<string | undefined>(path && uploaded.get(path));
  useEffect(() => {
    if (!path) { setSrc(undefined); return; }
    if (uploaded.has(path)) { setSrc(uploaded.get(path)); return; }
    setSrc(path);
    let live = true;
    resolve?.(path).then((u) => { if (live && u) { uploaded.set(path, u); setSrc(u); } }).catch(() => {});
    return () => { live = false; };
  }, [path, resolve]);
  return src;
}

function Upload({ bank, onPath, needAlt }: { bank: string; onPath: (path: string) => void; needAlt: boolean }) {
  const { upload } = useContext(PicturesContext);
  const [msg, setMsg] = useState<{ ok?: string; err?: string } | null>(null);
  if (!upload) return null;
  const pick = async (f: File) => {
    const name = imageName(f.name);
    if (!name) { setMsg({ err: "A picture must be an .svg or .png file." }); return; }
    if (f.size > IMAGE_MAX) { setMsg({ err: `${f.name} is ${Math.round(f.size / 1024)} KB; the limit is ${IMAGE_MAX / 1024} KB.` }); return; }
    const raw = new Uint8Array(await f.arrayBuffer()), bytes = name.endsWith(".svg") ? sizeSvg(raw) : raw;
    const errors = checkImage(name, bytes);
    if (errors.length) { setMsg({ err: errors.join(" ") }); return; }
    setMsg({ ok: "Uploading…" });
    const r = await upload(bank, name, bytes).catch((e) => ({ errors: [(e as Error).message] }));
    if ("errors" in r) { setMsg({ err: r.errors.join(" ") }); return; }
    uploaded.set(r.path, bytesToDataUrl(name, bytes));
    onPath(r.path);
    setMsg({ ok: `${r.note ?? `Uploaded ${r.path}.`}${needAlt ? " Now describe the picture for screen readers." : ""}` });
  };
  return <>
    <label className="cedFile">Upload a picture<input type="file" accept=".svg,.png,image/svg+xml,image/png" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} /></label>
    {msg && <span className={`small ${msg.err ? "bad" : "muted"}`} role="status">{msg.err ?? msg.ok}</span>}
  </>;
}

type Kind = "number" | "fraction" | "text" | "choices" | "fields";
const KINDS: [Kind, string][] = [["number", "a number"], ["fraction", "a fraction"], ["text", "words"], ["choices", "multiple choice"], ["fields", "several numbers"]];
const kindOf = (a?: CannedAnswer): Kind | undefined => (a ? (Object.keys(a).find((k) => KINDS.some(([x]) => x === k)) as Kind) : undefined);
const blank = (k: Kind): CannedAnswer =>
  k === "number" ? { number: 0 } : k === "fraction" ? { fraction: "1/2" } : k === "text" ? { text: [""] } : k === "choices" ? { choices: ["", ""], correct: 0 } : { fields: [{ label: "", number: 0 }] };
/** Convert an answer to another kind, keeping what carries over. */
function convert(a: CannedAnswer, k: Kind): CannedAnswer {
  if (k === "choices" && !("choices" in a)) return { choices: [answerText(a), ""], correct: 0 };
  return blank(k);
}

/** A number box that lets you type "-", "1." etc. on the way to a number. */
function Num({ value, onChange, label, width = "7rem" }: { value: number | undefined; onChange: (n: number | undefined) => void; label: string; width?: string }) {
  const [s, setS] = useState(value === undefined ? "" : String(value));
  useEffect(() => { if (value === undefined ? s !== "" : Number(s) !== value) setS(value === undefined ? "" : String(value)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value]);
  return <input aria-label={label} inputMode="decimal" value={s} style={{ width }} onChange={(e) => { setS(e.target.value); const t = e.target.value.trim(); onChange(t === "" ? undefined : Number.isFinite(Number(t)) ? Number(t) : value); }} />;
}
/** A list edited as lines (blank lines are dropped when the bank is saved). */
function Lines({ value, onChange, rows = 3, label, placeholder }: { value?: string[]; onChange: (v: string[] | undefined) => void; rows?: number; label: string; placeholder?: string }) {
  return <textarea aria-label={label} rows={rows} placeholder={placeholder} value={(value ?? []).join("\n")} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value.split("\n"))} />;
}
/** Set a key, or drop it when the value is empty (so a variant inherits it). */
function put<T extends object>(o: T, k: keyof T, v: unknown): T {
  const n = { ...o } as Record<string, unknown>;
  if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) delete n[k as string]; else n[k as string] = v;
  return n as T;
}

function AnswerForm({ a, onChange, whyWrong, onWhy, fixedKind }: { a: CannedAnswer; onChange: (a: CannedAnswer) => void; whyWrong?: (string | null)[]; onWhy: (w: (string | null)[] | undefined) => void; fixedKind: boolean }) {
  const k = kindOf(a)!, group = useId();
  return (
    <div className="cedAnswer">
      <label>Answer is{" "}
        <select value={k} disabled={fixedKind} onChange={(e) => { onChange(convert(a, e.target.value as Kind)); onWhy(undefined); }} title={fixedKind ? "A variant keeps the item's kind of answer" : undefined}>
          {KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {"number" in a && <div className="row">
        <label>Number <Num label="Number" value={a.number} onChange={(n) => onChange({ ...a, number: n ?? 0 })} /></label>
        <label>Margin (±) <Num label="Margin" width="5rem" value={a.tol} onChange={(n) => onChange(put(a, "tol", n))} /></label>
        <label>Unit <input value={a.unit ?? ""} placeholder="marbles" onChange={(e) => onChange(put(a, "unit", e.target.value))} style={{ width: "9rem" }} /></label>
      </div>}
      {"fraction" in a && <div className="row">
        <label>Fraction <input value={a.fraction} placeholder="3/4 or 1 1/2" onChange={(e) => onChange({ ...a, fraction: e.target.value })} style={{ width: "8rem" }} /></label>
        <label><input type="checkbox" checked={!!a.exact} onChange={(e) => onChange(put(a, "exact", e.target.checked || undefined))} /> only lowest terms counts</label>
      </div>}
      {"text" in a && <label className="cedFull">Accepted answers, one per line (the first is shown; case and spacing are ignored)
        <Lines label="Accepted answers" rows={2} value={a.text} onChange={(v) => onChange({ text: v ?? [] })} /></label>}
      {"fields" in a && <div>
        {a.fields.map((f, i) => <div key={i} className="row">
          <label>Label <input value={f.label} placeholder="x" onChange={(e) => onChange({ fields: a.fields.map((g, j) => (j === i ? { ...g, label: e.target.value } : g)) })} style={{ width: "10rem" }} /></label>
          <label>Number <Num label={`Field ${i + 1} number`} value={f.number} onChange={(n) => onChange({ fields: a.fields.map((g, j) => (j === i ? { ...g, number: n ?? 0 } : g)) })} /></label>
          <label>± <Num label={`Field ${i + 1} margin`} width="5rem" value={f.tol} onChange={(n) => onChange({ fields: a.fields.map((g, j) => (j === i ? put(g, "tol", n) : g)) })} /></label>
          <button type="button" disabled={a.fields.length < 2} onClick={() => onChange({ fields: a.fields.filter((_, j) => j !== i) })}>Remove</button>
        </div>)}
        <button type="button" onClick={() => onChange({ fields: [...a.fields, { label: "", number: 0 }] })}>+ Field</button>
      </div>}
      {"choices" in a && (() => {
        const multi = Array.isArray(a.correct), right = multi ? (a.correct as number[]) : [a.correct as number];
        const setChoices = (cs: string[], correct: number | number[], why?: (string | null)[]) => { onChange({ choices: cs, correct }); onWhy(why); };
        const why = whyWrong ?? a.choices.map(() => null);
        return <div>
          <label><input type="checkbox" checked={multi} onChange={(e) => onChange({ ...a, correct: e.target.checked ? right : right[0] ?? 0 })} /> select all that apply (several right)</label>
          <table className="cedChoices"><thead><tr><th>Right</th><th>Choice</th><th>Why it is wrong (shown after a student picks it)</th><th /></tr></thead><tbody>
            {a.choices.map((c, i) => <tr key={i}>
              <td><input type={multi ? "checkbox" : "radio"} name={group} aria-label={`Choice ${i + 1} is right`} checked={right.includes(i)} onChange={(e) => {
                const r = multi ? (e.target.checked ? [...right, i].sort() : right.filter((x) => x !== i)) : i;
                onChange({ ...a, correct: r });
                if (whyWrong) onWhy(whyWrong.map((w, j) => ((multi ? (r as number[]).includes(j) : r === j) ? null : w)));
              }} /></td>
              <td><input aria-label={`Choice ${i + 1}`} value={c} onChange={(e) => onChange({ ...a, choices: a.choices.map((x, j) => (j === i ? e.target.value : x)) })} /></td>
              <td>{right.includes(i) ? <span className="muted small">(right)</span> :
                <input aria-label={`Why choice ${i + 1} is wrong`} value={why[i] ?? ""} onChange={(e) => { const w = why.map((x, j) => (j === i ? e.target.value || null : x)); onWhy(w.some(Boolean) ? w : undefined); }} />}</td>
              <td><button type="button" disabled={a.choices.length < 3} onClick={() => {
                const keep = (j: number) => j !== i, shift = (j: number) => (j > i ? j - 1 : j);
                const r = multi ? right.filter(keep).map(shift) : right[0] === i ? 0 : shift(right[0]);
                setChoices(a.choices.filter((_, j) => keep(j)), r, whyWrong?.filter((_, j) => keep(j)));
              }}>Remove</button></td>
            </tr>)}
          </tbody></table>
          <button type="button" disabled={a.choices.length >= 6} onClick={() => setChoices([...a.choices, ""], a.correct, whyWrong ? [...whyWrong, null] : undefined)}>+ Choice</button>
        </div>;
      })()}
    </div>
  );
}

/** The parts of an item a variant can change. For a variant, `base` is the item: empty boxes inherit it. */
function BodyForm({ bank, b, base, onChange }: { bank: string; b: Partial<CannedBody>; base?: CannedBody; onChange: (b: Partial<CannedBody>) => void }) {
  const inh = (k: keyof CannedBody) => (base ? `(the item's: ${String((base[k] as string | string[] | undefined) ?? "none").slice(0, 70)})` : undefined);
  const a = b.answer;
  const set = (k: keyof CannedBody, v: unknown) => onChange(put(b, k, v));
  return (
    <div className="cedBody">
      <label className="cedFull">Prompt <textarea rows={3} value={b.prompt ?? ""} placeholder={inh("prompt") ?? "Mia has $3$ bags with $24$ marbles in each bag…  (math in $…$, money as \\$3)"} onChange={(e) => set("prompt", e.target.value)} /></label>
      {a ? <AnswerForm a={a} fixedKind={!!base} onChange={(x) => set("answer", x)} whyWrong={b.whyWrong} onWhy={(w) => set("whyWrong", w)} />
        : <p className="small">Answer: the item&apos;s ({answerText(base!.answer)}). <button type="button" onClick={() => set("answer", structuredClone(base!.answer))}>Give this variant its own answer</button></p>}
      {(a ?? base?.answer) && !("choices" in (a ?? base!.answer)) && (
        <label className="cedFull">Wrong answers for multiple choice: one per line, at least 2 or none, written as students see them
          <Lines label="Distractors" value={b.distractors} placeholder={inh("distractors") ?? "$89$\n$79$\n$45$"} onChange={(v) => set("distractors", v)} /></label>
      )}
      <label className="cedFull">Hint <input value={b.hint ?? ""} placeholder={inh("hint") ?? "One hint (or use steps below)"} onChange={(e) => set("hint", e.target.value)} /></label>
      <label className="cedFull">Steps: a hint ladder, one step per line
        <Lines label="Steps" value={b.steps} placeholder={inh("steps") ?? "First find how many marbles there are in all: $3 \\times 24$.\nThen take away the $17$ she gives away."} onChange={(v) => set("steps", v)} /></label>
      <label className="cedFull">Solution <textarea rows={2} value={b.solution ?? ""} placeholder={inh("solution") ?? "$3 \\times 24 = 72$ marbles in all, and $72 - 17 = 55$."} onChange={(e) => set("solution", e.target.value)} /></label>
      <div className="row">
        <label>Picture <input value={b.image ?? ""} placeholder={inh("image") ?? "/canned/<bank>/<file>.svg"} onChange={(e) => set("image", e.target.value)} style={{ width: "18rem" }} /></label>
        <label>Picture description <input value={b.imageAlt ?? ""} placeholder={inh("imageAlt") ?? "for screen readers"} onChange={(e) => set("imageAlt", e.target.value)} style={{ width: "18rem" }} /></label>
        <Upload bank={bank} onPath={(path) => set("image", path)} needAlt={!(b.imageAlt ?? base?.imageAlt)} />
      </div>
    </div>
  );
}

export function Preview({ bank, it }: { bank: string; it: CannedItem }) {
  const [k, setK] = useState(0), [mode, setMode] = useState<"original" | "mc" | "typed">("original"), [seed, setSeed] = useState(1);
  const kk = Math.min(k, it.variants?.length ?? 0);
  const body = kk ? { ...it, ...it.variants![kk - 1] } : it;
  let modes: ("original" | "mc" | "typed")[] = ["original"];
  try { modes = ["original", ...(canChoose(body) ? ["mc" as const] : []), ...(canType(body) ? ["typed" as const] : [])]; } catch { /* half-written */ }
  let p = null, err = "";
  try { p = cannedProblem(bank, it, kk, modes.includes(mode) ? mode : "original", mulberry32(seed)); } catch (e) { err = (e as Error).message; }
  const src = usePicture(p?.image);
  return (
    <div>
      <div className="row small">
        <label>Version <select value={kk} onChange={(e) => setK(+e.target.value)}>{[0, ...(it.variants ?? []).map((_, i) => i + 1)].map((v) => <option key={v} value={v}>{v === 0 ? "as written" : `variant ${v}`}</option>)}</select></label>
        <label>Asked as <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>{modes.map((m) => <option key={m} value={m}>{m === "original" ? "as written" : m === "mc" ? "multiple choice" : "typed"}</option>)}</select></label>
        <label>Choice order (seed) <input type="number" value={seed} min={1} onChange={(e) => setSeed(Math.max(1, +e.target.value || 1))} style={{ width: "6rem" }} /></label>
      </div>
      {err ? <p className="warn">Can&apos;t build it yet: {err}</p> : p && <ProblemCard p={src ? { ...p, image: src } : p} title={`${it.id}#${kk}`} />}
    </div>
  );
}

export default function CannedEditor({ bank, it, onChange, skills, locked, problems, onClose }: {
  bank: string; it: CannedItem; onChange: (it: CannedItem) => void; skills: string[];
  /** On disk as live/retired: the id is permanent and variants can't be removed. */
  locked: { id: boolean; variants: number };
  problems: { errors: string[]; warnings: string[] }; onClose: () => void;
}) {
  const [raw, setRaw] = useState<string | null>(null), [rawErr, setRawErr] = useState("");
  const set = <K extends keyof CannedItem>(k: K, v: CannedItem[K] | undefined) => onChange(put(it, k, v));
  const prov = it.provenance ?? { author: "", created: "", origin: "original", basis: "", license: "" };
  const setProv = (k: keyof CannedItem["provenance"], v: string) => onChange({ ...it, provenance: put(prov, k, v) });
  return (
    <div className="cedWrap">
      <div className="cedForm">
        <div className="row">
          <label>Id <input value={it.id} disabled={locked.id} title={locked.id ? "This item has been served: its id is permanent" : "lowercase letters, digits and dashes; permanent once live"} onChange={(e) => set("id", e.target.value)} style={{ width: "14rem" }} /></label>
          <label>Status <select value={it.status} onChange={(e) => set("status", e.target.value as CannedItem["status"])}>
            {(["draft", "live", "retired"] as const).filter((s) => !locked.id || s !== "draft").map((s) => <option key={s} value={s}>{s}</option>)}
          </select></label>
          <label>Skill <input list="cedSkills" value={it.skill} onChange={(e) => set("skill", e.target.value)} style={{ width: "13rem" }} /></label>
          <datalist id="cedSkills">{skills.map((s) => <option key={s} value={s} />)}</datalist>
          <label>Difficulty <select value={it.difficulty ?? ""} onChange={(e) => set("difficulty", e.target.value ? (+e.target.value as 1 | 2 | 3) : undefined)}><option value="">—</option><option value="1">1 easy</option><option value="2">2</option><option value="3">3 hard</option></select></label>
          <label>Tags <input value={(it.tags ?? []).join(", ")} placeholder="money, change" onChange={(e) => set("tags", e.target.value ? e.target.value.split(/,\s*/) : undefined)} style={{ width: "12rem" }} /></label>
        </div>
        {raw === null ? <>
          <BodyForm bank={bank} b={it} onChange={(b) => onChange({ ...(b as CannedItem) })} />
          <h4>Variants: the same problem with other numbers <span className="muted small">(review asks the item as written first, then these; blank boxes use the item&apos;s)</span></h4>
          {(it.variants ?? []).map((v, i) => (
            <details key={i} className="cedVariant" open={!v.prompt}>
              <summary>Variant {i + 1}{v.prompt ? `: ${v.prompt.slice(0, 80)}` : ""}</summary>
              <BodyForm bank={bank} b={v} base={it} onChange={(nv) => set("variants", it.variants!.map((x, j) => (j === i ? nv : x)))} />
              <button type="button" disabled={i < locked.variants} title={i < locked.variants ? "Review refers to this variant by number" : undefined}
                onClick={() => set("variants", it.variants!.filter((_, j) => j !== i))}>Remove variant {i + 1}</button>
            </details>
          ))}
          <button type="button" onClick={() => set("variants", [...(it.variants ?? []), { prompt: it.prompt, answer: structuredClone(it.answer), ...(it.distractors ? { distractors: [...it.distractors] } : {}), ...(it.steps ? { steps: [...it.steps] } : {}), solution: it.solution }])}>+ Variant (a copy to change the numbers in)</button>
          <h4>Provenance <span className="muted small">(required: original or licensed only, never copied from a textbook, MATHCOUNTS or AoPS)</span></h4>
          <div className="row">
            <label>Author <input value={prov.author} onChange={(e) => setProv("author", e.target.value)} style={{ width: "9rem" }} /></label>
            <label>Created <input type="date" value={prov.created} onChange={(e) => setProv("created", e.target.value)} /></label>
            <label>Origin <select value={prov.origin} onChange={(e) => setProv("origin", e.target.value)}>{["original", "legacy-saab", "public-domain", "licensed"].map((o) => <option key={o}>{o}</option>)}</select></label>
            <label>License <input value={prov.license} onChange={(e) => setProv("license", e.target.value)} style={{ width: "7rem" }} /></label>
          </div>
          <label className="cedFull">Basis: how it was made <input value={prov.basis} placeholder="Written for this site; a two-step multiply-then-subtract story." onChange={(e) => setProv("basis", e.target.value)} /></label>
          {prov.origin === "licensed" && <label className="cedFull">Attribution <input value={prov.attribution ?? ""} onChange={(e) => setProv("attribution", e.target.value)} /></label>}
        </> : <>
          <label className="cedFull">The item as JSON <textarea rows={24} className="cedRaw" value={raw} onChange={(e) => setRaw(e.target.value)} spellCheck={false} /></label>
          {rawErr && <p className="warn">{rawErr}</p>}
        </>}
        <div className="row">
          {raw === null ? <button type="button" onClick={() => { setRaw(JSON.stringify(it, null, 2)); setRawErr(""); }}>Edit as JSON</button> : <>
            <button type="button" className="primary" onClick={() => { try { onChange(JSON.parse(raw)); setRaw(null); } catch (e) { setRawErr(`Not valid JSON: ${(e as Error).message}`); } }}>Apply JSON</button>
            <button type="button" onClick={() => setRaw(null)}>Back to the form</button>
          </>}
          <button type="button" onClick={onClose}>Done</button>
        </div>
      </div>
      <div className="cedSide">
        {problems.errors.map((e, i) => <p key={i} className="adminFlag">✗ {e}</p>)}
        {problems.warnings.map((w, i) => <p key={i} className="muted small">⚠ {w}</p>)}
        {!problems.errors.length && <p className="ok small">✓ The validator is happy{problems.warnings.length ? " (see the advice above)" : ""}.</p>}
        <Preview bank={bank} it={it} />
      </div>
    </div>
  );
}
