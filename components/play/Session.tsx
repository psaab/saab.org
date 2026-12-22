"use client";
// A /play session: the planned problems one at a time, a missed one brought back a few questions
// later with new numbers, then the whole thing recorded with the site's own rules
// (lib/play.ts recordSession). Also the starting quiz (Quiz, below).
import { useEffect, useRef, useState } from "react";
import { TESTS } from "@/lib/registry";
import { loadExamDate, loadLearning, saveLearning, type Change } from "@/lib/learning";
import { appendLog } from "@/lib/problemlog";
import { saveResult } from "@/lib/progress";
import { addDay, applyPlacement, loadPlay, nextProbe, planSize, recordSession, savePlay, syncPets, type Answered, type Pet as PetData, type Plan, type Track } from "@/lib/play";
import { againProblem, buildSession, probeProblems, type PlayProblem } from "@/lib/play-gen";
import ProblemCard, { stopSpeaking, type CardResult } from "./ProblemCard";
import { Pet } from "./Pet";
import { useT } from "@/lib/lang";

/** How many missed problems come back inside one session, and how many questions later. */
const AGAIN_MAX = 3, AGAIN_GAP = 3;
const MAX_MS = 30 * 60_000; // a session left open doesn't count as hours of practice
const newSeed = () => Math.floor(Math.random() * 1e9) + 1;
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const CHEER = ["You got it!", "Nice thinking!", "Yes!", "That's it!"], LEARN = ["Mistakes help brains grow.", "Now you know this one."];

/** One lesson practised in the session: key = its skill key ("test|label"). */
export interface Row { key: string; name: string; n: number; first: number }
export interface Summary {
  total: number; first: number; second: number; missed: number; partial: boolean; saved: boolean;
  rows: Row[]; changes: Change[]; queued: number; retired: number; hatched: PetData[];
}

function useFocusMode() {
  useEffect(() => {
    document.body.dataset.exam = "focus";
    return () => { delete document.body.dataset.exam; };
  }, []);
}

export function Session({ plan, buddy, aloud, onDone, onQuit }: {
  plan: Plan; buddy?: PetData; aloud: boolean; onDone: (s: Summary) => void; onQuit: () => void;
}) {
  useFocusMode();
  const { t } = useT();
  const [list, setList] = useState<PlayProblem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);          // score of each answered problem, in order
  const [bubble, setBubble] = useState("You can do it!");
  const [err, setErr] = useState("");
  const results = useRef<{ q: PlayProblem; r: CardResult }[]>([]);
  const seed = useRef(newSeed()), started = useRef(Date.now()), again = useRef(0), finished = useRef(false);
  const [pending, setPending] = useState(false);             // the missed problem's new version is being made

  useEffect(() => {
    let live = true;
    buildSession(plan, seed.current, TESTS).then((ps) => {
      if (!live) return;
      if (ps.length) setList(ps); else setErr("Could not load today's problems. Please try again.");
    }).catch(() => live && setErr("Could not load today's problems. Please try again."));
    return () => { live = false; };
  }, [plan]);

  const finish = (stopped: boolean) => {
    if (finished.current) return;
    finished.current = true; stopSpeaking();
    const done = results.current, now = Date.now();
    if (!done.length) { onQuit(); return; }
    const counted = done.filter((d) => d.q.group !== "again" && d.q.p.ref);
    const partial = stopped && counted.length < Math.ceil(planSize(plan) / 2);
    const answers: Answered[] = counted.map((d) => ({ ref: d.q.p.ref!, title: d.q.title, label: d.q.label, o: d.q.o, score: d.r.score, group: d.q.group as Answered["group"] }));
    const rec = recordSession(loadLearning(), answers, now, { partial, deadline: loadExamDate(now) });
    let saved = saveLearning(rec.store);
    appendLog(counted.map((d) => ({ ref: d.q.p.ref!, ok: d.r.ok && d.r.score >= 1, score: d.r.score, when: now, title: d.q.title, label: d.q.label, ...(d.q.p.fresh ? { fresh: true } : {}) })));
    // On the Progress page a new lesson's problems are a run of that lesson's test (the same
    // seed and options give the same problems there); the rest count as a mixed review.
    const runs = new Map<string, typeof counted>();
    for (const d of counted) {
      const r = d.q.p.ref!, k = d.q.group === "new" ? `${r.t}|${r.s}|${r.o}|${r.n}` : "";
      runs.set(k, [...(runs.get(k) ?? []), d]);
    }
    let j = 0;
    for (const [k, ds] of runs) {
      const r = ds[0].q.p.ref!, correct = Math.round(ds.reduce((n, d) => n + d.r.score, 0) * 1e4) / 1e4;
      saved = saveResult(k
        ? { suite: r.t, title: ds[0].q.title, total: ds.length, correct, when: now + j++, seed: r.s, kind: `${ds[0].q.label ? `${ds[0].q.label} · ` : ""}daily practice`, o: r.o, n: r.n, ...(ds.length < Math.ceil(r.n / 2) ? { partial: true } : {}) }
        : { suite: "mixed-review", title: "Mixed review", total: ds.length, correct, when: now + j++, seed: seed.current, kind: "Daily practice" }) && saved;
    }
    const pets = syncPets(addDay(loadPlay(), now, { n: done.length, first: done.filter((d) => d.r.first).length, ms: Math.min(MAX_MS, now - started.current) }), rec.store, now);
    saved = savePlay(pets.play) && saved;
    const rows = new Map<string, Row>();
    for (const d of counted) {
      const k = `${d.q.p.ref!.t}|${d.q.label}`, row = rows.get(k) ?? { key: k, name: d.q.name, n: 0, first: 0 };
      row.n++; if (d.r.first) row.first++; rows.set(k, row);
    }
    onDone({
      total: done.length, first: done.filter((d) => d.r.first).length, second: done.filter((d) => d.r.ok && !d.r.first).length, missed: done.filter((d) => !d.r.ok).length,
      partial, saved, rows: [...rows.values()], changes: rec.changes, queued: rec.queued, retired: rec.retired, hatched: pets.hatched,
    });
  };

  if (err) return <main className="play"><div className="plApp"><div className="plCard plCenter"><p>{t(err)}</p><button type="button" className="plBtn primary" onClick={onQuit}>{t("Back")}</button></div></div></main>;
  if (!list) return <main className="play"><div className="plApp"><p className="plMuted plCenter" role="status">{t("Getting your problems ready…")}</p></div></main>;

  const q = list[idx];
  const willReturn = q.group !== "again" && again.current < AGAIN_MAX && !!q.p.ref;
  const onResult = (r: CardResult) => {
    results.current.push({ q, r });
    setMarks((m) => [...m, r.score]);
    setBubble(pick(r.ok ? CHEER : LEARN));
    // A problem missed on both tries comes back a few questions later with new numbers.
    if (!r.ok && willReturn) {
      again.current++; setPending(true);
      againProblem(q, (seed.current + 104_729 * again.current) % 2_147_483_647 || 1, TESTS).then((v) => {
        if (v) setList((cur) => { if (!cur) return cur; const at = Math.min(cur.length, idx + AGAIN_GAP); return [...cur.slice(0, at), v, ...cur.slice(at)]; });
      }).finally(() => setPending(false));
    }
  };
  const next = () => {
    if (pending) return;
    if (idx + 1 >= list.length) finish(false); else { setIdx(idx + 1); setBubble("You can do it!"); window.scrollTo(0, 0); }
  };
  const tag = q.group === "again" ? t("{name} · again, new numbers", { name: t(q.name) }) : q.group === "review" ? t("{name} · review", { name: t(q.name) }) : t(q.name);

  return (
    <main className="play">
      <div className="plApp">
        <div className="plBar">
          <button type="button" className="plIcon" aria-label={t("Stop")} onClick={() => {
            if (results.current.length && !window.confirm(t("Stop now? The problems you have answered are saved."))) return;
            finish(true);
          }}>✕</button>
          <div className="plSegs" role="img" aria-label={t("Question {i} of {n}", { i: idx + 1, n: list.length })}>
            {list.map((_, i) => <i key={i} className={i < marks.length ? (marks[i] >= 1 ? "ok" : marks[i] > 0 ? "half" : "no") : i === idx ? "cur" : undefined} />)}
          </div>
          <span className="plCount" aria-hidden="true">{idx + 1}/{list.length}</span>
        </div>
        <ProblemCard key={idx} p={q.p} tag={tag} tagTone={q.group === "again" ? "again" : q.group === "review" ? "review" : undefined}
          aloud={aloud} comesBack={willReturn && !q.p.choices?.some((c) => /<img/.test(c))}
          nextLabel={idx + 1 >= list.length ? t("Finish →") : t("Next →")} onResult={onResult} onNext={next} />
        {buddy && <div className="plDock"><Pet pet={buddy} size={52} /><div className="plBubble plSmall" aria-live="polite">{t(bubble)}</div></div>}
      </div>
    </main>
  );
}

/** The starting quiz: a couple of questions per topic, each world's strand ending at its first
 *  miss. Topics passed start at Familiar (lib/play.ts applyPlacement). Nothing else is recorded. */
export function Quiz({ track, buddy, aloud, onDone }: { track: Track; buddy?: PetData; aloud: boolean; onDone: (passed: string[]) => void }) {
  const PROBES = track.probes, WORLDS = track.worlds;
  useFocusMode();
  const { t } = useT();
  const [at, setAt] = useState<{ probe: number; q: number }>({ probe: 0, q: 0 });
  const [qs, setQs] = useState<{ probe: number; list: PlayProblem[] } | null>(null);
  const [asked, setAsked] = useState(0);
  const passed = useRef<string[]>([]), seed = useRef(newSeed()), ended = useRef(false);

  useEffect(() => {
    let live = true;
    probeProblems(PROBES[at.probe], seed.current + at.probe * 7919, TESTS).then((ps) => {
      if (!live) return;
      if (ps.length === 2) setQs({ probe: at.probe, list: ps }); else move(false); // a topic that can't be asked counts as not passed
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.probe]);

  const end = () => {
    if (ended.current) return;
    ended.current = true; stopSpeaking();
    const now = Date.now();
    saveLearning(applyPlacement(loadLearning(), track, passed.current, now));
    const play = loadPlay();
    savePlay({ ...play, placed: { ...play.placed, [track.id]: now } });
    onDone(passed.current);
  };
  const move = (ok: boolean) => {
    const n = nextProbe(track, at.probe, ok);
    if (n === undefined) end(); else setAt({ probe: n, q: 0 });
  };
  const onResult = (r: CardResult) => {
    setAsked((n) => n + 1);
    setTimeout(() => {
      if (!r.ok) move(false);
      else if (at.q === 0) setAt({ probe: at.probe, q: 1 });
      else { passed.current.push(PROBES[at.probe].topic.t); move(true); }
    }, 450);
  };
  const world = PROBES[at.probe].world, q = qs?.probe === at.probe ? qs.list[at.q] : undefined;

  return (
    <main className="play">
      <div className="plApp">
        <div className="plBar">
          <button type="button" className="plIcon" aria-label={t("Stop the quiz")} onClick={() => { if (!asked || window.confirm(t("Stop the quiz here? What you have shown so far is kept."))) end(); }}>✕</button>
          <div className="plSegs" role="img" aria-label={t("Part {i} of {n}: {name}", { i: world + 1, n: WORLDS.length, name: t(WORLDS[world].name) })}>
            {WORLDS.map((w, i) => <i key={w.name} className={i < world ? "ok" : i === world ? "cur" : undefined} />)}
          </div>
          <span className="plCount" aria-hidden="true">{world + 1}/{WORLDS.length}</span>
        </div>
        {q ? <ProblemCard key={`${at.probe}-${at.q}`} p={q.p} tag={t(WORLDS[world].name)} quiz aloud={aloud} nextLabel="" onResult={onResult} onNext={() => {}} />
          : <p className="plMuted plCenter" role="status">{t("Getting the next question…")}</p>}
        {buddy && <div className="plDock"><Pet pet={buddy} size={52} /><div className="plBubble plSmall">{t("Try your best. It is fine not to know yet.")}</div></div>}
      </div>
    </main>
  );
}
