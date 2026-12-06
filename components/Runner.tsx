"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { mulberry32, parseAnswer } from "@/lib/rng";
import type { Problem } from "@/lib/generators";
import { saveResult } from "@/lib/progress";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";

type Gen = (seed: number, count: number, variant: number) => Problem[];
export default function Runner({ id, title, gen, timed, variants, counts }: { id: string; title: string; gen: Gen; timed?: number; variants?: string[]; counts?: number[] }) {
  const [count, setCount] = useState(() => counts?.[0] ?? 10); const [variant, setVariant] = useState(0);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [phase, setPhase] = useState<"setup" | "run" | "done">("setup");
  const [problems, setProblems] = useState<Problem[]>([]);
  const [idx, setIdx] = useState(0); const [input, setInput] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<null | { ok: boolean; text: string }>(null);
  const [score, setScore] = useState(0); const [missed, setMissed] = useState<Problem[]>([]);
  const [secsLeft, setSecsLeft] = useState(timed ?? 0); const [saveWarn, setSaveWarn] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = (ps: Problem[], s: number) => {
    setProblems(ps); setIdx(0); setScore(0); setMissed([]); setFeedback(null); setInput(""); setPicked(null);
    setSeed(s); setPhase("run"); if (timed) setSecsLeft(timed);
  };
  useEffect(() => {
    if (phase !== "run" || !timed) return;
    timer.current = setInterval(() => setSecsLeft((v) => { if (v <= 1) { finish(); return 0; } return v - 1; }), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timed, problems]);
  const finish = (finalScore = score, finalMissed = missed) => {
    if (timer.current) clearInterval(timer.current);
    setPhase("done");
    if (!saveResult({ suite: id, title, total: problems.length, correct: finalScore, when: Date.now(), seed })) setSaveWarn(true);
  };
  const p = problems[idx];
  const check = () => {
    if (!p || feedback) return;
    let ok = false, text = "";
    if (p.choices) { ok = picked === p.answerIndex; text = ok ? "Correct." : `Not quite — correct answer: ${p.choices[p.answerIndex ?? 0]}`; }
    else { const v = parseAnswer(input); ok = v !== null && Math.abs(v - (p.answer ?? NaN)) <= (p.tolerance ?? 0.01); text = ok ? "Correct." : `Not quite — answer: ${p.answer}`; }
    const ns = score + (ok ? 1 : 0), nm = ok ? missed : [...missed, p];
    setScore(ns); if (!ok) setMissed(nm);
    setFeedback({ ok, text: `${text} ${p.solution}` });
    if (timed) next(ns, nm);
  };
  const next = (s = score, m = missed) => {
    setFeedback(null); setInput(""); setPicked(null);
    if (idx + 1 >= problems.length) finish(s, m); else setIdx(idx + 1);
  };

  if (phase === "setup") return (
    <main className="wrap"><h1>{title}</h1>
      <div className="card"><p className="muted" style={{ marginTop: 0 }}>Fresh problems, generated for you. Every answer comes with a worked solution, and missed problems can be redone at the end.</p>
        {variants && variants.length > 0 && <><h3 style={{ margin: "0 0 .2rem" }}>What kind of problems?</h3>
        {variants.length <= 10
          ? <div className="segmented" role="group" aria-label="Kind of problems">{variants.map((v, i) => <button key={v} aria-pressed={variant === i} onClick={() => setVariant(i)}>{v}</button>)}</div>
          : <select value={variant} onChange={(e) => setVariant(+e.target.value)} aria-label="Kind of problems">{variants.map((v, i) => <option key={v} value={i}>{v}</option>)}</select>}</>}
        <h3 style={{ margin: "0 0 .2rem" }}>How many problems?</h3>
        <div className="segmented" role="group" aria-label="Number of problems">
          {(counts ?? [5, 10, 15, 20, 30]).map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
        </div>
        {timed && <p className="muted">Timed: {timed} seconds, as many as you can — new problem after each answer.</p>}
        <button className="primary" onClick={() => start(gen(seed, timed ? 200 : count, variant), seed)}>Start test</button>
        <p className="muted">Seed {seed} — same seed, same problems. <button className="link" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>New seed</button></p>
      </div></main>);
  if (phase === "done") return (
    <main className="wrap"><h1>{title} — Results</h1>
      <div className="card"><p className="scoreBig">{problems.length ? Math.round(score / problems.length * 100) : 0}%</p><p className="bigscore">{score} / {problems.length} correct</p>
        {saveWarn && <p role="alert" className="warn">Could not save this result to browser storage (it may be full or blocked).</p>}
        <div className="row">
          <button className="primary" onClick={() => start(gen(Math.floor(Math.random() * 1e9), timed ? 200 : count, variant), Math.floor(Math.random() * 1e9))}>New test</button>
          {missed.length > 0 && <button onClick={() => start(missed, seed)}>Redo {missed.length} missed</button>}
          <a className="btn" href="/progress">View progress</a><a className="btn" href="/">All tests</a></div>
        {missed.length > 0 && <><h2>Missed problems — worked solutions</h2>{missed.map((m, i) => <div key={i} className="missed"><p><MathText text={m.prompt} /></p><p className="muted"><MathText text={m.solution} /></p></div>)}</>}
      </div></main>);
  return (
    <main className="wrap"><h1>{title}</h1>
      <div className="card runnerCard"><div className="runnerMain">
        <p className="prompt">{p && <MathText text={p.prompt} />}</p>
        {p?.graph && <FunctionGraph spec={p.graph} />}
        {p?.choices ? <div className="choices">{p.choices.map((c, i) => (
          <button key={i} disabled={!!feedback} className={picked === i ? "choice picked" : "choice"} onClick={() => setPicked(i)}>{String.fromCharCode(65 + i)}. <MathText text={c} /></button>))}</div>
        : <form onSubmit={(e) => { e.preventDefault(); check(); }}><input aria-label="Your answer" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Your answer (e.g. 42, 3/4, 1 1/2)" autoFocus /></form>}
        {p?.hint && !feedback && <details><summary>Hint</summary><p><MathText text={p.hint} /></p></details>}
        {feedback && <p role="status" className={feedback.ok ? "ok" : "bad"}><MathText text={feedback.text} /></p>}
        <div className="row">{!feedback ? <button className="primary" onClick={check}>Check answer</button>
          : !timed && <button className="primary" onClick={() => next()}>Next problem</button>}
          <button onClick={() => finish()}>Finish now</button></div>
        </div>
        <aside className="runnerSide"><h3>Session</h3>
          <div className="stat"><strong>{idx + 1} / {problems.length}</strong><span>problem</span></div>
          <div className="stat"><strong>{score}</strong><span>correct so far</span></div>
          {timed ? <div className="stat"><strong>{secsLeft}s</strong><span>time left</span></div> : null}
          <div className="progress"><div style={{ width: `${(idx / problems.length) * 100}%` }} /></div>
        </aside>
      </div></main>);
}
