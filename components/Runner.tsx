"use client";
// One test run: setup → distraction-free focus-mode run → results → redo missed.
// Answers live in a ref as well as state so the timer callback and
// "Finish now" always see the latest values (no stale closures).
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Problem } from "@/lib/problem";
import { grade, score, fmtScore, boardMarks, rightAnswer, givenAnswer, answered, type Given } from "@/lib/grade";
import { saveResult } from "@/lib/progress";
import type { OptionGroup } from "@/lib/tests/types";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";
import PairBoard, { type Pairs } from "@/components/PairBoard";
import Scratchpad from "@/components/Scratchpad";
import SymbolBar, { useCoarsePointer } from "@/components/SymbolBar";
import { answerKeys, numericAnswer } from "@/lib/keys";
import { levelOf } from "@/lib/levels";
import { decodeRun, encodeRun, RUN_KEYS } from "@/lib/sharelink";
import { diagnose, echoTex, unreadable } from "@/lib/answerecho";
import { clearRun, loadRun, saveRun, type SavedRun } from "@/lib/runstate";

// Young learners' whole-number answers need no minus or fraction keys.
const YOUNG = new Set(["grade3", "elementary"]);
import { KIND_GROUP } from "@/lib/suite";
import { LEVELS, loadLearning, loadRewards, milestones, recordRun, saveLearning, skillKey, streakInfo, toMastered, type Change, type Outcome, type RunKind, type Skill, skillName } from "@/lib/learning";
import { TESTS } from "@/lib/registry";

export type Gen = (seed: number, count: number, opts: number[]) => Problem[] | Promise<Problem[]>;
// hints: hint steps opened; solution: the full worked solution was opened before answering.
interface Answer { p: Problem; given: Given; ok: boolean; tries: number; score: number; hints?: number; solution?: boolean }
const total = (as: Answer[]) => as.reduce((s, a) => s + a.score, 0);
const newSeed = () => Math.floor(Math.random() * 1e9);
// A "solution" that only restates the answer ("Correct: 5", "Correct answer: …", "word — meaning")
// adds nothing under "the answer is …": don't show it twice.
// The original site's figures are small GIFs (graphs 165×120, number lines
// 576×58 with tiny printed labels). Small figures are shown larger; wide
// strips keep their natural size and scroll sideways on a narrow screen
// rather than shrinking until their labels can't be read.
function fitImages(root: HTMLElement | null, zoom?: (src: string, alt: string) => void) {
  if (!root) return;
  for (const img of root.querySelectorAll<HTMLImageElement>(".prompt img, .promptSmall img, .solution img, .mediaStage img.qimg")) {
    if (img.closest(".choice, .board")) continue;
    const fit = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || h < 50 || w < 90) return; // inline symbols stay as they are
      // A figure: a deliberate white card in both themes, a useful alt, and tap/Enter to enlarge.
      if (!img.dataset.figure) {
        img.dataset.figure = "1";
        img.classList.add("figure");
        const q = img.closest(".runnerCard, .missed")?.querySelector(".prompt, .promptSmall")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 90);
        if (/^(figure|picture for this question)?$/i.test(img.alt.trim()) && q) img.alt = `Figure for: ${q}`;
        if (zoom) {
          img.tabIndex = 0; img.setAttribute("role", "button"); img.title = "Enlarge";
          img.addEventListener("click", () => zoom(img.src, img.alt));
          img.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); zoom(img.src, img.alt); } });
        }
      }
      if (img.classList.contains("qimg")) { if (w < 200) img.style.width = `min(100%, ${w * 2}px)`; return; } // drawn diagrams keep their size
      if (w < 330) img.style.width = `min(100%, ${Math.round(w * (w < 200 ? 2.1 : 1.5))}px)`;
      else if (w / h > 4) { img.style.width = `${w}px`; img.style.maxWidth = "none"; }
    };
    if (img.complete) fit(); else img.addEventListener("load", fit, { once: true });
  }
}
const plainText = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\\[()[\]]/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
function repeatsAnswer(solution: string, answer: string) {
  const s = plainText(solution).replace(/[.\s]+$/, ""), a = plainText(answer).replace(/[.\s]+$/, "");
  if (!s) return true;
  if (!a) return false;
  const rest = s.replace(/^(correct( answer)?|the (correct )?answer is|answer)\s*[:\-—]?\s*/, "");
  return rest === a || (s.endsWith(a) && s.length - a.length < 40 && /[—:-]\s*$/.test(s.slice(0, s.length - a.length)));
}
const TIMED_BATCH = 300;

export function Content({ p, text }: { p: Problem; text: string }) {
  return <MathText text={text} html={p.html} />;
}

/** track: record results in the learning store (review queue, skill levels) as this kind of run.
 *  shareable: offer the quiz number and links (not for review sessions, whose problems are personal). */
export default function Runner({ id, title, gen, timed, options, counts, intro, track, shareable = true, setupExtra }: {
  id: string; title: string; gen: Gen; timed?: number; options?: OptionGroup[]; counts?: number[]; intro?: string;
  track?: RunKind; shareable?: boolean; setupExtra?: ReactNode;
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
  const [struck, setStruck] = useState<number[]>([]);
  const [pairs, setPairs] = useState<Pairs>([]);
  const [attempt, setAttempt] = useState(0);
  const [retryMsg, setRetryMsg] = useState("");
  const [feedback, setFeedback] = useState<null | { ok: boolean; answer: string; score: number; given: Given }>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const answersRef = useRef<Answer[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(0);
  const [hideTimer, setHideTimer] = useState(false);
  const [showScratch, setShowScratch] = useState(false);
  const [err, setErr] = useState("");
  const [saveWarn, setSaveWarn] = useState(false);
  const [copied, setCopied] = useState(false);
  const runSeed = useRef(0);
  const runOpts = useRef<number[]>([]);
  const isRedo = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const keyTarget = useRef<HTMLInputElement | null>(null); // the answer box the symbol keys type into
  const coarse = useCoarsePointer();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [learned, setLearned] = useState<null | { changes: Change[]; queued: number; retired: number; streak?: { days: number; freezes: number }; earned?: string[]; toward?: string[] }>(null);
  const [similarBusy, setSimilarBusy] = useState(false);
  const [hintStep, setHintStep] = useState(0);          // hint ladder steps shown for this problem
  const [note, setNote] = useState("");                 // a one-line notice ("Added — now 6 problems")
  const [zoom, setZoom] = useState<null | { src: string; alt: string }>(null);
  const [resume, setResume] = useState<SavedRun | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const runN = useRef(0);
  const saving = track === "test" && !timed; // runs that can be resumed
  const tracking = !!track && !timed;
  useEffect(() => { if (tracking) setSkills(loadLearning().skills.filter((s) => s.t === id)); }, [tracking, id, phase]);
  useEffect(() => { if (saving && phase === "setup") setResume(loadRun(id)); }, [saving, id, phase]);

  // Enter distraction-free focus mode while actively taking a test.
  useEffect(() => {
    if (phase === "run") {
      document.body.dataset.exam = "focus";
    } else {
      delete document.body.dataset.exam;
    }
    return () => { delete document.body.dataset.exam; };
  }, [phase]);

  useEffect(() => {
    // A shared link's problem set (lib/sharelink.ts), read once; the address
    // bar is then left clean (/test/<id>) — "Copy link" makes a link on demand.
    const url = new URL(window.location.href);
    const { seed: s, o, n } = decodeRun(url.searchParams);
    setSeed(s ?? newSeed());
    if (o && o.length <= groups.length && o.every((v, i) => v < groups[i].choices.length))
      setOpts(groups.map((g, i) => i < o.length ? o[i] : g.default ?? 0));
    if (n !== undefined && countList.includes(n)) setCount(n);
    if (RUN_KEYS.some((k) => url.searchParams.has(k))) {
      RUN_KEYS.forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetQuestion = () => {
    setFeedback(null); setInput(""); setFields([]); setPicked(null);
    setChecked([]); setStruck([]); setPairs([]); setAttempt(0); setRetryMsg(""); setHintStep(0);
  };

  const begin = (ps: Problem[], s: number, redo: boolean) => {
    if (!ps.length) { setErr("No problems were generated."); setPhase("setup"); return; }
    runSeed.current = s; isRedo.current = redo;
    answersRef.current = []; setAnswers([]); setProblems(ps); setIdx(0); resetQuestion(); setSaveWarn(false);
    if (timed) { setDeadline(Date.now() + timed * 1000); setNow(Date.now()); }
    setPhase("run");
  };

  // One short parameter: ?p=<seed base 36>[.<options>][-<count>], defaults left out.
  const shareUrl = (s: number, o: number[], n: number) =>
    `${window.location.origin}${window.location.pathname}?p=${encodeRun(s, o, timed ? undefined : n, { o: groups.map((g) => g.default ?? 0), n: countList[1] ?? countList[0] })}`;
  const copyLink = async (s: number, o: number[], n: number) => {
    const link = shareUrl(s, o, n);
    try { await navigator.clipboard.writeText(link); }
    catch { window.prompt("Copy this link:", link); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const start = async (s: number, o = opts) => {
    setErr(""); setPhase("loading"); setSeed(s); runOpts.current = o;
    try {
      const n = timed ? TIMED_BATCH : count, ps = await gen(s, n, o);
      runN.current = n;
      if (saving) clearRun(id);
      // Where each problem came from, so a missed one can be brought back for review.
      begin(ps.map((p, i) => (p.ref ? p : { ...p, ref: { t: id, s, o: o.join("."), n, i } })), s, false);
    }
    catch (e) { setErr(`Could not load this test: ${(e as Error).message}`); setPhase("setup"); }
  };

  // Resume a saved run: regenerate every problem from its reference, then restore the answers.
  const resumeRun = async (r: SavedRun) => {
    setErr(""); setPhase("loading");
    try {
      const base = await gen(r.seed, r.n, r.o), key = r.o.join(".");
      const ps: Problem[] = [];
      for (const ref of r.refs) {
        const p0 = ref.t === id && ref.s === r.seed && ref.n === r.n && ref.o === key ? base[ref.i]
          : (await (TESTS[ref.t]?.gen ?? gen)(ref.s, ref.n, ref.o ? ref.o.split(".").map(Number) : []))[ref.i];
        if (!p0) throw new Error("the saved problems no longer exist");
        ps.push({ ...p0, ref });
      }
      runSeed.current = r.seed; runOpts.current = r.o; runN.current = r.n; isRedo.current = false;
      setSeed(r.seed); setOpts(r.o);
      const as: Answer[] = r.answers.map((a) => ({ p: ps[a.i], given: a.given, ok: a.ok, tries: a.tries, score: a.score, hints: a.hints, solution: a.solution }));
      answersRef.current = as; setAnswers(as); setProblems(ps); resetQuestion(); setSaveWarn(false);
      setIdx(r.idx); setPhase("run");
    } catch (e) { clearRun(id); setResume(null); setErr(`Could not resume: ${(e as Error).message}. Start a new test.`); setPhase("setup"); }
  };
  // Save the run after every answer (and when a problem is added), so it can be resumed.
  const persist = (ps: Problem[], at: number, as: Answer[]) => {
    if (!saving || isRedo.current || !ps.every((q) => q.ref)) return;
    saveRun({ v: 1, id, seed: runSeed.current, o: runOpts.current, n: runN.current, refs: ps.map((q) => q.ref!), idx: at, when: Date.now(),
      answers: as.map((a) => ({ i: ps.indexOf(a.p), given: a.given, tries: a.tries, score: a.score, ok: a.ok, hints: a.hints, solution: a.solution })) });
  };

  const phaseRef = useRef(phase); phaseRef.current = phase;
  const finish = () => {
    if (phaseRef.current !== "run") return;
    phaseRef.current = "done";
    const done = answersRef.current;
    if (saving && !isRedo.current) clearRun(id);
    // Ended with fewer than half the problems answered: kept, but labelled partial and
    // left out of skill levels (it says little about the skill).
    const partial = !timed && !isRedo.current && done.length < Math.ceil(problems.length / 2);
    if (done.length && !isRedo.current) {
      const kind = groups.map((g, i) => g.choices[runOpts.current[i]]).filter(Boolean).join(" · ") || undefined;
      const ok = saveResult({ suite: id, title, total: done.length, correct: Math.round(total(done) * 1e4) / 1e4, when: Date.now(), seed: runSeed.current, kind, o: groups.length ? runOpts.current.join(".") : undefined, n: timed ? undefined : problems.length, ...(partial ? { partial: true } : {}) });
      if (!ok) setSaveWarn(true);
    }
    setLearned(null);
    if (done.length && !isRedo.current && tracking) {
      // The options that practice just a skill: this run's, with the kind set to that skill's kind.
      const ki = groups.findIndex((g) => g.label === KIND_GROUP);
      const skillOpts = (label: string) => {
        const c = ki >= 0 ? groups[ki].choices.indexOf(label) : -1;
        return (c >= 0 ? runOpts.current.map((v, j) => (j === ki ? c : v)) : runOpts.current).join(".");
      };
      const outcomes: Outcome[] = done.filter((a) => a.p.ref).map((a) => {
        const label = a.p.skill ?? "", ref = a.p.ref!;
        // Right after reading the full worked solution is not evidence of the skill (P0-6):
        // it counts as a miss for levels and the review queue; the score shown is unchanged.
        return { ref, label, title: track === "test" ? title : a.p.origin?.title ?? title, o: track === "test" ? skillOpts(label) : ref.o, score: a.solution ? 0 : a.score };
      });
      const before = loadLearning(), now = Date.now();
      const res = recordRun(before, outcomes, track!, now, { levels: !partial });
      if (!saveLearning(res.store)) setSaveWarn(true);
      // Optional rewards (P8): a review streak, and milestones earned by levels going up.
      const rewards = loadRewards(), had = new Set(milestones(before.skills).filter((m) => m.earned).map((m) => m.id));
      setLearned({
        ...res,
        streak: rewards && track !== "test" ? streakInfo(res.store, now) : undefined,
        toward: res.store.skills.filter((k) => k.level === 3 && outcomes.some((o) => o.ref.t === k.t && o.label === k.label) && track !== "test").map((k) => `${k.label || k.title}: ${toMastered(k)}.`),
        earned: rewards ? milestones(res.store.skills).filter((m) => m.earned && !had.has(m.id)).map((m) => m.title) : undefined,
      });
    }
    setPhase("done");
  };
  const finishRef = useRef(finish); finishRef.current = finish;

  useEffect(() => {
    if (phase !== "run" || !timed) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= deadline) finishRef.current(); }, 250);
    return () => clearInterval(t);
  }, [phase, timed, deadline]);

  const p = problems[idx];
  // The hint ladder (P0-6): the problem's steps (or its one hint), then the full worked
  // solution as the last step. Reading the solution first means the problem won't count
  // toward the level (it does not change the score).
  const ladder = p && !timed ? [...(p.steps ?? (p.hint ? [p.hint] : [])), ...((p.steps || p.hint) ? [p.solution] : [])] : [];
  const toggleStrike = (i: number) => {
    if (feedback) return;
    setStruck((prev) => {
      const next = prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i];
      if (!prev.includes(i)) {
        if (picked === i) setPicked(null);
        setChecked((cs) => cs.filter((x) => x !== i));
      }
      return next;
    });
  };
  const selectChoice = (i: number) => {
    if (feedback || struck.includes(i)) return;
    setRetryMsg((m) => (/ first\.$/.test(m) ? "" : m));
    if (p?.answerIndices) {
      setChecked((cs) => cs.includes(i) ? cs.filter((x) => x !== i) : [...cs, i]);
    } else {
      setPicked(i);
    }
  };

  // After a miss: one more problem of the same skill, fresh numbers, next in line (P7).
  const addSimilar = async () => {
    if (!p || similarBusy) return;
    const ref = p.ref, label = p.skill ?? "";
    const def = ref ? TESTS[ref.t] : undefined, g = def?.gen ?? gen;
    let o = ref ? (ref.o ? ref.o.split(".").map(Number) : []) : runOpts.current;
    if (def && def.id === id) {
      const ki = groups.findIndex((gr) => gr.label === KIND_GROUP), c = ki >= 0 ? groups[ki].choices.indexOf(label) : -1;
      if (c >= 0) o = o.map((v, j) => (j === ki ? c : v));
    }
    setSimilarBusy(true);
    try {
      const s = newSeed(), m = 6, ps = await g(s, m, o);
      let i = ps.findIndex((q) => (q.skill ?? "") === label && q.prompt !== p.prompt);
      if (i < 0) i = ps.findIndex((q) => q.prompt !== p.prompt);
      if (i >= 0) {
        const q = { ...ps[i], skill: ps[i].skill ?? p.skill, origin: p.origin, ref: ref ? { t: ref.t, s, o: o.join("."), n: m, i } : undefined };
        const next = [...problems.slice(0, idx + 1), q, ...problems.slice(idx + 1)];
        setProblems(next);
        resetQuestion(); setIdx(idx + 1);
        setNote(`Added a similar problem — now ${next.length} problems.`);
        persist(next, idx + 1, answersRef.current);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    } catch { /* keep going without it */ }
    setSimilarBusy(false);
  };

  const advance = () => {
    resetQuestion(); setNote("");
    if (idx + 1 >= problems.length) finish(); else { setIdx(idx + 1); persist(problems, idx + 1, answersRef.current); }
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const check = () => {
    if (!p || feedback || phase !== "run") return;
    const given: Given = { input, picked, checked, fields, pairs };
    // Never a silent dead button: say what is missing.
    if (!answered(p, given)) {
      setRetryMsg(p.board ? "Pair every tile first." : p.choices ? (p.answerIndices ? "Tick at least one answer first." : "Pick an answer first.") : "Type your answer first.");
      if (!p.choices && !p.board) setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    // Input that isn't a number at all: format help, not a wrong try (P0-4).
    if (!timed) { const help = unreadable(p, given); if (help) { setRetryMsg(help); setTimeout(() => inputRef.current?.focus(), 0); return; } }
    const ok = grade(p, given);
    const tries = attempt + 1;
    // Typed answers get a second try with a nudge (never the answer) before the solution
    // is shown; right on the second try scores half (P0-7). Tests with their own retry
    // rules (the factor drill) keep them.
    const revise = !timed && !p.choices && !p.board && p.tries === undefined;
    const maxTries = p.tries ?? (revise ? 2 : 1);
    if (!ok && tries < maxTries && !timed) {
      const help = p.onWrong?.(tries);
      setAttempt(tries);
      if (help) setRetryMsg(help.hint ?? "Not quite — try again.");
      else {
        const why = diagnose(p, given), hasHint = ladder.length > 1 && hintStep < ladder.length - 1;
        if (hasHint && hintStep === 0) setHintStep(1);
        setRetryMsg(`Not quite — try once more.${why ? " " + why : ""}${hasHint ? " A hint is open below." : ""}`);
      }
      if (help?.prefill !== undefined) setInput(help.prefill);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    const sc = revise ? (ok ? (tries === 1 ? 1 : 0.5) : 0) : score(p, given, tries);
    const sawSolution = ladder.length > 0 && hintStep >= ladder.length;
    answersRef.current = [...answersRef.current, { p, given, ok: ok && sc >= 1, tries, score: sc, hints: Math.min(hintStep, Math.max(0, ladder.length - 1)), solution: sawSolution }]; setAnswers(answersRef.current);
    persist(problems, idx, answersRef.current);
    if (timed) { advance(); return; }
    setRetryMsg("");
    setFeedback({ ok: ok && sc >= 1, answer: rightAnswer(p), score: sc, given });
  };

  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => { fitImages(cardRef.current, (src, alt) => setZoom({ src, alt })); }, [idx, feedback, phase, problems]);
  useEffect(() => { if (feedback) nextRef.current?.focus({ preventScroll: true }); }, [feedback]);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoom(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (zoom) return;
    if (e.key === "Enter" && e.repeat) { e.preventDefault(); return; } // a held Enter submits once
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest(".board")) return;
    if (p?.choices && !feedback) {
      const i = e.key.toUpperCase().charCodeAt(0) - 65;
      if (e.key.length === 1 && i >= 0 && i < p.choices.length && !struck.includes(i)) {
        selectChoice(i);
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

  const practice = (sk: Skill) => {
    const o = sk.o ? sk.o.split(".").map(Number) : [];
    if (o.length === groups.length && o.every((v, i) => v >= 0 && v < groups[i].choices.length)) setOpts(o);
  };

  if (phase === "setup" || phase === "loading") return (
    <main className="wrap wrapNarrow">
      <Link href="/" className="crumb">← All tests</Link>
      <h1>{title}</h1>
      <p className="lede" style={{ marginBottom: "1.35rem" }}>
        {intro ?? "Fresh problems every time, with worked solutions and missed-problem review."}
      </p>
      {setupExtra}
      {resume && (
        <div className="resumeCard" role="status">
          <div>
            <strong>Test in progress</strong>
            <span className="muted small"> — {resume.answers.length} of {resume.refs.length} answered, {new Date(resume.when).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}.</span>
          </div>
          <div className="row">
            <button className="primary" onClick={() => resumeRun(resume)}>Resume</button>
            <button onClick={() => { clearRun(id); setResume(null); }}>Discard</button>
          </div>
        </div>
      )}
      <div className="card">
        {groups.map((g, gi) => {
          if (g.choices.length <= 1) return null;
          const useSelect = g.choices.length > 5 || g.choices.some((v) => v.length > 34);
          return (
            <div key={g.label} className="optBlock">
              <h3>{g.label}</h3>
              {useSelect ? (
                <select value={opts[gi]} onChange={(e) => setOpts(opts.map((x, j) => j === gi ? +e.target.value : x))} aria-label={g.label}>
                  {g.choices.map((v, i) => <option key={v} value={i}>{v}</option>)}
                </select>
              ) : (
                <div className="segmented" role="group" aria-label={g.label}>
                  {g.choices.map((v, i) => (
                    <button key={v} aria-pressed={opts[gi] === i} onClick={() => setOpts(opts.map((x, j) => j === gi ? i : x))}>{v}</button>
                  ))}
                </div>
              )}
              {g.notes?.[opts[gi]] && <p className="optNote">{g.notes[opts[gi]]}</p>}
            </div>
          );
        })}

        {!timed && countList.length > 1 && (
          <div className="optBlock">
            <h3>How many problems?</h3>
            <div className="segmented" role="group" aria-label="Number of problems">
              {countList.map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
            </div>
          </div>
        )}
        {timed && <p className="optNote">Timed drill: {timed} seconds. The next problem appears immediately after each answer. You can hide the timer while solving.</p>}

        <div className="row" style={{ marginTop: "1.1rem" }}>
          <button className="primary startBtn" disabled={phase === "loading" || seed === null} onClick={() => seed !== null && start(seed)}>
            {phase === "loading" ? "Loading…" : "Start test"}
          </button>
        </div>
        {err && <p role="alert" className="warn" style={{ marginTop: ".8rem" }}>{err}</p>}

        {shareable && <p className="seedLine">
          <span title={seed !== null ? `Problem set #${seed}: the same link always gives the same problems` : undefined}>Same problems for someone else?</span>
          <span className="seedActions">
            {seed !== null && <button className="link" type="button" onClick={() => copyLink(seed, opts, count)}>{copied ? "Link copied" : "Copy link"}</button>}
            <button className="link" type="button" onClick={() => setSeed(newSeed())}>New problems</button>
          </span>
        </p>}
      </div>
      {tracking && track === "test" && skills.length > 0 && (
        <div className="card skillCard">
          <h3>Your levels</h3>
          <ul className="skillList">
            {[...skills].sort((a, b) => a.label.localeCompare(b.label)).map((sk) => (
              <li key={skillKey(sk.t, sk.label)}>
                <span className={`lvl lvl${sk.level}`}>{LEVELS[sk.level]}</span>
                <span className="skillName">{sk.label || "Whole test"}{sk.level === 3 && <span className="muted small"> · {toMastered(sk)}</span>}</span>
                {groups.length > 0 && sk.label && <button type="button" className="link" onClick={() => practice(sk)}>Practice</button>}
              </li>
            ))}
          </ul>
          <p className="muted small">Levels go up with right answers and down with misses. <strong>Mastered</strong> takes 3 right answers in <Link href="/review">reviews</Link>, on at least 2 days.</p>
        </div>
      )}
    </main>
  );

  if (phase === "done") {
    const right = total(answers), missed = answers.filter((a) => !a.ok);
    const pct = answers.length ? Math.round((right / answers.length) * 100) : 0;
    const radius = 46, circ = 2 * Math.PI * radius;
    const strokeColor = pct >= 80 ? "var(--good)" : pct >= 60 ? "var(--amber)" : "var(--bad)";
    const partial = !timed && !isRedo.current && answers.length < Math.ceil(problems.length / 2);
    const headline = !answers.length ? "Session ended" : isRedo.current ? "Redo finished" : partial ? "Ended early" : pct === 100 ? "Perfect score" : pct >= 80 ? "Well done" : pct >= 60 ? "Solid progress" : "Keep practicing";
    return (
      <main className="wrap wrapNarrow">
        <Link href="/" className="crumb">← All tests</Link>
        <h1>{title}</h1>
        <div className="card" ref={cardRef}>
          <div className="resultsHero">
            <div className="scoreRing" aria-label={`Score: ${pct} percent`}>
              <svg viewBox="0 0 108 108">
                <circle className="scoreRingTrack" cx="54" cy="54" r={radius} />
                <circle className="scoreRingFill" cx="54" cy="54" r={radius} stroke={strokeColor} strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} />
              </svg>
              <div className="scoreRingText">
                <strong>{pct}%</strong>
                <span>{partial ? "Partial" : "Score"}</span>
              </div>
            </div>
            <div className="resultsMeta">
              <h2>{headline}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {fmtScore(right)} of {answers.length} correct{timed ? ` in ${timed} seconds` : ""}
                {!timed ? ` (answered ${answers.length} of ${problems.length})` : ""}.
                {partial ? " Fewer than half were answered, so this run doesn't change your levels." : ""}
                {isRedo.current ? " A redo checks you understood the solutions; it isn't saved, and missed problems still come back for review." : ""}
              </p>
              <div className="row" style={{ marginTop: ".95rem" }}>
                <button className="primary" onClick={() => start(newSeed(), runOpts.current)}>New test</button>
                {missed.length > 0 && <button onClick={() => begin(missed.map((m) => m.p), runSeed.current, true)} title="Right now, to check you understood the solutions. Review still brings them back later.">Redo {missed.length} missed now</button>}
                {shareable && <button onClick={() => start(runSeed.current, runOpts.current)}>Same test</button>}
              </div>
              <p className="muted small" style={{ margin: ".75rem 0 0" }}>
                <button className="link" onClick={() => setPhase("setup")}>Change options</button>
                {" · "}
                {shareable && <><button className="link" type="button" onClick={() => copyLink(runSeed.current, runOpts.current, problems.length)}>{copied ? "Link copied" : "Copy link"}</button>{" · "}</>}
                <Link href="/review">Review</Link>
                {" · "}
                <Link href="/progress">Progress</Link>
              </p>
            </div>
          </div>

          {answers.some((a) => a.score > 0 && a.score < 1) && (
            <p className="muted small">Partly right problems count their share{answers.some((a) => a.p.board) ? " (the fraction of pairs right)" : answers.some((a) => a.p.creditByTries) ? " (factors found yourself)" : " (right on the second try: half)"} and are listed below.</p>
          )}
          {saveWarn && <p role="alert" className="warn">Could not save this result to browser storage.</p>}
          {learned && (learned.changes.length > 0 || learned.queued > 0 || learned.retired > 0 || !!learned.streak?.days || !!learned.earned?.length || !!learned.toward?.length) && (
            <div className="learnedBox" role="status">
              {learned.changes.map((c) => (
                <p key={skillKey(c.t, c.label)}>
                  <span className={c.to > c.from ? "ok" : "bad"}>{c.to > c.from ? "↑" : "↓"}</span>{" "}
                  {c.label || c.title}: <span className={`lvl lvl${c.to}`}>{LEVELS[c.to]}</span>
                </p>
              ))}
              {learned.queued > 0 && <p className="muted small">{learned.queued === 1 ? "1 missed problem comes" : `${learned.queued} missed problems come`} back for <Link href="/review">review</Link> tomorrow, then after 3, 7, 16 and 35 days while you get it right.</p>}
              {learned.earned?.map((t) => <p key={t}><span className="badge">★ {t}</span> <Link className="small" href="/progress#milestones">Milestones</Link></p>)}
              {learned.toward?.map((t) => <p key={t} className="muted small">{t}</p>)}
              {learned.streak?.days ? <p className="muted small">Review streak: {learned.streak.days} {learned.streak.days === 1 ? "day" : "days"}{learned.streak.freezes ? " · 1 freeze saved (it covers a missed day)" : " · every 7 days in a row earns a freeze"}.</p> : null}
              {learned.retired > 0 && <p className="muted small">{learned.retired === 1 ? "1 problem" : `${learned.retired} problems`} passed every review step and left the queue.</p>}
            </div>
          )}

          {missed.length > 0 && (
            <>
              <h2>Review missed ({missed.length})</h2>
              {missed.map((m, i) => (
                <div key={i} className="missed">
                  <div className="promptSmall" data-bigfrac=""><Content p={m.p} text={m.p.prompt.trim()} /></div>
                  {m.p.image && <div className="mediaStage"><img className="qimg" src={m.p.image} alt="Picture for this question" /></div>}
                  {m.p.graph && <div className="mediaStage"><FunctionGraph spec={m.p.graph} /></div>}
                  {m.score > 0 && (
                    <p className="muted small">Score: {fmtScore(m.score)} of 1{m.p.creditByTries ? ` (${m.tries === 2 ? "1 factor" : `${m.tries - 1} factors`} given as hint)` : " (right on the second try)"}.</p>
                  )}
                  {m.p.board ? (
                    <PairBoard board={m.p.board} html={m.p.html} pairs={m.given.pairs ?? []} marks={boardMarks(m.p, m.given)} />
                  ) : (
                    <>
                      <div className="missedCompare" data-bigfrac="">
                        <span className="missedPill"><span className="bad">Yours:</span> {m.p.choices ? <Content p={m.p} text={givenAnswer(m.p, m.given)} /> : <span className="typed">{givenAnswer(m.p, m.given)}</span>}</span>
                        <span className="missedPill"><span className="ok">Correct:</span> <Content p={m.p} text={rightAnswer(m.p)} /></span>
                      </div>
                      <div className="solution"><Content p={m.p} text={m.p.solution} /></div>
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
    <main className="examShell">
      <div className="examBar">
        <div className="examBarInner">
          <div className="examBarLeft">
            <Link href="/" className="examExit" onClick={(e) => {
              if (!(answers.length || idx)) return;
              const msg = saving && !isRedo.current ? "Leave this test? Your answers are saved: open the test again to resume." : "Leave this test? Your answers so far won't be saved.";
              if (!window.confirm(msg)) e.preventDefault();
            }}>← Exit</Link>
            <span className="runTitle">{title}</span>
          </div>

          <div className="examBarCenter" aria-label={timed ? `Problem ${answers.length + 1}` : `Problem ${idx + 1} of ${problems.length}`}>
            <div className="examBarProgress" aria-hidden="true">
              <div style={{ width: `${Math.min(100, Math.max(0, pctProgress))}%` }} />
            </div>
            <span>{timed ? `#${answers.length + 1}` : `${idx + 1} / ${problems.length}`}</span>
          </div>

          <div className="examBarRight">
            <span className="scorePill">{fmtScore(right)} right</span>
            <button type="button" className="toolBtn endBtn" onClick={() => {
              const left = timed ? 0 : problems.length - answers.length;
              if (left > 0 && !window.confirm(`End the test with ${left} ${left === 1 ? "problem" : "problems"} unanswered? ${answers.length < Math.ceil(problems.length / 2) ? "With fewer than half answered it won't change your levels." : "Unanswered problems don't count."}`)) return;
              finish();
            }}>End test</button>
            {timed ? (
              <button
                type="button"
                className={`timerBtn${!hideTimer && secsLeft <= 15 ? " urgent" : ""}${hideTimer ? " isHidden" : ""}`}
                onClick={() => setHideTimer((h) => !h)}
                aria-label={hideTimer ? "Show countdown timer" : "Hide countdown timer"}
                title={hideTimer ? "Show timer" : "Hide timer"}
              >
                {hideTimer ? "Timer hidden" : `${secsLeft}s`}
              </button>
            ) : null}
            <button
              type="button"
              className="toolBtn"
              aria-label="Scratchpad"
              aria-pressed={showScratch}
              onClick={() => setShowScratch((s) => !s)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span className="toolBtnText">Scratchpad</span>
            </button>
          </div>
        </div>
      </div>

      <div className={`examWorkspace${showScratch ? " withScratch" : ""}`}>
        <div className="runnerCard" ref={cardRef}>
          {note && <p className="muted small noteLine" role="status">{note}</p>}
          {p?.origin && <p className="origin">{skillName(p.origin)}{p.fresh ? " · same kind of problem, new numbers" : ""}</p>}
          <div className="prompt" data-bigfrac="">{p && <Content p={p} text={p.prompt.trim()} />}</div>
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
              <div className="choices" data-bigfrac="" key={idx}>{/* fresh nodes per problem: no colour fade-over from the last one */}
                {p.choices.map((c, i) => {
                  const on = p.answerIndices ? checked.includes(i) : picked === i;
                  const isStruck = !feedback && struck.includes(i);
                  const mark = feedback ? (p.answerIndices ? p.answerIndices.includes(i) : p.answerIndex === i) ? " right" : on ? " wrong" : "" : "";
                  const label = String.fromCharCode(65 + i);
                  return (
                    <div key={i} className="choiceWrap">
                      <button
                        type="button"
                        disabled={!!feedback}
                        aria-pressed={on}
                        className={`choice${on ? " picked" : ""}${isStruck ? " struck" : ""}${mark}`}
                        onClick={() => selectChoice(i)}
                        onContextMenu={(e) => {
                          if (!feedback) { e.preventDefault(); toggleStrike(i); }
                        }}
                      >
                        <span className={`letter${p.answerIndices ? " box" : ""}`}>{p.answerIndices ? (on ? "✓" : "") : label}</span>
                        <span className="choiceBody"><Content p={p} text={c} /></span>
                      </button>
                      {!feedback && (
                        <button
                          type="button"
                          className="elimBtn"
                          aria-pressed={isStruck}
                          aria-label={isStruck ? `Restore choice ${label}` : `Cross out choice ${label}`}
                          title={isStruck ? `Restore ${label}` : coarse ? `Cross out ${label}` : `Cross out ${label} (or right-click the choice)`}
                          onClick={() => toggleStrike(i)}
                        >
                          {isStruck ? "↺" : "✕"}
                        </button>
                      )}
                    </div>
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
                    enterKeyHint={i < p.fields!.length - 1 ? "next" : "go"}
                    onKeyDown={(e) => {
                      // Enter moves to the next box; on the last it checks.
                      if (e.key === "Enter" && i < p.fields!.length - 1) { e.preventDefault(); (e.currentTarget.closest("form")?.querySelectorAll("input")[i + 1] as HTMLInputElement | undefined)?.focus(); }
                    }}
                    onFocus={(e) => { keyTarget.current = e.currentTarget; if (coarse) { const el = e.currentTarget; setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 350); } }}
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
                placeholder={p?.placeholder ?? (p?.check || (p?.accept && p.answer === undefined) ? "Your answer" : "Your answer")}
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode={p && numericAnswer(p) ? "decimal" : "text"}
                enterKeyHint="go"
                onFocus={(e) => { keyTarget.current = e.currentTarget; if (coarse) { const el = e.currentTarget; setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 350); } }}
              />
              {p?.unit && <span className="unit">{p.unit}</span>}
            </form>
          )}
          {p && !feedback && !p.choices && !p.board && !p.fields && echoTex(input) && (
            <p className="echo" aria-live="polite">Reads as <MathText text={`$${echoTex(input)}$`} /></p>
          )}
          {coarse && p && !feedback && !p.choices && !p.board && <SymbolBar keys={answerKeys(p, YOUNG.has(levelOf.get(p.ref?.t ?? id) ?? ""))} target={() => (keyTarget.current?.isConnected ? keyTarget.current : inputRef.current)} />}

          {retryMsg && !feedback && <p role="status" className="bad" style={{ margin: ".65rem 0" }}><MathText text={retryMsg} /></p>}
          {ladder.length > 0 && !feedback && (
            <div className="hintBox">
              {ladder.slice(0, hintStep).map((h, i) => (
                <div key={i} className={i === ladder.length - 1 ? "hintStep solutionStep" : "hintStep"}>
                  <p className="hintLabel">{i === ladder.length - 1 ? "Worked solution" : ladder.length > 2 ? `Hint ${i + 1}` : "Hint"}</p>
                  <Content p={p!} text={h} />
                </div>
              ))}
              {hintStep < ladder.length && (
                <button type="button" className="link hintBtn" onClick={() => setHintStep(hintStep + 1)}>
                  {hintStep === ladder.length - 1 ? <>Show the worked solution <span className="muted small">(then this problem won't count toward your level)</span></>
                    : hintStep === 0 ? <>Show a hint <span className="muted small">(it doesn't change your score)</span></> : "Next hint"}
                </button>
              )}
            </div>
          )}

          {feedback && (
            <div role="status" className={`feedback ${fbTone}`}>
              <p className={`feedbackBanner ${feedback.ok ? "ok" : feedback.score > 0 ? "" : "bad"}`}>
                {p.board
                  ? (feedback.ok ? "All pairs right." : `${Math.round(feedback.score * p.board.left.length)} of ${p.board.left.length} pairs right.`)
                  : (feedback.ok
                    ? "Correct."
                    : feedback.score > 0
                      ? (p.creditByTries ? `Correct with ${attempt === 1 ? "1 factor" : `${attempt} factors`} given: ${fmtScore(feedback.score)} of 1.` : "Right on the second try: half a point.")
                      : /<img|data:image|\.(gif|png|svg)/i.test(feedback.answer) || (p.choices && feedback.answer.length > 90)
                        ? <>Not quite — the right answer is marked in green.</>
                        : <>Not quite — the answer is <Content p={p} text={feedback.answer} />{/[.!?][\s$}]*(\\\))?\s*$/.test(feedback.answer.replace(/<[^>]*>/g, "")) ? "" : "."}</>)}
              </p>
              {!p.board && !repeatsAnswer(p.solution, feedback.answer) && <div className="solution"><Content p={p} text={p.solution} /></div>}
            </div>
          )}

          <div className="runnerActions">
            <div className="runnerActionsLeft">
              {!feedback ? (
                <button className="primary" onClick={check}>Check answer</button>
              ) : (
                <>
                  <button className="primary" onClick={advance} ref={nextRef}>
                    {idx + 1 >= problems.length ? "See results" : "Next problem"}
                  </button>
                  {!feedback.ok && !timed && !p.board && (
                    <button type="button" onClick={addSimilar} disabled={similarBusy}>{similarBusy ? "Loading…" : "Try a similar problem"}</button>
                  )}
                </>
              )}
            </div>
            <p className="kbdHint">
              {p?.board ? "Tab & Space to pair · " : p?.choices && !feedback ? `${p.answerIndices ? "Letters A–" : "A–"}${String.fromCharCode(64 + p.choices.length)} to choose · Right-click or ✕ to cross out · ` : ""}Enter to {feedback ? "continue" : "check"}
            </p>
          </div>
        </div>

        {showScratch && <Scratchpad resetKey={`${runSeed.current}-${idx}`} />}
      </div>
      {zoom && (
        <div className="zoomOverlay" role="dialog" aria-modal="true" aria-label="Enlarged figure" onClick={() => setZoom(null)}>
          <img src={zoom.src} alt={zoom.alt} />
          <button type="button" className="zoomClose" autoFocus onClick={() => setZoom(null)}>Close</button>
        </div>
      )}
    </main>
  );
}
