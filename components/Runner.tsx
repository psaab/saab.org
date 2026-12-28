"use client";
// One test run: setup → distraction-free focus-mode run → results → redo missed.
// Answers live in a ref as well as state so the timer callback and
// "Finish now" always see the latest values (no stale closures).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "@/components/Link";
import type { Problem } from "@/lib/problem";
import type { Sample, Samples } from "@/lib/samples";
import type { Dict } from "@/lib/i18n";
import { grade, lineNudge, score, fmtScore, boardMarks, rightAnswer, givenAnswer, answered, repeatsAnswer, type Given } from "@/lib/grade";
import { saveResult } from "@/lib/progress";
import type { OptionGroup } from "@/lib/tests/types";
import EditLink from "@/components/admin/EditLink";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";
import PairBoard, { type Pairs } from "@/components/PairBoard";
import Scratchpad from "@/components/Scratchpad";
import SymbolBar, { useCoarsePointer } from "@/components/SymbolBar";
import { answerKeys, numericAnswer } from "@/lib/keys";
import { parseAnswer } from "@/lib/rng";
import { levelOf } from "@/lib/levels";
import { decodeRun, encodeRun, RUN_KEYS } from "@/lib/sharelink";
import { choiceWhy, diagnose, echoTex, unreadable } from "@/lib/answerecho";
import { clearRun, loadRun, saveRun, type SavedRun } from "@/lib/runstate";
import { Buddy, Confetti, KidFinish, KidHero, KidTrail, kidStyle, useKid } from "@/components/kid/Kid";
import { levelOfQuest, reaction, waiting } from "@/lib/kid";
import ToyBox from "@/components/kid/Toys";
import { useT, type T } from "@/lib/lang";
import { westernDigits } from "@/lib/i18n";

// Young learners' whole-number answers need no minus or fraction keys.
const YOUNG = new Set(["grade3", "elementary"]);
const SAMPLES = 3; // sample problems on the setup screen (lib/samples.ts makes as many for the page as served)
import { KIND_GROUP } from "@/lib/suite";
import { LEVELS, MIN_TEST, loadExamDate, loadLearning, loadRewards, milestones, recordRun, rhythm, saveLearning, skillKey, streakInfo, toMastered, type Change, type Outcome, type RunKind, type Skill } from "@/lib/learning";
import { TESTS } from "@/lib/registry";
import { loadResults } from "@/lib/progress";
import { freshMissed } from "@/lib/retry";
import type { TestDef } from "@/lib/tests/types";
import PrintView from "@/components/PrintView";
import WorkedExample from "@/components/WorkedExample";
import DictLookup from "@/components/DictLookup";
import { wordParts } from "@/lib/wordparts";
import PlotInput from "@/components/PlotInput";
import AnswerPicture from "@/components/AnswerPicture";
import LineInput, { type TwoPoints } from "@/components/LineInput";
import FunctionCompare from "@/components/FunctionCompare";
import ThemeToggle from "@/components/ThemeToggle";
import { appendLog } from "@/lib/problemlog";
import { addConf, confRecord, loadConfidenceOn, WHY_LABEL, type Why } from "@/lib/confidence";

export type Gen = (seed: number, count: number, opts: number[]) => Problem[] | Promise<Problem[]>;
// hints: hint steps opened; solution: the full worked solution was opened before answering.
interface Answer { p: Problem; given: Given; ok: boolean; tries: number; score: number; hints?: number; solution?: boolean; sure?: boolean; why?: Why }
// Exam mode keeps each problem's unchecked answer until the whole test is submitted.
interface Draft { input: string; picked: number | null; checked: number[]; fields: string[]; pairs: Pairs; struck: number[]; point: [number, number] | null; line: TwoPoints | null }
const ENDLESS = 200; // "Just practice": problems generated up front; the learner stops whenever
const LEVEL_GROUP = /^(level|degree)$/i;
const total = (as: Answer[]) => as.reduce((s, a) => s + a.score, 0);
const newSeed = () => Math.floor(Math.random() * 1e9);
// The original site's figures are small GIFs (graphs 165×120, number lines
// 576×58 with tiny printed labels). Small figures are shown larger; wide
// strips keep their natural size and scroll sideways on a narrow screen
// rather than shrinking until their labels can't be read.
function fitImages(root: HTMLElement | null, t: T["t"], zoom?: (src: string, alt: string) => void) {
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
        if ((/^(figure|picture for this question)?$/i.test(img.alt.trim()) || img.alt.trim() === t("Picture for this question")) && q) img.alt = t("Figure for: {q}", { q });
        if (zoom) {
          img.tabIndex = 0; img.setAttribute("role", "button"); img.title = t("Enlarge");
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
const TIMED_BATCH = 300;
/** What moves a skill to its next level, in words (the rules in lib/learning.ts). */
function toNext(k: Skill): string {
  if (k.level >= 4) return "Mastered. Mixed reviews keep it there.";
  if (k.level === 3) return `Proficient. ${toMastered(k)}.`;
  if (k.level === 2) return `Familiar. All right in a run of ${MIN_TEST} or more for Proficient.`;
  return `${LEVELS[k.level]}. 70% or more in a run of ${MIN_TEST} or more for Familiar; all right for Proficient.`;
}
const MIN_ENDLESS = 4;
/** How an unscored estimate compares with the answer (said after checking, never before). */
function estimateNote(est: string, answer: number, t: T["t"]): string {
  const v = parseAnswer(est);
  if (v === null || !Number.isFinite(answer)) return "";
  const off = answer === 0 ? Math.abs(v) : Math.abs(v - answer) / Math.abs(answer);
  const e = est.trim();
  return off <= 0.1 ? t("Your estimate was {e}: a good estimate.", { e }) : off <= 0.5 ? t("Your estimate was {e}: in the right range.", { e })
    : t("Your estimate was {e}: far off — think about how big the numbers are before working it out.", { e });
} // an endless run with fewer answers is labelled partial

export function Content({ p, text, book }: { p: Pick<Problem, "html" | "gloss">; text: string; book?: Dict | null }) {
  return <MathText text={text} html={p.html} gloss={p.gloss} book={book} />;
}

/** track: record results in the learning store (review queue, skill levels) as this kind of run.
 *  shareable: offer the quiz number and links (not for review sessions, whose problems are personal). */
function Credit({ c }: { c: NonNullable<TestDef["credit"]> }) {
  const { tx } = useT();
  // One sentence with the link inside it: "From {link} by …".
  const line = c.before + "{link}" + (c.after ?? "");
  return <>{tx(line, { link: <a href={c.href} rel="noopener">{c.link}</a> })}</>;
}

// Does the answer text already end a sentence ("…5.", "$x = 2.$", "\\(3.\\)")? Trailing spaces, $ and }
// are trimmed first, so no regex runs over a long tail (custom sets come from anyone).
function endsSentence(answer: string): boolean {
  let t = answer.replace(/<[^>]*>/g, "").trimEnd();
  if (t.endsWith("\\)")) t = t.slice(0, -2);
  let i = t.length;
  while (i > 0 && /[\s$}]/.test(t[i - 1])) i--;
  return /[.!?]/.test(t[i - 1] ?? "");
}

export default function Runner({ id, title, gen, timed: timedProp, options, counts, intro, track, shareable = true, setupExtra, samples, passMark, scoreNote, presets, orderChoice, credit }: {
  id: string; title: string; gen: Gen; timed?: number; options?: OptionGroup[]; counts?: number[]; intro?: ReactNode; // (a string is looked up in the page's language; an element is shown as it is)
  track?: RunKind; shareable?: boolean; setupExtra?: ReactNode;
  samples?: Samples; // problems made when the site was built, shown on the setup screen (lib/samples.ts)
  passMark?: TestDef["passMark"]; scoreNote?: string; credit?: TestDef["credit"]; presets?: TestDef["presets"]; orderChoice?: boolean;
}) {
  // A timed drill can be taken with the timer off: the same problems, no clock (P1-10).
  const [timerOff, setTimerOff] = useState(false);
  const { t, tx, lang, dict } = useT();
  // A learning-record line "Prime Numbers: Familiar. All right in a run of 4 or more for Proficient."
  // in the page's language: the name, then each sentence.
  const tl = (line: string) => {
    if (lang === "en") return line;
    const m = /^(.+): (.+)$/.exec(line); // (the last colon: a name may have one, "Real-World Problems: Money")
    const body = (m ? m[2] : line).split(/(?<=[.!?]) /).map((x) => t(x)).join(" ");
    return m ? `${t(m[1])}: ${body}` : body;
  };
  const timed = timedProp && !timerOff ? timedProp : undefined;
  const groups = options ?? [];
  const baseCounts = counts ?? [5, 10, 15, 20, 30];
  const countList = [...new Set([...baseCounts, ...(presets ?? []).map((q) => q.n)])].sort((a, b) => a - b);
  const [count, setCount] = useState(baseCounts[1] ?? baseCounts[0]);
  const [opts, setOpts] = useState<number[]>(() => groups.map((g) => g.default ?? 0));
  const [seed, setSeed] = useState<number | null>(null);
  const [phase, setPhase] = useState<"setup" | "loading" | "example" | "run" | "done" | "print" | "present">("setup");
  const [problems, setProblems] = useState<Problem[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [fields, setFields] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [struck, setStruck] = useState<number[]>([]);
  const [pairs, setPairs] = useState<Pairs>([]);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [line, setLine] = useState<TwoPoints | null>(null);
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
  const [learned, setLearned] = useState<null | { changes: Change[]; queued: number; retired: number; streak?: { days: number; freezes: number }; week?: number; earned?: string[]; toward?: string[]; ahead?: string[] }>(null);
  const [similarBusy, setSimilarBusy] = useState(false);
  const [hintStep, setHintStep] = useState(0);          // hint ladder steps shown for this problem
  const [note, setNote] = useState("");                 // a one-line notice ("Added — now 6 problems")
  const [zoom, setZoom] = useState<null | { src: string; alt: string }>(null);
  const [resume, setResume] = useState<SavedRun | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Exam mode (P1-2): no feedback until the end, skip / flag / jump between problems.
  const [examPick, setExamPick] = useState(false);
  const [grouped, setGrouped] = useState(false);
  const examRun = useRef(false);
  const examEnd = useRef(0); // an exam time limit (ms timestamp), 0 = none
  const examMins = useRef(0);
  const exam = phase === "run" && examRun.current;
  const drafts = useRef<Record<number, Draft>>({});
  const [flags, setFlags] = useState<number[]>([]);
  const [showNav, setShowNav] = useState(false);
  const [submitView, setSubmitView] = useState(false);
  const endlessRun = useRef(false);
  const [customise, setCustomise] = useState(false);
  // The sample problems on the setup screen: the ones the page was served with, in the language
  // it was served in, until others are asked for. (Served in another language they come with the
  // phrase-book lines they need, since the test's own book is not loaded yet; a page reached
  // from another one in the browser has none, and offers the button instead.)
  const served = samples && (samples.lang ?? "en") === lang ? samples : null;
  const [sample, setSample] = useState<Sample[] | null | "loading">(() => served && !timedProp ? served.problems : null);
  const sampleBook = useMemo(() => (served?.lines && dict && sample === served.problems ? Object.assign(Object.create(dict) as Dict, served.lines) : null), [served, dict, sample]);
  const [withExample, setWithExample] = useState<boolean | null>(null);
  const [example, setExample] = useState<Problem[] | null>(null);
  const [printPs, setPrintPs] = useState<Problem[]>([]);
  const [retryBusy, setRetryBusy] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  // The confidence experiment (lib/confidence.ts): review sessions only, when turned on.
  const [confOn, setConfOn] = useState(false);
  useEffect(() => { setConfOn((track === "review" || track === "mixed") && loadConfidenceOn()); }, [track]);
  const [sure, setSure] = useState<boolean | undefined>(undefined);
  const [why, setWhy] = useState<Why | undefined>(undefined);
  // Estimate first (P2-1): an unscored "about how big?" before a number answer.
  const [estimateOn, setEstimateOn] = useState(false);
  const [estimate, setEstimate] = useState("");
  const runN = useRef(0);
  const young = YOUNG.has(levelOf.get(id) ?? "");
  // The playful look of the Elementary tests (docs/KID.md): presentation only.
  const { quest, setOff: setKidOff, available: kidAvailable } = useKid(id, track === "test");
  const examOK = !timed && track === "test" && !young; // never a Grade 3 / elementary default, nor offered there
  const saving = track === "test" && !timed; // runs that can be resumed
  const tracking = !!track && !timed;
  useEffect(() => { if (tracking) setSkills(loadLearning().skills.filter((s) => s.t === id)); }, [tracking, id, phase]);
  useEffect(() => { if (saving && phase === "setup") setResume(loadRun(id)); }, [saving, id, phase]);

  // Enter distraction-free focus mode while actively taking a test.
  useEffect(() => {
    if (phase === "run" || phase === "present") {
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
    // ?topic=<kind name> opens the test with that kind chosen (links from elsewhere on the site).
    const topic = url.searchParams.get("topic")?.toLowerCase();
    const ki = groups.findIndex((g) => g.label === KIND_GROUP);
    if (topic && ki >= 0) {
      const c = groups[ki].choices.findIndex((v) => v.toLowerCase() === topic || v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === topic);
      if (c >= 0) setOpts((cur) => cur.map((v, j) => (j === ki ? c : v)));
      url.searchParams.delete("topic");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    if (RUN_KEYS.some((k) => url.searchParams.has(k))) {
      RUN_KEYS.forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetQuestion = () => {
    setFeedback(null); setInput(""); setFields([]); setPicked(null);
    setChecked([]); setStruck([]); setPairs([]); setPoint(null); setLine(null); setEstimate(""); setAttempt(0); setRetryMsg(""); setHintStep(0); setSure(undefined); setWhy(undefined);
  };

  const begin = (ps: Problem[], s: number, redo: boolean, mode: { exam?: boolean; endless?: boolean } = {}) => {
    if (!ps.length) { setErr(t("No problems were generated.")); setPhase("setup"); return; }
    runSeed.current = s; isRedo.current = redo;
    examRun.current = !!mode.exam; endlessRun.current = !!mode.endless;
    drafts.current = {}; setFlags([]); setShowNav(false); setSubmitView(false); setRetryNote("");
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
    catch { window.prompt(t("Copy this link:"), link); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const start = async (s: number, o = opts, how: { n?: number; exam?: boolean; endless?: boolean; example?: boolean; minutes?: number } = {}) => {
    examEnd.current = how.exam && how.minutes ? Date.now() + how.minutes * 60_000 : 0;
    examMins.current = how.exam ? how.minutes ?? 0 : 0; setNow(Date.now());
    setErr(""); setPhase("loading"); setSeed(s); runOpts.current = o;
    const isExam = !!how.exam && examOK, isEndless = !!how.endless && !timed;
    try {
      const n = timed ? TIMED_BATCH : isEndless ? ENDLESS : how.n ?? count, ps = await gen(s, n, o);
      runN.current = n;
      if (saving) clearRun(id);
      // Where each problem came from, so a missed one can be brought back for review.
      let run = ps.map((p, i) => (p.ref ? p : { ...p, ref: { t: id, s, o: o.join("."), n, i, ...(p.cid ? { cid: p.cid } : {}) } }));
      // Grouped order (exam simulations): the bank's order, so related templates come together.
      if (isExam && orderChoice && grouped) run = run.map((p, i) => ({ p, i })).sort((a, b) => ((a.p.slot?.src ?? 0) - (b.p.slot?.src ?? 0)) || ((a.p.slot?.k ?? 0) - (b.p.slot?.k ?? 0)) || a.i - b.i).map(({ p }) => p);
      // A worked example first (P1-1): two unscored problems from another seed, not part of the run.
      if (how.example && !timed && !isExam) {
        const ex = await Promise.resolve(gen((s * 7 + 104_729) % 2_147_483_647 || 1, 2, o)).catch(() => [] as Problem[]);
        if (ex.length) { pendingRun.current = { ps: run, s, mode: { endless: isEndless } }; setExample(ex); setPhase("example"); return; }
      }
      begin(run, s, false, { exam: isExam, endless: isEndless });
    }
    catch (e) { setErr(t("Could not load this test: {msg}", { msg: (e as Error).message })); setPhase("setup"); }
  };
  const pendingRun = useRef<{ ps: Problem[]; s: number; mode: { endless?: boolean } } | null>(null);
  // Print or present this problem set (P1-5): the same problems the link gives.
  const openSheet = async (mode: "print" | "present", s: number, o = opts, n = count) => {
    setErr(""); setPhase("loading"); setSeed(s); runOpts.current = o; runSeed.current = s;
    try { setPrintPs(await gen(s, n, o)); setPhase(mode); }
    catch (e) { setErr(t("Could not load this test: {msg}", { msg: (e as Error).message })); setPhase("setup"); }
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
        if (!p0) throw new Error(t("the saved problems no longer exist"));
        ps.push({ ...p0, ref });
      }
      runSeed.current = r.seed; runOpts.current = r.o; runN.current = r.n; isRedo.current = false;
      setSeed(r.seed); setOpts(r.o);
      const as: Answer[] = r.answers.map((a) => ({ p: ps[a.i], given: a.given, ok: a.ok, tries: a.tries, score: a.score, hints: a.hints, solution: a.solution }));
      answersRef.current = as; setAnswers(as); setProblems(ps); resetQuestion(); setSaveWarn(false);
      setIdx(r.idx); setPhase("run");
    } catch (e) { clearRun(id); setResume(null); setErr(t("Could not resume: {msg}. Start a new test.", { msg: (e as Error).message })); setPhase("setup"); }
  };
  // Save the run after every answer (and when a problem is added), so it can be resumed.
  const persist = (ps: Problem[], at: number, as: Answer[]) => {
    if (!saving || isRedo.current || examRun.current || endlessRun.current || !ps.every((q) => q.ref)) return;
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
    const partial = !timed && !isRedo.current && (endlessRun.current ? done.length < MIN_ENDLESS : done.length < Math.ceil(problems.length / 2));
    if (done.length && !isRedo.current) {
      const kind = groups.map((g, i) => g.choices[runOpts.current[i]]).filter(Boolean).join(" · ") || undefined;
      const ok = saveResult({ suite: id, title, total: done.length, correct: Math.round(total(done) * 1e4) / 1e4, when: Date.now(), seed: runSeed.current, kind, o: groups.length ? runOpts.current.join(".") : undefined, n: timed || endlessRun.current ? undefined : problems.length, ...(partial ? { partial: true } : {}), ...(timed ? { timed: true } : {}) });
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
        return { ref, label, title: track === "test" ? title : a.p.origin?.title ?? title, o: track === "test" ? skillOpts(label) : ref.o, score: a.solution ? 0 : a.score, ...(a.why === "slip" ? { slip: true } : {}) };
      });
      const before = loadLearning(), now = Date.now();
      if (confOn) addConf(done.filter((a) => a.p.ref && (a.sure !== undefined || a.why || !a.ok)).map((a) => confRecord(a.p.ref!, a.ok, now, a.sure, a.why)));
      const res = recordRun(before, outcomes, track!, now, { levels: !partial, deadline: loadExamDate(now) });
      // The problem log (Progress → Problem log): every problem of a recorded run.
      appendLog(done.filter((a) => a.p.ref).map((a) => ({ ref: a.p.ref!, ok: a.ok, score: a.score, when: now, title: a.p.origin?.title ?? title, label: a.p.skill ?? a.p.origin?.label ?? "", ...(a.p.fresh ? { fresh: true } : {}) })));
      if (!saveLearning(res.store)) setSaveWarn(true);
      // Optional rewards (P8): a review streak, and milestones earned by levels going up.
      const rewards = loadRewards(), had = new Set(milestones(before.skills).filter((m) => m.earned).map((m) => m.id));
      setLearned({
        ...res,
        streak: rewards && track !== "test" ? streakInfo(res.store, now) : undefined,
        week: rewards && track !== "test" ? rhythm(res.store, now).days : undefined,
        toward: res.store.skills.filter((k) => k.level === 3 && outcomes.some((o) => o.ref.t === k.t && o.label === k.label) && track !== "test").map((k) => `${k.label || k.title}: ${toMastered(k)}.`),
        earned: rewards ? milestones(res.store.skills).filter((m) => m.earned && !had.has(m.id)).map((m) => m.title) : undefined,
        // What the next level takes, for each skill this test practiced (P1-4): earned, never lost mid-run.
        ahead: track === "test" && !partial ? res.store.skills.filter((k) => outcomes.some((o) => o.ref.t === k.t && o.label === k.label)).slice(0, 6).map((k) => `${k.label || k.title}: ${toNext(k)}`) : undefined,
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

  // An exam time limit: submit what is there when it runs out.
  const submitRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (phase !== "run" || !examRun.current || !examEnd.current) return;
    const t = setInterval(() => { const n = Date.now(); setNow(n); if (n >= examEnd.current) submitRef.current(); }, 500);
    return () => clearInterval(t);
  }, [phase]);

  const p = problems[idx];
  // The hint ladder (P0-6): the problem's steps (or its one hint), then the full worked
  // solution as the last step. Reading the solution first means the problem won't count
  // toward the level (it does not change the score).
  const ladder = p && !timed && !examRun.current ? [...(p.steps ?? (p.hint ? [p.hint] : [])), ...((p.steps || p.hint) ? [p.solution] : [])] : [];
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
  // ---- Exam mode: move between problems keeping unchecked answers; grade all at submit.
  const stash = () => { drafts.current[idx] = { input, picked, checked, fields, pairs, struck, point, line }; };
  const go = (j: number) => {
    if (j < 0 || j >= problems.length) return;
    stash();
    const d = drafts.current[j];
    resetQuestion();
    if (d) { setInput(d.input); setPicked(d.picked); setChecked(d.checked); setFields(d.fields); setPairs(d.pairs); setStruck(d.struck); setPoint(d.point); setLine(d.line); }
    setIdx(j); setSubmitView(false); setShowNav(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  };
  const isAnswered = (i: number) => { const d = i === idx ? { input, picked, checked, fields, pairs, point: point ?? undefined, line } : drafts.current[i] && { ...drafts.current[i], point: drafts.current[i].point ?? undefined }; return !!d && answered(problems[i], d); };
  const submitExam = () => {
    stash();
    answersRef.current = problems.map((q, i) => {
      const d = drafts.current[i];
      const g: Given = d ? { ...d, point: d.point ?? undefined } : { input: "", picked: null, checked: [], fields: [], pairs: [] };
      const has = answered(q, g), ok = has && grade(q, g), sc = has ? score(q, g, 1) : 0;
      return { p: q, given: g, ok: ok && sc >= 1, tries: 1, score: sc };
    });
    setAnswers(answersRef.current);
    finish();
  };
  submitRef.current = submitExam;

  const check = () => {
    if (!p || feedback || phase !== "run") return;
    if (examRun.current) { if (idx + 1 < problems.length) go(idx + 1); else { stash(); setSubmitView(true); } return; }
    const given: Given = { input, picked, checked, fields, pairs, point: point ?? undefined, line };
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
        const why = diagnose(p, given) || lineNudge(p, given), hasHint = ladder.length > 1 && hintStep < ladder.length - 1;
        if (hasHint && hintStep === 0) setHintStep(1);
        setRetryMsg(`Not quite — try once more.${why ? " " + why : ""}${hasHint ? " A hint is open below." : ""}`);
      }
      if (help?.prefill !== undefined) setInput(help.prefill);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    const sc = revise ? (ok ? (tries === 1 ? 1 : 0.5) : 0) : score(p, given, tries);
    const sawSolution = ladder.length > 0 && hintStep >= ladder.length;
    answersRef.current = [...answersRef.current, { p, given, ok: ok && sc >= 1, tries, score: sc, hints: Math.min(hintStep, Math.max(0, ladder.length - 1)), solution: sawSolution, ...(confOn && sure !== undefined ? { sure } : {}),
      // The chosen distractor already says it was a slip (a sign, a power of ten): tag it so; the learner can change it.
      ...(confOn && !ok && choiceWhy(p, picked)?.slip ? { why: "slip" as Why } : {}) }]; setAnswers(answersRef.current);
    if (confOn && !ok && choiceWhy(p, picked)?.slip) setWhy("slip");
    persist(problems, idx, answersRef.current);
    if (timed) { advance(); return; }
    setRetryMsg("");
    setFeedback({ ok: ok && sc >= 1, answer: rightAnswer(p), score: sc, given });
  };

  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => { fitImages(cardRef.current, t, (src, alt) => setZoom({ src, alt })); }, [idx, feedback, phase, problems, t]);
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

  // Setup: options collapse behind "Customise" when there are several to read (P1-6).
  const shown = groups.map((g, gi) => ({ g, gi })).filter(({ g }) => g.choices.length > 1);
  const collapsible = shown.length >= 2 || shown.some(({ g }) => g.choices.length > 5);
  const summary = shown.map(({ g, gi }) => g.choices[opts[gi]]).join(" · ");
  const kIdx = groups.findIndex((g) => g.label === KIND_GROUP);
  const kindSkill = skills.find((sk) => sk.label === (kIdx >= 0 ? groups[kIdx].choices[opts[kIdx]] : sk.label));
  const exampleOK = track === "test" && !timed && !examPick && !TESTS[id]?.recall;
  // On by default while the skill is new (Not started / Attempted); Familiar and up skip it.
  // Default on for the young learners' generated problems; elsewhere offered, off (imported
  // banks' prose solutions aren't written as steps).
  const exampleOn = exampleOK && (withExample ?? (young && (kindSkill?.level ?? 0) < 2));

  if (phase === "example" && example) return (
    <WorkedExample title={title} problems={example} quest={quest} onDone={() => {
      const r = pendingRun.current; setExample(null);
      if (r) begin(r.ps, r.s, false, r.mode); else setPhase("setup");
    }} />
  );
  if ((phase === "print" || phase === "present") && printPs.length) return (
    <PrintView mode={phase} title={title} problems={printPs} code={`${runSeed.current.toString(36)}`} link={shareable ? shareUrl(runSeed.current, runOpts.current, printPs.length) : undefined}
      onMode={(m) => setPhase(m)} onBack={() => setPhase("setup")}
      onVersionB={() => openSheet(phase, newSeed(), runOpts.current, printPs.length)} />
  );

  const advanced = (<>
        {examOK && (
          <div className="optBlock">
            <h3>{t("Show answers")}</h3>
            <div className="segmented" role="group" aria-label={t("Show answers")}>
              <button aria-pressed={!examPick} onClick={() => setExamPick(false)}>{t("After each problem")}</button>
              <button aria-pressed={examPick} onClick={() => setExamPick(true)}>{t("At the end (exam)")}</button>
            </div>
            {orderChoice && (
              <div className="segmented" role="group" aria-label={t("Order in exams and simulations")} style={{ marginTop: ".5rem" }}>
                <button aria-pressed={!grouped} onClick={() => setGrouped(false)}>{t("Exam order: shuffled")}</button>
                <button aria-pressed={grouped} onClick={() => setGrouped(true)}>{t("Grouped (related problems together)")}</button>
              </div>
            )}
            {examPick && <p className="optNote">{t("Exam: no feedback until you submit. Skip, flag problems to come back to, and jump between them; the results then go through every problem.")}</p>}
          </div>
        )}
        {exampleOK && (
          <label className="toggleRow">
            <input type="checkbox" checked={exampleOn} onChange={(e) => setWithExample(e.target.checked)} />
            {t("Start with a worked example")} <span className="muted small">{t("(not scored)")}</span>
          </label>
        )}
        {track === "test" && !timed && !examPick && !TESTS[id]?.recall && (
          <label className="toggleRow">
            <input type="checkbox" checked={estimateOn} onChange={(e) => setEstimateOn(e.target.checked)} />
            {t("Estimate first")} <span className="muted small">{t("(for number answers: “about how big?”, not scored)")}</span>
          </label>
        )}
  </>);
  const justPractice = !timed && track === "test" && !examPick ? (
            <button type="button" disabled={phase === "loading" || seed === null} onClick={() => seed !== null && start(seed, opts, { endless: true, example: exampleOn })}
              title={t("No set length: stop whenever you like")}>{t("Just practice (no end)")}</button>
          ) : null;
  const shareLine = (<>
        {shareable && <p className="seedLine">
          <span title={seed !== null ? t("Problem set #{seed}: the same link always gives the same problems", { seed }) : undefined}>{t("Same problems for someone else?")}</span>
          <span className="seedActions">
            {seed !== null && <button className="link" type="button" onClick={() => copyLink(seed, opts, count)}>{copied ? t("Link copied") : t("Copy link")}</button>}
            {seed !== null && !timed && <button className="link" type="button" onClick={() => openSheet("print", seed)}>{t("Print")}</button>}
            {seed !== null && !timed && <button className="link" type="button" onClick={() => openSheet("present", seed)}>{t("Present")}</button>}
            <button className="link" type="button" onClick={() => { setSeed(newSeed()); setSample(null); }}>{t("New problems")}</button>
          </span>
        </p>}
  </>);
  if (phase === "setup" || phase === "loading") return (
    <main className={`wrap wrapNarrow${quest ? " kd" : ""}`} style={quest ? kidStyle(quest) : undefined}>
      <Link href={quest ? "/?level=elementary" : "/"} className="crumb">{t("← All tests")}</Link>
      <h1 className={quest ? "kdTitle" : undefined}>{t(title)}</h1>
      {quest ? (
        <KidHero quest={quest} goal={timed ? t(`Collect as many ${quest.many} as you can in ${timed} seconds!`) : t(`Collect ${count} ${quest.many}: one for every right answer.`)} />
      ) : (
        <p className="lede" style={{ marginBottom: "1.35rem" }}>
          {intro != null ? (typeof intro === "string" ? t(intro) : intro) : t("Fresh problems every time, with worked solutions and missed-problem review.")}
        </p>
      )}
      {credit && <p className="muted small credit" style={{ marginTop: "-.9rem" }}><Credit c={credit} /></p>}
      {setupExtra}
      {resume && (
        <div className="resumeCard" role="status">
          <div>
            <strong>{t("Test in progress")}</strong>
            <span className="muted small"> — {t("{a} of {n} answered", { a: resume.answers.length, n: resume.refs.length })}, {new Date(resume.when).toLocaleString(lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang, { weekday: "short", hour: "numeric", minute: "2-digit" })}.</span>
          </div>
          <div className="row">
            <button className="primary" onClick={() => resumeRun(resume)}>{t("Resume")}</button>
            <button onClick={() => { clearRun(id); setResume(null); }}>{t("Discard")}</button>
          </div>
        </div>
      )}
      {presets && presets.length > 0 && !timed && (
        <div className="presetRow">
          {presets.map((q) => (
            <button key={q.label} type="button" className="presetCard" disabled={phase === "loading" || seed === null}
              onClick={() => {
                if (seed === null) return;
                const c = q.kind && kIdx >= 0 ? groups[kIdx].choices.indexOf(q.kind) : -1;
                const o = c >= 0 ? opts.map((v, j) => (j === kIdx ? c : v)) : opts;
                setOpts(o); setCount(q.n); setExamPick(!!q.exam); start(seed, o, { n: q.n, exam: q.exam, minutes: q.minutes });
              }}>
              <strong>{t(q.label)}</strong>
              <span>{t(q.desc)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="card">
        {collapsible && !customise ? (
          <div className="setupSummary">
            <span><span className="muted small">{t("Set to")} </span>{shown.map(({ g, gi }) => t(g.choices[opts[gi]])).join(" · ")}</span>
            <button type="button" className="link" aria-expanded={false} onClick={() => setCustomise(true)}>{t("Customise")}</button>
          </div>
        ) : groups.map((g, gi) => {
          if (g.choices.length <= 1) return null;
          const useSelect = g.choices.length > 5 || g.choices.some((v) => v.length > 34);
          return (
            <div key={g.label} className="optBlock">
              <h3>{t(g.label)}</h3>
              {useSelect ? (
                <select value={opts[gi]} onChange={(e) => setOpts(opts.map((x, j) => j === gi ? +e.target.value : x))} aria-label={t(g.label)}>
                  {g.choices.map((v, i) => <option key={v} value={i}>{t(v)}</option>)}
                </select>
              ) : (
                <div className="segmented" role="group" aria-label={t(g.label)}>
                  {g.choices.map((v, i) => (
                    <button key={v} aria-pressed={opts[gi] === i} onClick={() => setOpts(opts.map((x, j) => j === gi ? i : x))}>{t(v)}</button>
                  ))}
                </div>
              )}
              {g.notes?.[opts[gi]] && <p className="optNote">{t(g.notes[opts[gi]]!)}</p>}
            </div>
          );
        })}

        {timedProp && (
          <div className="optBlock">
            <h3>{t("Timer")}</h3>
            <div className="segmented" role="group" aria-label={t("Timer")}>
              <button aria-pressed={!timerOff} onClick={() => setTimerOff(false)}>{t("{n} seconds", { n: timedProp })}</button>
              <button aria-pressed={timerOff} onClick={() => setTimerOff(true)}>{t("No timer")}</button>
            </div>
            <p className="optNote">{timerOff ? t("The same problems, at your own pace. Untimed runs count toward your levels.") : t("Go as far as you can. Your result is compared only with your own earlier runs.")}</p>
          </div>
        )}
        {!timed && countList.length > 1 && (
          <div className="optBlock">
            <h3>{quest ? t(`How many ${quest.many}?`) : t("How many problems?")}</h3>
            <div className="segmented" role="group" aria-label={t("Number of problems")}>
              {baseCounts.map((n) => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}</button>)}
              {!baseCounts.includes(count) && <button aria-pressed>{count}</button>}
            </div>
          </div>
        )}
        {!quest && advanced}
        {timed && <p className="optNote">{t("Timed drill: the next problem appears immediately after each answer. You can hide the timer while solving.")}</p>}
        {passMark && <p className="optNote">{t(passMark.note)}</p>}
        {scoreNote && <p className="optNote">{t(scoreNote)}</p>}

        <div className="row" style={{ marginTop: "1.1rem" }}>
          <button className="primary startBtn" disabled={phase === "loading" || seed === null} onClick={() => seed !== null && start(seed, opts, { exam: examPick, example: exampleOn })}>
            {phase === "loading" ? t("Loading…") : quest ? t("Let’s go!") : examPick && examOK ? t("Start exam") : t("Start test")}
          </button>
          {!quest && justPractice}
        </div>
        <p className="muted small setupMeta">
          {timed ? t("{n} seconds", { n: timed }) : t("{n} problems · about {m} minutes", { n: count, m: Math.max(1, Math.round(count * (young ? 0.5 : 1))) })}
          {track === "test" && !quest ? ` · ${t("No account: progress stays in this browser.")}` : ""}
          {" "}{!timed && <button type="button" className="link" onClick={async () => {
            if (sample && sample !== "loading") { setSample(null); return; }
            setSample("loading");
            try { const ps = await gen(((seed ?? 1) * 13 + 7) % 2_147_483_647 || 1, SAMPLES, opts); setSample(ps.length ? ps.slice(0, SAMPLES) : null); } catch { setSample(null); }
          }}>{sample && sample !== "loading" ? t("Hide the samples") : t("See sample problems")}</button>}
        </p>
        {sample && sample !== "loading" && (
          <div className="samplePreview" data-bigfrac="">
            {sample.map((p, k) => (
              <div key={k} className="sampleOne">
                <div className="promptSmall"><Content p={p} text={p.prompt.trim()} book={sampleBook} /></div>
                {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt={t("Picture for this question")} /></div>}
                {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
                {p.choices && <ol className="sampleChoices">{p.choices.map((c, i) => <li key={i}><Content p={p} text={c} book={sampleBook} /></li>)}</ol>}
              </div>
            ))}
          </div>
        )}
        {err && <p role="alert" className="warn" style={{ marginTop: ".8rem" }}>{err}</p>}

        {!quest && shareLine}
        {!quest && kidAvailable && <p className="muted small" style={{ marginBottom: 0 }}><button type="button" className="link" onClick={() => setKidOff(false)}>{t("Switch to the playful look")}</button></p>}
        {quest && (
          <details className="kdGrown">
            <summary>{t("More settings (for grown-ups)")}</summary>
            {advanced}
            {justPractice && <div className="row" style={{ marginTop: ".8rem" }}>{justPractice}</div>}
            {shareLine}
            <p className="muted small" style={{ marginBottom: 0 }}>{t("The playful look changes only how this page looks: the problems and the levels are the same.")} <button type="button" className="link" onClick={() => setKidOff(true)}>{t("Use the plain look on this device")}</button></p>
          </details>
        )}
      </div>
      {quest && <div className="card kdToyCard"><ToyBox toy={quest.toy} /></div>}
      {tracking && track === "test" && skills.length > 0 && (
        <div className="card skillCard">
          <h3>{t("Your levels")}</h3>
          <ul className="skillList">
            {[...skills].sort((a, b) => a.label.localeCompare(b.label)).map((sk) => (
              <li key={skillKey(sk.t, sk.label)}>
                <span className={`lvl lvl${sk.level}`}>{t(LEVELS[sk.level])}</span>
                <span className="skillName">{sk.label ? t(sk.label) : t("All of this test")}{sk.level === 3 && <span className="muted small"> · {t(toMastered(sk))}</span>}</span>
                {groups.length > 0 && sk.label && <button type="button" className="link" onClick={() => practice(sk)}>{t("Practice")}</button>}
              </li>
            ))}
          </ul>
          <p className="muted small">{tx("Levels go up with right answers and down with misses. Mastered takes 3 right answers in {reviews}, on at least 2 days.", { reviews: <Link href="/review">{t("reviews")}</Link> })}</p>
        </div>
      )}
    </main>
  );

  if (phase === "done") {
    const right = total(answers), missed = answers.filter((a) => !a.ok);
    const pct = answers.length ? Math.round((right / answers.length) * 100) : 0;
    const radius = 46, circ = 2 * Math.PI * radius;
    const strokeColor = pct >= 80 ? "var(--good)" : pct >= 60 ? "var(--amber)" : "var(--bad)";
    const redo = isRedo.current, wasExam = examRun.current, endless = endlessRun.current;
    const partial = !timed && !redo && (endless ? answers.length < MIN_ENDLESS : answers.length < Math.ceil(problems.length / 2));
    // Pass/fail tests (P1-3): judged against the whole test's length; unanswered problems don't pass.
    const passN = passMark && !redo && !endless && !timed ? Math.ceil(passMark.pct * problems.length - 1e-9) : 0;
    const passed = passN ? right >= passN : undefined;
    const headline = !answers.length ? t("Session ended") : redo ? t("Redo finished") : partial ? t("Ended early")
      : passed !== undefined ? (passed ? t("Pass") : t("Not a pass yet"))
      : pct === 100 ? t("Perfect score") : pct >= 80 ? t("Well done") : pct >= 60 ? t("Solid progress") : t("Keep practicing");
    const recallTest = missed.length > 0 && missed.every((m) => (m.p.ref ? TESTS[m.p.ref.t]?.recall : TESTS[id]?.recall));
    // By skill (P1-4): only worth a table when the run mixed skills.
    const by = new Map<string, { n: number; r: number }>();
    for (const a of answers) { const k = a.p.skill ?? a.p.origin?.label ?? ""; const g = by.get(k) ?? { n: 0, r: 0 }; g.n++; g.r += a.score; by.set(k, g); }
    const skillRows = [...by].filter(([k]) => k).map(([k, g]) => ({ label: k, n: g.n, r: g.r, pct: Math.round((g.r / g.n) * 100) })).sort((a, b) => a.pct - b.pct || b.n - a.n);
    // One prescribed next step.
    const ki = groups.findIndex((g) => g.label === KIND_GROUP), li = groups.findIndex((g) => LEVEL_GROUP.test(g.label));
    const withOpt = (gi: number, v: number) => runOpts.current.map((x, j) => (j === gi ? v : x));
    const weakest = skillRows.length > 1 ? skillRows[0] : undefined;
    const weakKind = weakest && ki >= 0 ? groups[ki].choices.indexOf(weakest.label) : -1;
    const lv = li >= 0 ? runOpts.current[li] ?? 0 : -1;
    let next: null | { text: ReactNode; label: string; act: () => void } = null;
    if (!redo && !partial && answers.length && !timed && track === "test") {
      if (weakest && weakest.pct < 80 && weakKind >= 0)
        next = { text: <>{t("Weakest:")} <strong>{t(weakest.label)}</strong> ({weakest.pct}%).</>, label: t("Practice it ({n} problems)", { n: baseCounts[0] }), act: () => { const o = withOpt(ki, weakKind); setOpts(o); start(newSeed(), o, { n: baseCounts[0] }); } };
      else if (li >= 0 && pct >= 90 && lv + 1 < groups[li].choices.length)
        next = { text: <>{t("{r} of {n} right", { r: fmtScore(right), n: answers.length })}: {t(groups[li].choices[lv])}.</>, label: `${t("Next:")} ${t(groups[li].choices[lv + 1])}`, act: () => { const o = withOpt(li, lv + 1); setOpts(o); start(newSeed(), o); } };
      else if (li >= 0 && pct < 50 && lv > 0)
        next = { text: <>{t("That level was hard going.")}</>, label: `${t("Step back to:")} ${t(groups[li].choices[lv - 1])}`, act: () => { const o = withOpt(li, lv - 1); setOpts(o); start(newSeed(), o, { example: true }); } };
      else if (missed.length && pct < 80 && !recallTest)
        next = { text: <>{t("Practice what you missed while the solutions are fresh.")}</>, label: t("The {n} missed, new numbers", { n: missed.length }), act: () => retryMissed() };
    }
    const sameAgain = () => {
      if (!redo && track === "test" && !timed) start(runSeed.current, runOpts.current, { n: runN.current, exam: wasExam, endless, minutes: examMins.current });
      else if (!redo && timed) start(runSeed.current, runOpts.current);
      else begin(problems, runSeed.current, true);
    };
    const retryMissed = async () => {
      if (retryBusy) return;
      setRetryBusy(true);
      const { problems: ps, fresh } = await freshMissed(missed.map((m) => m.p), TESTS, newSeed());
      setRetryBusy(false);
      begin(ps, runSeed.current, true);
      if (fresh < ps.length && !recallTest) setNote(fresh ? `${ps.length - fresh} of these have no other version, so they come back as they were.` : "These problems have no other version, so they come back as they were.");
    };
    // Pace against the learner's own earlier runs (P1-10), never a norm.
    const earlier = timed ? loadResults().filter((r) => r.suite === id && r.timed).slice(1, 6).map((r) => r.total) : [];
    const copyRef = async (q: Problem, k: number) => {
      const r = q.ref, link = r && shareable ? t("{what} — problem {n}", { what: shareUrl(r.s, r.o ? r.o.split(".").map(Number) : [], r.n), n: r.i + 1 }) : t("{what} — problem {n}", { what: t(title), n: k + 1 });
      try { await navigator.clipboard.writeText(link); setNote("Problem reference copied."); } catch { window.prompt(t("Problem reference:"), link); }
    };
    const item = (m: Answer, k: number) => (
      <div key={k} className={`missed${m.ok ? " wasRight" : ""}`}>
        <p className="itemHead"><span className={m.ok ? "ok" : m.score > 0 ? "" : "bad"}>{m.ok ? "✓" : m.score > 0 ? "½" : "✗"}</span> {t("Problem {n}", { n: answers.indexOf(m) + 1 })}
          {m.p.ref && shareable && !m.p.fresh && <> · <button type="button" className="link small" onClick={() => copyRef(m.p, answers.indexOf(m))}>{t("Copy reference")}</button></>}</p>
        <div className="promptSmall" data-bigfrac=""><Content p={m.p} text={m.p.prompt.trim()} /></div>
        {m.p.image && <div className="mediaStage"><img className="qimg" src={m.p.image} alt={t("Picture for this question")} /></div>}
        {m.p.graph && <div className="mediaStage"><FunctionGraph spec={m.p.graph} /></div>}
        {m.score > 0 && m.score < 1 && (
          <p className="muted small">{m.p.creditByTries || m.p.board ? (!m.p.creditByTries ? t("Score: {s} of 1.", { s: fmtScore(m.score) }) : m.tries === 2 ? t("Score: {s} of 1 (1 factor given as hint).", { s: fmtScore(m.score) }) : t("Score: {s} of 1 ({n} factors given as hint).", { s: fmtScore(m.score), n: m.tries - 1 })) : t("Half a point: right on the second try.")}</p>
        )}
        {m.p.plot ? (
          <PlotInput spec={m.p.plot.spec} value={m.given.point} marks={{ right: m.p.plot.target, ok: m.ok }} />
        ) : m.p.line ? (
          <LineInput spec={m.p.line.spec} value={m.given.line} marks={{ m: m.p.line.m, b: m.p.line.b, ok: m.ok }} />
        ) : m.p.board ? (
          <PairBoard board={m.p.board} html={m.p.html} pairs={m.given.pairs ?? []} marks={boardMarks(m.p, m.given)} />
        ) : (
          <>
            <div className="missedCompare" data-bigfrac="">
              <span className="missedPill"><span className={m.ok ? "ok" : "bad"}>{t("Yours:")}</span> {m.p.choices ? <Content p={m.p} text={givenAnswer(m.p, m.given)} /> : <span className="typed">{givenAnswer(m.p, m.given)}</span>}</span>
              {!m.ok && <span className="missedPill"><span className="ok">{t("Correct:")}</span> <Content p={m.p} text={rightAnswer(m.p)} /></span>}
            </div>
            {!m.ok && (() => { const w = choiceWhy(m.p, m.given.picked); return w && <p className="whyWrong"><span className="muted">{t("Your pick:")}</span> <Content p={m.p} text={w.text} /></p>; })()}
            {!repeatsAnswer(m.p.solution, rightAnswer(m.p)) && <div className="solution"><Content p={m.p} text={m.p.solution} /></div>}
          </>
        )}
      </div>
    );
    return (
      <main className={`wrap wrapNarrow${quest ? " kd" : ""}`} style={quest ? kidStyle(quest) : undefined}>
        <Link href={quest ? "/?level=elementary" : "/"} className="crumb">{t("← All tests")}</Link>
        <h1 className={quest ? "kdTitle" : undefined}>{t(title)}</h1>
        <div className="card" ref={cardRef}>
          {quest && (
            <KidFinish quest={quest} right={right} answered={answers.length} counts={!redo && !partial && answers.length > 0}>
              <p className="kdScoreLine">{timed ? t("{r} of {n} right in {s} seconds", { r: fmtScore(right), n: answers.length, s: timed }) : t("{r} of {n} right", { r: fmtScore(right), n: answers.length })}{missed.length ? "" : answers.length ? t(": not one miss!") : ""}</p>
              <div className="row kdFinishActions">
                <button className="primary startBtn" onClick={() => start(newSeed(), runOpts.current, { n: runN.current, endless: endless && !redo })}>{t("Play again")}</button>
                <Link className="btn" href={`/?level=${levelOfQuest(id)}#stickers`}>{t("My sticker book")}</Link>
              </div>
            </KidFinish>
          )}
          <div className="resultsHero" hidden={!!quest}>
            <div className="scoreRing" aria-label={t("Score: {pct} percent", { pct })}>
              <svg viewBox="0 0 108 108">
                <circle className="scoreRingTrack" cx="54" cy="54" r={radius} />
                <circle className="scoreRingFill" cx="54" cy="54" r={radius} stroke={passed === false ? "var(--bad)" : strokeColor} strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} />
              </svg>
              <div className="scoreRingText">
                <strong>{pct}%</strong>
                <span>{partial ? t("Partial") : t("Score")}</span>
              </div>
            </div>
            <div className="resultsMeta">
              <h2>{headline}</h2>
              {passed !== undefined && (
                <p className={`passBanner ${passed ? "isPass" : "isFail"}`} role="status">
                  {passed ? t("PASS: {r} of {n} right; {need} needed to pass.", { r: fmtScore(right), n: problems.length, need: passN }) : t("NOT YET: {r} of {n} right; {need} needed to pass.", { r: fmtScore(right), n: problems.length, need: passN })}
                </p>
              )}
              <p className="muted" style={{ margin: 0 }}>
                {timed ? t("{r} of {n} correct in {s} seconds.", { r: fmtScore(right), n: answers.length, s: timed })
                  : !endless && !wasExam ? t("{r} of {n} correct (answered {a} of {m}).", { r: fmtScore(right), n: answers.length, a: answers.length, m: problems.length })
                    : t("{r} of {n} correct.", { r: fmtScore(right), n: answers.length })}
                {partial && answers.length ? (endless ? ` ${t("Fewer than {n} were answered, so this run doesn't change your levels.", { n: MIN_ENDLESS })}` : ` ${t("Fewer than half were answered, so this run doesn't change your levels.")}`) : ""}
                {redo ? ` ${t("A retry checks you understood the solutions; it isn't saved, and missed problems still come back for review.")}` : ""}
              </p>
              {timed && <p className="muted small" style={{ margin: ".4rem 0 0" }}>
                {t("Accuracy {pct}% · pace {n} answered.", { pct, n: answers.length })}{" "}{earlier.length ? t("Your earlier runs: {list} answered.", { list: earlier.join(", ") }) : t("Your next runs will be compared with this one.")}
              </p>}
              {scoreNote && <p className="muted small" style={{ margin: ".4rem 0 0" }}>{t(scoreNote)}</p>}
              {credit && <p className="muted small credit" style={{ margin: ".4rem 0 0" }}><Credit c={credit} /></p>}
            </div>
          </div>

          {next && (
            <div className="nextStep">
              <p><span className="nextLabel">{t("Next step")}</span> {next.text}</p>
              <button className="primary" onClick={next.act}>{next.label}</button>
            </div>
          )}

          {answers.length > 0 && (
            <div className="retryBox">
              <p className="retryQ"><strong>{quest ? t("More ways to play") : t("Try again?")}</strong></p>
              <div className="row">
                <button className={next || quest ? undefined : "primary"} onClick={sameAgain}>{t("Same problems")}</button>
                {missed.length > 0 && <button onClick={retryMissed} disabled={retryBusy}
                  title={t("Right now, while the solutions are fresh. Review still brings the missed problems back later.")}>
                  {retryBusy ? t("Loading…") : recallTest ? (missed.length === 1 ? t("Retest your 1 miss") : t("Retest your {n} misses", { n: missed.length })) : quest ? (missed.length === 1 ? t("Fix my miss, new numbers") : t("Fix my {n} misses, new numbers", { n: missed.length })) : t("The {n} missed, new numbers", { n: missed.length })}
                </button>}
                {!quest && <button onClick={() => start(newSeed(), runOpts.current, { n: runN.current, exam: wasExam && !redo, endless: endless && !redo, minutes: examMins.current })}>{t("New problems")}</button>}
              </div>
              <p className="muted small" style={{ margin: ".75rem 0 0" }}>
                <button className="link" onClick={() => { setPhase("setup"); setSample(null); }}>{t("Change options")}</button>
                {" · "}
                {shareable && <><button className="link" type="button" onClick={() => copyLink(runSeed.current, runOpts.current, problems.length)}>{copied ? t("Link copied") : t("Copy link")}</button>{" · "}</>}
                {shareable && !timed && <><button className="link" type="button" onClick={() => openSheet("print", runSeed.current, runOpts.current, runN.current)}>{t("Print")}</button>{" · "}</>}
                <Link href="/review">{t("Review")}</Link>
                {" · "}
                <Link href="/progress">{t("Progress")}</Link>
              </p>
            </div>
          )}

          {answers.some((a) => a.score > 0 && a.score < 1) && (
            <p className="muted small">{answers.some((a) => a.p.board) ? t("Partly right problems count their share (the fraction of pairs right) and are listed below.") : answers.some((a) => a.p.creditByTries) ? t("Partly right problems count their share (factors found yourself) and are listed below.") : t("Partly right problems count their share (right on the second try: half) and are listed below.")}</p>
          )}
          {saveWarn && <p role="alert" className="warn">{t("Could not save this result to browser storage.")}</p>}
          {skillRows.length > 1 && (
            <div className="tqScroll">
              <table className="wide skillTable">
                <caption className="srOnly">{t("Score by skill")}</caption>
                <thead><tr><th>{t("Skill")}</th><th>{t("Right")}</th><th>{t("Score")}</th></tr></thead>
                <tbody>{[...skillRows].sort((a, b) => a.label.localeCompare(b.label)).map((r) => (
                  <tr key={r.label}><td>{t(r.label)}</td><td>{fmtScore(r.r)} / {r.n}</td>
                    <td><span className="barMini" aria-hidden="true"><div style={{ width: `${r.pct}%`, background: r.pct >= 80 ? "var(--good)" : r.pct >= 60 ? "var(--amber)" : "var(--bad)" }} /></span>{r.pct}%</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {learned && (learned.changes.length > 0 || learned.queued > 0 || learned.retired > 0 || !!learned.streak?.days || !!learned.earned?.length || !!learned.toward?.length || !!learned.ahead?.length) && (
            <div className="learnedBox" role="status">
              {learned.changes.map((c) => (
                <p key={skillKey(c.t, c.label)}>
                  <span className={c.to > c.from ? "ok" : "bad"}>{c.to > c.from ? "↑" : "↓"}</span>{" "}
                  {t(c.label || c.title)}: <span className={`lvl lvl${c.to}`}>{t(LEVELS[c.to])}</span>
                </p>
              ))}
              {learned.ahead?.map((x) => <p key={x} className="muted small">{tl(x)}</p>)}
              {learned.queued > 0 && <p className="muted small">{tx(learned.queued === 1 ? "One missed problem comes back for {review} tomorrow, then again later while you get it right." : "{n} missed problems come back for {review} tomorrow, then again later while you get them right.", { n: learned.queued, review: <Link href="/review">{t("review")}</Link> })}</p>}
              {learned.earned?.map((x) => <p key={x}><span className="badge">★ {tl(x)}</span> <Link className="small" href="/progress#milestones">{t("Milestones")}</Link></p>)}
              {learned.toward?.map((x) => <p key={x} className="muted small">{tl(x)}</p>)}
              {learned.streak?.days ? <p className="muted small">{[learned.streak.days === 1 ? t("Review streak: 1 day") : t("Review streak: {n} days", { n: learned.streak.days }),
                learned.streak.freezes ? t("1 freeze saved (it covers a missed day)") : t("every 7 days in a row earns a freeze"),
                ...(learned.week ? [t("reviewed {n} of the last 7 days", { n: learned.week })] : [])].join(" · ")}.</p> : null}
              {learned.retired > 0 && <p className="muted small">{learned.retired === 1 ? t("One problem passed every review step and left the queue.") : t("{n} problems passed every review step and left the queue.", { n: learned.retired })}</p>}
              {track === "test" && <p className="muted small">{tx("Saved in this browser only — {link}.", { link: <Link href="/progress">{t("back up or share a report")}</Link> })}</p>}
            </div>
          )}

          {wasExam ? (
            <>
              <h2>{t("Every problem ({n})", { n: answers.length })}</h2>
              {answers.map(item)}
            </>
          ) : (
            <>
              {missed.length > 0 && <><h2>{t("Review missed")} ({missed.length})</h2>{missed.map(item)}</>}
              {answers.length > missed.length && (
                <details className="allItems">
                  <summary>{t("Every problem, with solutions")} ({answers.length})</summary>
                  {answers.map(item)}
                </details>
              )}
            </>
          )}
        </div>
      </main>
    );
  }

  const secsLeft = timed ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0;
  const right = total(answers);
  const endless = endlessRun.current;
  const asksEstimate = !!p && !exam && !timed && (estimateOn || !!p.estimate) && p.answer !== undefined && !p.choices && !p.fields && !p.plot && !p.board;
  const pctProgress = timed ? (1 - secsLeft / timed) * 100 : endless ? 0 : exam ? (problems.filter((_, i) => isAnswered(i)).length / problems.length) * 100 : ((idx + (feedback ? 1 : 0)) / problems.length) * 100;
  const unanswered = exam ? problems.map((_, i) => i).filter((i) => !isAnswered(i)) : [];
  const passLeft = passMark && !exam && !endless && !isRedo.current && !timed ? Math.max(0, Math.ceil(passMark.pct * problems.length - 1e-9) - right) : null;
  const fbTone = feedback ? (feedback.ok ? "isRight" : feedback.score > 0 ? "isPart" : "isWrong") : "";
  // The playful look while a problem is open: the trail of what was collected and the buddy's word.
  const kid = exam ? undefined : quest;
  let streak = 0;
  for (let i = answers.length - 1; i >= 0 && answers[i].score >= 1; i--) streak++;
  const kidAt = answers.length - (feedback ? 1 : 0);

  return (
    <main className={`examShell${kid ? " kd" : ""}`} style={kid ? kidStyle(kid) : undefined}>
      <div className="examBar">
        <div className="examBarInner">
          <div className="examBarLeft">
            <Link href="/" className="examExit" onClick={(e) => {
              if (!(answers.length || idx)) return;
              const msg = saving && !isRedo.current ? t("Leave this test? Your answers are saved: open the test again to resume.") : t("Leave this test? Your answers so far won't be saved.");
              if (!window.confirm(msg)) e.preventDefault();
            }}>{t("← Exit")}</Link>
            <span className="runTitle">{t(title)}</span>
          </div>

          <div className="examBarCenter" hidden={!!kid && !timed} aria-label={timed || endless ? t("Problem {n}", { n: answers.length + 1 }) : t("Problem {n} of {total}", { n: idx + 1, total: problems.length })}>
            <div className="examBarProgress" aria-hidden="true">
              <div style={{ width: `${Math.min(100, Math.max(0, pctProgress))}%` }} />
            </div>
            <span>{timed || endless ? `#${answers.length + (feedback ? 0 : 1)}` : `${idx + 1} / ${problems.length}`}</span>
          </div>

          <div className="examBarRight">
            {exam && examEnd.current > 0 && (() => {
              const left = Math.max(0, Math.ceil((examEnd.current - now) / 1000));
              return <span className={`examClock${left <= 120 ? " low" : ""}`} role="timer" aria-label={t("{n} minutes left", { n: Math.ceil(left / 60) })}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>;
            })()}
            {exam ? (
              <button type="button" className="toolBtn" aria-expanded={showNav} onClick={() => { stash(); setShowNav((v) => !v); }}>{t("Problems")}</button>
            ) : (
              !kid && <span className="scorePill">{passLeft ? t("{r} right · {n} more to pass", { r: fmtScore(right), n: passLeft }) : t("{r} right", { r: fmtScore(right) })}</span>
            )}
            <button type="button" className="toolBtn endBtn" onClick={() => {
              if (exam) { stash(); setSubmitView(true); setShowNav(false); return; }
              const left = timed || endless ? 0 : problems.length - answers.length;
              if (left > 0 && !window.confirm(kid ? t("Stop now? There are still {n} to go.", { n: left }) : `${left === 1 ? t("End the test with 1 problem unanswered?") : t("End the test with {n} problems unanswered?", { n: left })} ${answers.length < Math.ceil(problems.length / 2) ? t("With fewer than half answered it won't change your levels.") : t("Unanswered problems don't count.")}`)) return;
              finish();
            }}>{exam ? t("Submit") : kid ? t("Stop") : t("End test")}</button>
            {timed ? (
              <button
                type="button"
                className={`timerBtn${!hideTimer && secsLeft <= 15 ? " urgent" : ""}${hideTimer ? " isHidden" : ""}`}
                onClick={() => setHideTimer((h) => !h)}
                aria-label={hideTimer ? t("Show timer") : t("Hide timer")}
                title={hideTimer ? t("Show timer") : t("Hide timer")}
              >
                {hideTimer ? t("Timer hidden") : `${secsLeft}s`}
              </button>
            ) : null}
            {/* The site header is hidden while a test runs: the theme can still change (F15). */}
            <ThemeToggle initial={document.documentElement.dataset.theme === "dark" ? "dark" : "light"} />
            <button
              type="button"
              className="toolBtn"
              aria-label={t("Scratchpad")}
              aria-pressed={showScratch}
              onClick={() => setShowScratch((s) => !s)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              <span className="toolBtnText">{t("Scratchpad")}</span>
            </button>
          </div>
        </div>
      </div>

      <div className={`examWorkspace${showScratch ? " withScratch" : ""}`}>
        <div className="runnerCard" ref={cardRef}>
          {exam && (showNav || submitView) && (
            <nav className="examNav" aria-label={t("Problems")}>
              {submitView && <>
                <h2 style={{ marginTop: 0 }}>{t("Submit your answers?")}</h2>
                <p>{unanswered.length
                  ? (flags.length ? t("{n} unanswered (they count as wrong), {f} flagged to check.", { n: unanswered.length, f: flags.length }) : t("{n} unanswered (they count as wrong).", { n: unanswered.length }))
                  : (flags.length ? t("Every problem is answered, {f} flagged to check.", { f: flags.length }) : t("Every problem is answered."))}{" "}{t("After submitting you see every problem with its solution.")}</p>
              </>}
              <ol className="navGrid">
                {problems.map((_, i) => (
                  <li key={i}><button type="button" onClick={() => go(i)} aria-current={i === idx ? "step" : undefined}
                    className={`${isAnswered(i) ? "done" : ""}${flags.includes(i) ? " flagged" : ""}`}
                    aria-label={isAnswered(i)
                      ? (flags.includes(i) ? t("Problem {n}: answered, flagged", { n: i + 1 }) : t("Problem {n}: answered", { n: i + 1 }))
                      : (flags.includes(i) ? t("Problem {n}: not answered, flagged", { n: i + 1 }) : t("Problem {n}: not answered", { n: i + 1 }))}>
                    {i + 1}{flags.includes(i) ? <span aria-hidden="true">⚑</span> : null}
                  </button></li>
                ))}
              </ol>
              <p className="muted small navKey"><span className="navSw done" /> {t("answered")} <span className="navSw" /> {t("not answered")} <span className="navSw flagged" /> {t("flagged")}</p>
              {submitView && <div className="row">
                <button className="primary" onClick={submitExam}>{t("Submit answers")}</button>
                <button onClick={() => setSubmitView(false)}>{t("Back to the test")}</button>
              </div>}
            </nav>
          )}
          {kid && (
            <div className="kdRunTop">
              <KidTrail quest={kid} scores={answers.map((a) => a.score)} total={timed || endless ? null : problems.length} open={!feedback} />
              <Buddy quest={kid} size={64} mood={feedback ? (feedback.ok ? "happy" : "kind") : "idle"}
                say={feedback ? reaction(feedback.score, kidAt, streak, kid) : waiting(kidAt, streak, kid, timed || endless ? null : problems.length - answers.length)} />
              {feedback?.ok && <Confetti k={kidAt} />}
            </div>
          )}
          {note && <p className="muted small noteLine" role="status">{t(note)}</p>}
          {p?.origin ? <p className="origin">{p.origin.label ? `${t(p.origin.title)} · ${t(p.origin.label)}` : t(p.origin.title)}{p.fresh ? ` · ${t("Same kind of problem, new numbers")}` : ""}</p>
            : p?.fresh ? <p className="origin">{t("Same kind of problem, new numbers")}</p> : null}
          {p?.teach && !feedback && (
            <details className="teachFirst" open>
              <summary>{t("First, a worked example of this kind")} <span className="muted small">{t("(you said you didn't know it last time)")}</span></summary>
              <div className="promptSmall" data-bigfrac=""><Content p={p.teach} text={p.teach.prompt.trim()} /></div>
              {p.teach.graph && <div className="mediaStage"><FunctionGraph spec={p.teach.graph} /></div>}
              <p className="small"><strong>{t("Answer:")}</strong> <Content p={p.teach} text={rightAnswer(p.teach)} /></p>
              <div className="solution"><Content p={p.teach} text={p.teach.solution} /></div>
            </details>
          )}
          <div className="prompt" data-bigfrac="">{p && <Content p={p} text={p.prompt.trim()} />}</div>
          {p?.image && <div className="mediaStage"><img className="qimg" src={p.image} alt={t("Picture for this question")} /></div>}
          {p?.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}

          {asksEstimate && !feedback && (
            <label className="estimateRow">
              <span>{t("About how big?")} <span className="muted small">{t("Your estimate, not scored")}</span></span>
              <input value={estimate} inputMode="decimal" autoComplete="off" aria-label={t("Your estimate, not scored")} placeholder={t("Estimate")}
                onChange={(e) => setEstimate(westernDigits(e.target.value))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); inputRef.current?.focus(); } }} />
            </label>
          )}
          {p?.plot ? (
            <PlotInput key={idx} spec={p.plot.spec} value={feedback?.given.point ?? point ?? undefined}
              onChange={feedback ? undefined : (v) => { setPoint(v); setRetryMsg(""); }}
              marks={feedback ? { right: p.plot.target, ok: feedback.ok } : undefined} />
          ) : p?.line ? (
            <LineInput key={idx} spec={p.line.spec} value={feedback?.given.line ?? line}
              onChange={feedback ? undefined : (v) => { setLine(v); setRetryMsg(""); }}
              marks={feedback ? { m: p.line.m, b: p.line.b, ok: feedback.ok } : undefined} />
          ) : p?.board ? (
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
              {p.answerIndices && <p className="muted small" style={{ marginTop: 0 }}>{t("Select every correct answer.")}</p>}
              <div className={`choices${kid && !p.answerIndices && p.choices.length % 2 === 0 && p.choices.every((c) => c.length <= 30 && !/<img|<table|\\boxed|\\\[/.test(c)) ? ` kdTiles${p.choices.every((c) => c.length <= 9) ? " kdTiny" : ""}` : ""}`} data-bigfrac="" key={idx}>{/* fresh nodes per problem: no colour fade-over from the last one */}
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
                          aria-label={isStruck ? t("Restore choice {label}", { label }) : t("Cross out choice {label}", { label })}
                          title={isStruck ? t("Restore {label}", { label }) : coarse ? t("Cross out {label}", { label }) : t("Cross out {label} (or right-click the choice)", { label })}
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
                    aria-label={t(f.label)}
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
                    onChange={(e) => { const v = [...fields]; v[i] = westernDigits(e.target.value); setFields(v); }}
                  />
                </label>
              ))}
              <button type="submit" hidden />
            </form>
          ) : (
            <form className="answerRow" onSubmit={(e) => { e.preventDefault(); if (feedback) advance(); else check(); }}>
              <input
                ref={inputRef}
                aria-label={t("Your answer")}
                value={input}
                disabled={!!feedback}
                onChange={(e) => setInput(westernDigits(e.target.value))}
                placeholder={p?.placeholder != null ? t(p.placeholder) : t("Your answer")}
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode={p && numericAnswer(p) ? "decimal" : "text"}
                enterKeyHint="go"
                onFocus={(e) => { keyTarget.current = e.currentTarget; if (coarse) { const el = e.currentTarget; setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 350); } }}
              />
              {p?.unit && <span className="unit">{t(p.unit)}</span>}
            </form>
          )}
          {p && !feedback && !p.choices && !p.board && !p.fields && !p.plot && !p.line && echoTex(input) && (
            <p className="echo" aria-live="polite">{t("Reads as")} <MathText text={`$${echoTex(input)}$`} /></p>
          )}
          {coarse && p && !feedback && !p.choices && !p.board && !p.plot && !p.line && <SymbolBar keys={answerKeys(p, YOUNG.has(levelOf.get(p.ref?.t ?? id) ?? ""))} target={() => (keyTarget.current?.isConnected ? keyTarget.current : inputRef.current)} />}

          {confOn && p && !feedback && (
            <div className="confRow">
              <span className="muted">{t("How sure are you?")}</span>
              <div className="segmented" role="group" aria-label={t("How sure are you?")}>
                <button type="button" aria-pressed={sure === true} onClick={() => setSure(sure === true ? undefined : true)}>{t("Sure")}</button>
                <button type="button" aria-pressed={sure === false} onClick={() => setSure(sure === false ? undefined : false)}>{t("Guessing")}</button>
              </div>
            </div>
          )}
          {retryMsg && !feedback && <p role="status" className="bad" style={{ margin: ".65rem 0" }}>{retryMsg.split(/(?<=[.!?]) /).map((x, i) => <span key={i}>{i ? " " : ""}<MathText text={x} /></span>)}</p>}
          {ladder.length > 0 && !feedback && (
            <div className="hintBox">
              {ladder.slice(0, hintStep).map((h, i) => (
                <div key={i} className={i === ladder.length - 1 ? "hintStep solutionStep" : "hintStep"}>
                  <p className="hintLabel">{i === ladder.length - 1 ? t("Worked solution") : ladder.length > 2 ? t("Hint {n}", { n: i + 1 }) : t("Hint")}</p>
                  <Content p={p!} text={h} />
                </div>
              ))}
              {hintStep < ladder.length && (
                <button type="button" className="link hintBtn" onClick={() => setHintStep(hintStep + 1)}>
                  {hintStep === ladder.length - 1 ? <>{t("Show the worked solution")} <span className="muted small">{t("(then this problem won't count toward your level)")}</span></>
                    : hintStep === 0 ? (kid ? t(`Stuck? Ask ${kid.buddy} for a hint`) : <>{t("Show a hint")} <span className="muted small">{t("(it doesn't change your score)")}</span></>) : t("Next hint")}
                </button>
              )}
            </div>
          )}

          {feedback && (
            <div role="status" className={`feedback ${fbTone}`}>
              <p className={`feedbackBanner ${feedback.ok ? "ok" : feedback.score > 0 ? "" : "bad"}`}>
                {p.board
                  ? (feedback.ok ? t("All pairs right.") : t("{r} of {n} pairs right.", { r: Math.round(feedback.score * p.board.left.length), n: p.board.left.length }))
                  : (feedback.ok
                    ? (kid ? t("Correct!") : t("Correct."))
                    : feedback.score > 0
                      ? (p.creditByTries ? (attempt === 1 ? t("Correct with 1 factor given: {s} of 1.", { s: fmtScore(feedback.score) }) : t("Correct with {n} factors given: {s} of 1.", { n: attempt, s: fmtScore(feedback.score) })) : t("Right on the second try: half a point."))
                      : /<img|data:image|\.(gif|png|svg)/i.test(feedback.answer) || (p.choices && feedback.answer.length > 90)
                        ? <>{t("Not quite — the right answer is marked in green.")}</>
                        : <>{tx("Not quite — the answer is {answer}", { answer: <Content p={p} text={feedback.answer} /> })}{endsSentence(feedback.answer) ? "" : "."}</>)}
              </p>
              {kid && !feedback.ok && <p className="kdRemember"><strong>{t(`Remember ${kid.buddy}’s secret:`)}</strong> {t(kid.secret)}</p>}
              {asksEstimate && estimateNote(estimate, p.answer!, t) && <p className="whyWrong">{estimateNote(estimate, p.answer!, t)}</p>}
              {!feedback.ok && <AnswerPicture p={p} given={feedback.given} />}
              {!feedback.ok && <FunctionCompare p={p} given={feedback.given} />}
              {p.plot && p.plot.spec.fn !== "none" && (
                <details className="playGraph"><summary>{t("Play with the graph")}</summary><FunctionGraph spec={p.plot.spec} sliders /></details>
              )}
              {!feedback.ok && (() => { const w = choiceWhy(p, feedback.given.picked); return w && <p className="whyWrong"><span className="muted">{t("Your pick:")}</span> <Content p={p} text={w.text} /></p>; })()}
              {!p.board && !repeatsAnswer(p.solution, feedback.answer) && <div className="solution"><Content p={p} text={p.solution} /></div>}
              {p.lookup && wordParts(p.lookup).length > 0 && (
                <p className="wordParts"><span className="muted small">{t("Memory aid — word parts:")}</span> {wordParts(p.lookup).map((w) => `${w.part} “${w.meaning}”`).join(" + ")} <span className="muted small">{t("(by spelling; not always the word’s history)")}</span></p>
              )}
              {p.lookup && <DictLookup key={`${idx}-${p.lookup}`} word={p.lookup} />}
              {confOn && !feedback.ok && (
                <>
                  {sure === true && <p className="whyWrong"><strong>{t("You were sure — study this solution.")}</strong> {t("It comes first in your next review.")}</p>}
                  <div className="confRow">
                    <span className="muted">{t("Why did you miss it?")}{choiceWhy(p, feedback.given.picked)?.slip ? ` ${t("It looks like a slip; change it if not.")}` : ""}</span>
                    <div className="segmented" role="group" aria-label={t("Why did you miss it?")}>
                      {(Object.keys(WHY_LABEL) as Why[]).map((w) => (
                        <button key={w} type="button" aria-pressed={why === w} onClick={() => {
                          const next = why === w ? undefined : w; setWhy(next);
                          const as = answersRef.current, last = as[as.length - 1];
                          if (last && last.p === p) { answersRef.current = [...as.slice(0, -1), { ...last, why: next }]; setAnswers(answersRef.current); }
                        }}>{t(WHY_LABEL[w])}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <EditLink p={p} />
          <div className="runnerActions">
            <div className="runnerActionsLeft">
              {exam ? (
                <>
                  <button className="primary" onClick={check}>{idx + 1 < problems.length ? t("Next") : t("Review and submit")}</button>
                  {idx > 0 && <button type="button" onClick={() => go(idx - 1)}>{t("Previous")}</button>}
                  <button type="button" aria-pressed={flags.includes(idx)} onClick={() => setFlags((f) => f.includes(idx) ? f.filter((x) => x !== idx) : [...f, idx])}>
                    {flags.includes(idx) ? t("⚑ Flagged") : t("Flag to check later")}
                  </button>
                </>
              ) : !feedback ? (
                <button className="primary" onClick={check}>{kid ? t("Check!") : t("Check answer")}</button>
              ) : (
                <>
                  <button className="primary" onClick={advance} ref={nextRef}>
                    {idx + 1 >= problems.length ? (kid ? t("See my prize!") : t("See results")) : kid ? t("Next one →") : t("Next problem")}
                  </button>
                  {!feedback.ok && !timed && !p.board && (
                    <button type="button" onClick={addSimilar} disabled={similarBusy}>{similarBusy ? t("Loading…") : t("Try a similar problem")}</button>
                  )}
                </>
              )}
            </div>
            <p className="kbdHint">
              {[...(p?.board ? [t("Tab & Space to pair")]
                : p?.choices && !feedback ? [p.answerIndices ? t("Letters A–{z} to choose", { z: String.fromCharCode(64 + p.choices.length) }) : t("A–{z} to choose", { z: String.fromCharCode(64 + p.choices.length) }), t("Right-click or ✕ to cross out")] : []),
                exam ? t("Enter to go on") : feedback ? t("Enter to continue") : t("Enter to check")].join(" · ")}
            </p>
          </div>
        </div>

        {showScratch && <Scratchpad resetKey={`${runSeed.current}-${idx}`} />}
      </div>
      {zoom && (
        <div className="zoomOverlay" role="dialog" aria-modal="true" aria-label={t("Enlarged figure")} onClick={() => setZoom(null)}>
          <img src={zoom.src} alt={zoom.alt} />
          <button type="button" className="zoomClose" autoFocus onClick={() => setZoom(null)}>{t("Close")}</button>
        </div>
      )}
    </main>
  );
}
