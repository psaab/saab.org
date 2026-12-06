"use client";
// One test run: setup → focus-mode run → results → redo missed.
// Answers live in a ref as well as state so the timer callback and
// "Finish now" always see the latest values (no stale closures).
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Problem } from "@/lib/problem";
import { grade, score, fmtScore, boardMarks, rightAnswer, givenAnswer, answered, type Given } from "@/lib/grade";
import { saveResult } from "@/lib/progress";
import type { OptionGroup } from "@/lib/tests/types";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";
import PairBoard, { type Pairs } from "@/components/PairBoard";

// opts[i] is the chosen index in options[i].choices.
export type Gen = (seed: number, count: number, opts: number[]) => Problem[] | Promise<Problem[]>;
// score: 0…1 (partial credit for boards and the factor drill); ok = full marks.
interface Answer { p: Problem; given: Given; ok: boolean; tries: number; score: number }
const total = (as: Answer[]) => as.reduce((s, a) => s + a.score, 0);
const newSeed = () => Math.floor(Math.random() * 1e9);
const TIMED_BATCH = 300; // problems pre-generated for a timed run (more than anyone answers)

export function Content({ p, text }: { p: Problem; text: string }) {
  return <MathText text={text} html={p.html} />;
}

export default function Runner({ id, title, gen, timed, options, counts, intro }: {
  id: string; title: string; gen: Gen; timed?: number; options?: OptionGroup[]; counts?: number[]; intro?: string;
}) {
  const groups = options ?? [];
  const countList = counts ?? [5, 10, 15, 20, 30];
  const [count, setCount] = useState(countList[1] ?? countList[0]);
  const [opts, setOpts] = useState<number[]>(() => groups.map((g) => g.default ?? 0));
  const [seed, setSeed] = useState<number | null>(null);
  const [phase, setPhase] = useState<"setup" | "loading" | "run" | "done">("setup");
  const [problems, setProblems] = useState<Problem[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [fields, setFields] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [pairs, setPairs] = useState<Pairs>([]);
  const [attempt, setAttempt] = useState(0);
  const [retryMsg, setRetryMsg] = useState("");
  const [feedback, setFeedback] = useState<null | { ok: boolean; answer: string; score: number; given: Given }>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const answersRef = useRef<Answer[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(0);
  const [err, setErr] = useState("");
  const [saveWarn, setSaveWarn] = useState(false);
  const [copied, setCopied] = useState(false);
  const runSeed = useRef(0);
  const runOpts = useRef<number[]>([]);
  const isRedo = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Shareable setup: ?seed=…&o=1.0.2&n=… pre-fills the form (same seed + options = same test).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = Number(q.get("seed")), n = Number(q.get("n"));
    setSeed(Number.isInteger(s) && s > 0 ? s : newSeed());
    const o = (q.get("o") ?? q.get("kind") ?? "").split(".").map(Number);
    // A link from before an option group was added has fewer values: the rest keep their defaults.
    if (q.get("o") || q.get("kind")) {
      if (o.length <= groups.length && o.every((v, i) => Number.isInteger(v) && v >= 0 && v < groups[i].choices.length))
        setOpts(groups.map((g, i) => i < o.length ? o[i] : g.default ?? 0));
    }
    if (countList.includes(n)) setCount(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetQuestion = () => { setFeedback(null); setInput(""); setFields([]); setPicked(null); setChecked([]); setPairs([]); setAttempt(0); setRetryMsg(""); };

  const begin = (ps: Problem[], s: number, redo: boolean) => {
    if (!ps.length) { setErr("No problems were generated."); setPhase("setup"); return; }
    runSeed.current = s; isRedo.current = redo;
    answersRef.current = []; setAnswers([]); setProblems(ps); setIdx(0); resetQuestion(); setSaveWarn(false);
    if (timed) { setDeadline(Date.now() + timed * 1000); setNow(Date.now()); }
    setPhase("run");
  };

  const shareUrl = (s: number, o: number[], n: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("seed", String(s));
    url.searchParams.delete("kind");
    if (groups.length) url.searchParams.set("o", o.join(".")); else url.searchParams.delete("o");
    if (!timed) url.searchParams.set("n", String(n)); else url.searchParams.delete("n");
    return url;
  };
  const copyLink = async (s: number, o: number[], n: number) => {
    try {
      await navigator.clipboard.writeText(shareUrl(s, o, n).toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard unavailable */ }
  };

  const start = async (s: number, o = opts) => {
    setErr(""); setPhase("loading"); setSeed(s); runOpts.current = o;
    window.history.replaceState(null, "", shareUrl(s, o, count));
    try { begin(await gen(s, timed ? TIMED_BATCH : count, o), s, false); }
    catch (e) { setErr(`Could not load this test: ${(e as Error).message}`); setPhase("setup"); }
  };

  const phaseRef = useRef(phase); phaseRef.current = phase;
  const finish = () => {
    if (phaseRef.current !== "run") return;
    phaseRef.current = "done";
    const done = answersRef.current;
    if (done.length && !isRedo.current) {
      const kind = groups.map((g, i) => g.choices[runOpts.current[i]]).filter(Boolean).join(" · ") || undefined;
      const ok = saveResult({ suite: id, title, total: done.length, correct: Math.round(total(done) * 1e4) / 1e4, when: Date.now(), seed: runSeed.current, kind, o: groups.length ? runOpts.current.join(".") : undefined, n: timed ? undefined : problems.length });
      if (!ok) setSaveWarn(true);
    }
    setPhase("done");
  };
  const finishRef = useRef(finish); finishRef.current = finish;

  // Timer: wall-clock deadline, so a backgrounded tab can't stretch the time.
  useEffect(() => {
    if (phase !== "run" || !timed) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= deadline) finishRef.current(); }, 250);
    return () => clearInterval(t);
  }, [phase, timed, deadline]);

  const p = problems[idx];
  const advance = () => {
    resetQuestion();
    if (idx + 1 >= problems.length) finish(); else setIdx(idx + 1);
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const check = () => {
    if (!p || feedback || phase !== "run") return;
    const given: Given = { input, picked, checked, fields, pairs };
    if (!answered(p, given)) { if (p.board) setRetryMsg("Pair every tile first."); return; }
    const ok = grade(p, given);
    const tries = attempt + 1;
    if (!ok && tries < (p.tries ?? 1) && !timed) { // another go, with more help
      const help = p.onWrong?.(tries);
      setAttempt(tries);
      setRetryMsg(help?.hint ?? "Not quite — try again.");
      if (help?.prefill !== undefined) setInput(help.prefill);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    const sc = score(p, given, tries);
    answersRef.current = [...answersRef.current, { p, given, ok: ok && sc >= 1, tries, score: sc }]; setAnswers(answersRef.current);
    if (timed) { advance(); return; } // timed: no pause, straight to the next one
    setRetryMsg("");
    setFeedback({ ok: ok && sc >= 1, answer: rightAnswer(p), score: sc, given });
  };

  // Keyboard: A–E picks a choice, Enter checks / goes to the next problem.
  // Keep latest handler in a ref so the listener attaches once per run (not 4x/sec in timed mode).
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest(".board")) return; // Enter/Space on a board tile picks it
    if (p?.choices && !feedback) {
      const i = e.key.toUpperCase().charCodeAt(0) - 65;
      if (e.key.length === 1 && i >= 0 && i < p.choices.length) {
        if (p.answerIndices) setChecked((c) => c.includes(i) ? c.filter((x) => x !== i) : [...c, i]); else setPicked(i);
        return;
      }
    }
    if (e.key === "Enter") { e.preventDefault(); if (feedback) advance(); else check(); }
  };
  useEffect(() => {
    if (phase !== "run") return;
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  if (phase === "setup" || phase === "loading") return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">← All tests</Link>
      <div className="card setupCard">
        <div className="setupHead">
          <h1>{title}</h1>
          <p>{intro ?? "Fresh problems every time. Each answer comes with a worked solution, and you can redo the ones you missed at the end."}</p>
        </div>
        <div className="setupBody">
          {groups.map((g, gi) => g.choices.length > 1 && (
            <div key={g.label} className="optBlock">
              <h3>{g.label}</h3>
              {g.choices.length <= 10 ? (
                <div className="segmented" role="group" aria-label={g.label}>
                  {g.choices.map((v, i) => (
                    <button key={v} aria-pressed={opts[gi] === i} onClick={() => setOpts(opts.map((x, j) => j === gi ? i : x))}>{v}</button>
                  ))}
                </div>
              ) : (
                <select value={opts[gi]} onChange={(e) => setOpts(opts.map((x, j) => j === gi ? +e.target.value : x))} aria-label={g.label}>
                  {g.choices.map((v, i) => <option key={v} value={i}>{v}</option>)}
                </select>
              )}
              {g.notes?.[opts[gi]] && <p className="optNote">{g.notes[opts[gi]]}</p>}
            </div>
          ))}
          {!timed && countList.length > 1 && (
            <div className="optBlock">
              <h3>How many problems?</h3>
              <div className="segmented" role="group" aria-label="Number of problems">
                {countList.map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
              </div>
            </div>
          )}
          {timed && <p className="optNote">Timed challenge: <strong>{timed} seconds</strong>. Answer as many as you can — the next problem appears immediately after each answer.</p>}
          <div className="row" style={{ marginTop: "1rem" }}>
            <button className="primary" disabled={phase === "loading" || seed === null} onClick={() => seed !== null && start(seed)}>
              {phase === "loading" ? "Loading…" : "Start test"}
            </button>
            {seed !== null && (
              <button type="button" onClick={() => copyLink(seed, opts, count)}>
                {copied ? "✓ Link copied" : "Copy quiz link"}
              </button>
            )}
          </div>
          {err && <p role="alert" className="warn" style={{ marginTop: ".8rem" }}>{err}</p>}
          <div className="seedBar">
            <span>Test number <span className="seedChip">{seed ?? "…"}</span> — same number &amp; options always generate the exact same quiz.</span>
            <button className="link" onClick={() => setSeed(newSeed())}>New number</button>
          </div>
        </div>
      </div>
    </main>
  );

  if (phase === "done") {
    const right = total(answers), missed = answers.filter((a) => !a.ok); // partly right counts as missed
    const pct = answers.length ? Math.round((right / answers.length) * 100) : 0;
    const radius = 54, circ = 2 * Math.PI * radius;
    const strokeColor = pct >= 80 ? "var(--good)" : pct >= 60 ? "var(--accent)" : "var(--bad)";
    const headline = !answers.length ? "Session ended" : pct === 100 ? "Perfect score!" : pct >= 80 ? "Great mastery!" : pct >= 60 ? "Solid progress!" : "Good practice — review below";
    return (
      <main className="wrap wrapNarrow">
        <Link href="/" className="crumb">← All tests</Link>
        <h1>{title} — Results</h1>
        <div className="card">
          <div className="resultsHero">
            <div className="scoreRing" aria-label={`Score: ${pct} percent`}>
              <svg viewBox="0 0 128 128">
                <circle className="scoreRingTrack" cx="64" cy="64" r={radius} />
                <circle className="scoreRingFill" cx="64" cy="64" r={radius} stroke={strokeColor} strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} />
              </svg>
              <div className="scoreRingText">
                <strong>{pct}%</strong>
                <span>{pct >= 80 ? "Mastered" : "Accuracy"}</span>
              </div>
            </div>
            <div className="resultsMeta">
              <h2>{headline}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fmtScore(right)} of {answers.length} correct{timed ? ` in ${timed} seconds` : ""}.
                {!timed && answers.length < problems.length ? ` You answered ${answers.length} of ${problems.length} problems; only answered problems are scored.` : ""}
              </p>
              <div className="resultsStats">
                <div className="statChip"><strong>{fmtScore(right)} / {answers.length}</strong><span>Score</span></div>
                <div className="statChip"><strong>{missed.length}</strong><span>To review</span></div>
                <div className="statChip"><strong>#{runSeed.current}</strong><span>Test number</span></div>
              </div>
            </div>
          </div>
          {answers.some((a) => a.score > 0 && a.score < 1) && (
            <p className="muted small">Partly right problems count their share{answers.some((a) => a.p.board) ? " (the fraction of pairs right)" : " (factors you found yourself)"}; they are listed below and can be redone.</p>
          )}
          {saveWarn && <p role="alert" className="warn">Could not save this result to browser storage (it may be full or blocked).</p>}
          <div className="row">
            <button className="primary" onClick={() => start(newSeed(), runOpts.current)}>New test</button>
            {missed.length > 0 && <button onClick={() => begin(missed.map((m) => m.p), runSeed.current, true)}>Redo {missed.length} missed</button>}
            <button onClick={() => start(runSeed.current, runOpts.current)}>Same test again</button>
            <button onClick={() => setPhase("setup")}>Change options</button>
            <button type="button" onClick={() => copyLink(runSeed.current, runOpts.current, problems.length)}>{copied ? "✓ Link copied" : "Copy quiz link"}</button>
            <Link className="btn" href="/progress">View progress</Link>
            <Link className="btn" href="/">All tests</Link>
          </div>

          {missed.length > 0 && (
            <>
              <h2>Missed problems — worked solutions</h2>
              {missed.map((m, i) => (
                <div key={i} className="missed">
                  <div className="promptSmall"><Content p={m.p} text={m.p.prompt} /></div>
                  {m.p.image && <div className="mediaStage"><img className="qimg" src={m.p.image} alt="Picture for this question" /></div>}
                  {m.p.graph && <div className="mediaStage"><FunctionGraph spec={m.p.graph} /></div>}
                  {m.score > 0 && (
                    <p className="muted small">Score for this problem: {fmtScore(m.score)} of 1{m.p.creditByTries ? ` (${m.tries === 2 ? "1 factor was given as a hint" : `${m.tries - 1} factors were given as hints`})` : ""}.</p>
                  )}
                  {m.p.board ? (
                    <PairBoard board={m.p.board} html={m.p.html} pairs={m.given.pairs ?? []} marks={boardMarks(m.p, m.given)} />
                  ) : (
                    <>
                      <div className="missedCompare">
                        <span className="pill bad">Your answer: {m.p.choices ? <Content p={m.p} text={givenAnswer(m.p, m.given)} /> : <span className="typed">{givenAnswer(m.p, m.given)}</span>}</span>
                        <span className="pill good">Correct: <Content p={m.p} text={rightAnswer(m.p)} /></span>
                      </div>
                      <div className="solution">
                        <span className="solutionLabel">Worked solution</span>
                        <Content p={m.p} text={m.p.solution} />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </main>
    );
  }

  const secsLeft = timed ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const right = total(answers);
  const pctProgress = timed ? (1 - secsLeft / timed) * 100 : ((idx + (feedback ? 1 : 0)) / problems.length) * 100;
  const fbTone = feedback ? (feedback.ok ? "isRight" : feedback.score > 0 ? "isPart" : "isWrong") : "";

  return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">← All tests</Link>
      <h1 style={{ fontSize: "clamp(1.35rem,2.2vw,1.7rem)", marginBottom: ".6rem" }}>{title}</h1>
      <div className="card runnerCard">
        <div className="runnerHud">
          <div className="hudLeft">
            <span className="hudStep">
              {timed ? `Problem ${answers.length + 1}` : `Problem ${idx + 1} of ${problems.length}`}
            </span>
            {!timed && problems.length <= 30 && (
              <div className="stepDots" aria-hidden="true">
                {problems.map((_, i) => {
                  const ans = answers[i];
                  const cls = ans ? (ans.ok ? "ok" : ans.score > 0 ? "part" : "bad") : i === idx ? "cur" : "";
                  return <span key={i} className={`stepDot${cls ? " " + cls : ""}`} />;
                })}
              </div>
            )}
          </div>
          <div className="hudRight">
            <span className="hudBadge" title="Correct answers so far">
              ✓ {fmtScore(right)} / {answers.length}
            </span>
            {timed ? (
              <span className={`hudBadge ${secsLeft <= 15 ? "timerUrgent" : "timer"}`} aria-live="off">
                ⏱ {secsLeft}s
              </span>
            ) : null}
          </div>
        </div>
        <div className="progressTrack" aria-hidden="true">
          <div style={{ width: `${Math.min(100, Math.max(0, pctProgress))}%` }} />
        </div>

        <div className="runnerMain">
          <div className="prompt">{p && <Content p={p} text={p.prompt} />}</div>
          {p?.image && <div className="mediaStage"><img className="qimg" src={p.image} alt="Picture for this question" /></div>}
          {p?.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}

          {p?.board ? (
            <PairBoard
              key={idx}
              board={p.board}
              html={p.html}
              pairs={feedback?.given.pairs ?? pairs}
              onChange={feedback ? undefined : (v) => { setPairs(v); setRetryMsg(""); }}
              marks={feedback ? boardMarks(p, feedback.given) : undefined}
            />
          ) : p?.choices ? (
            <>
              {p.answerIndices && <p className="muted small" style={{ marginTop: 0 }}>Select every correct answer.</p>}
              <div className="choices">
                {p.choices.map((c, i) => {
                  const on = p.answerIndices ? checked.includes(i) : picked === i;
                  const mark = feedback ? (p.answerIndices ? p.answerIndices.includes(i) : p.answerIndex === i) ? " right" : on ? " wrong" : "" : "";
                  return (
                    <button
                      key={i}
                      disabled={!!feedback}
                      aria-pressed={on}
                      className={`choice${on ? " picked" : ""}${mark}`}
                      onClick={() => p.answerIndices ? setChecked((cs) => cs.includes(i) ? cs.filter((x) => x !== i) : [...cs, i]) : setPicked(i)}
                    >
                      <span className="letter">{p.answerIndices ? (on ? "✓" : "") : String.fromCharCode(65 + i)}</span>
                      <span className="choiceBody"><Content p={p} text={c} /></span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : p?.fields ? (
            <form className="fields" onSubmit={(e) => { e.preventDefault(); if (feedback) advance(); else check(); }}>
              {p.fields.map((f, i) => (
                <label key={i}>
                  <MathText text={f.label} /> =
                  <input
                    ref={i === 0 ? inputRef : undefined}
                    aria-label={`Value of ${f.label}`}
                    value={fields[i] ?? ""}
                    disabled={!!feedback}
                    autoFocus={i === 0}
                    autoComplete="off"
                    inputMode="decimal"
                    onChange={(e) => { const v = [...fields]; v[i] = e.target.value; setFields(v); }}
                  />
                </label>
              ))}
              <button type="submit" hidden />
            </form>
          ) : (
            <form className="answerRow" onSubmit={(e) => { e.preventDefault(); if (feedback) advance(); else check(); }}>
              <input
                ref={inputRef}
                aria-label="Your answer"
                value={input}
                disabled={!!feedback}
                onChange={(e) => setInput(e.target.value)}
                placeholder={p?.placeholder ?? (p?.check || (p?.accept && p.answer === undefined) ? "Your answer" : "e.g. 42, 3/4, 1 1/2, 2.5")}
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode={p?.check || p?.accept ? "text" : "decimal"}
              />
              {p?.unit && <span className="unit">{p.unit}</span>}
            </form>
          )}

          {retryMsg && !feedback && <p role="status" className="bad" style={{ margin: ".7rem 0" }}><MathText text={retryMsg} /></p>}
          {p?.hint && !feedback && (
            <details className="hintBox">
              <summary>Hint</summary>
              <p><Content p={p} text={p.hint} /></p>
            </details>
          )}

          {feedback && (
            <div role="status" className={`feedback ${fbTone}`}>
              <p className={`feedbackBanner ${feedback.ok ? "ok" : feedback.score > 0 ? "" : "bad"}`}>
                {p.board
                  ? (feedback.ok ? "✓ All pairs right." : `${Math.round(feedback.score * p.board.left.length)} of ${p.board.left.length} pairs right — the right partner is shown under each wrong pair.`)
                  : (feedback.ok
                    ? "✓ Correct!"
                    : feedback.score > 0
                      ? `Correct, with ${attempt === 1 ? "1 factor" : `${attempt} factors`} given as ${attempt === 1 ? "a hint" : "hints"}: score ${fmtScore(feedback.score)} of 1.`
                      : <>✗ Not quite — the answer is <Content p={p} text={feedback.answer} />{/[.!?]\s*$/.test(feedback.answer.replace(/<[^>]*>/g, "")) ? "" : "."}</>)}
              </p>
              {!p.board && (
                <div className="solution">
                  <span className="solutionLabel">Worked solution</span>
                  <Content p={p} text={p.solution} />
                </div>
              )}
            </div>
          )}

          <div className="runnerActions">
            <div className="runnerActionsLeft">
              {!feedback ? (
                <button className="primary" onClick={check}>Check answer</button>
              ) : (
                <button className="primary" onClick={advance} autoFocus>
                  {idx + 1 >= problems.length ? "See results" : "Next problem →"}
                </button>
              )}
              <button className="ghost" onClick={() => finish()}>Finish now</button>
            </div>
            <p className="kbdHint">
              {p?.board ? <>Use <kbd>Tab</kbd> &amp; <kbd>Space</kbd> to pair, </> : p?.choices ? <><kbd>A</kbd>–<kbd>E</kbd> to choose, </> : null}
              <kbd>Enter</kbd> to {feedback ? "continue" : "check"}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
