"use client";
// /play: Grade 3 daily practice (docs/PLAY.md). One button starts a session the site picks
// (lib/play.ts); the skill map, pets and the grown-ups page are views of the same local record.
// Nothing here has its own scoring: levels and the review queue are lib/learning.ts's.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PLAY } from "@/lib/features";
import { LEVELS as LEVEL_NAMES, dayKey, dueItems, loadLearning, skillKey, toMastered, type Store } from "@/lib/learning";
import { loadLog } from "@/lib/problemlog";
import { TARGETS, TRACKS, before, eggProgress, inTrack, isOpen, lastDays, lessonByKey, lessonPlan, levelOf, levelsOf, loadPlay, planSession, planSize, savePlay, stars, syncPets, topicOf, totalStars, trackOf,
  type Lesson, type Levels, type Pet as PetData, type Plan, type PlayStore, type Track } from "@/lib/play";
import { BUDDY, Egg, Pet, Stars, petKind } from "./Pet";
import { Quiz, Session, type Summary } from "./Session";

type Screen = "home" | "map" | "pets" | "grownups";
const SCREENS: Screen[] = ["home", "map", "pets", "grownups"];
const fromHash = (): Screen => { const h = window.location.hash.slice(1) as Screen; return SCREENS.includes(h) ? h : "home"; };
const starLabel = (level: number) => `${stars(level)} of 3 stars (${LEVEL_NAMES[level]})`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nameOf = (key: string) => lessonByKey(key)?.name ?? "";
const eggHue = (key: string) => (key.length * 47) % 360;

function Top({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="plTop">
      <button type="button" className="plIcon" onClick={onBack} aria-label="Back">←</button>
      <h1 className="plH2">{title}</h1>
      <span className="plSpacer" />
    </div>
  );
}

export default function PlayApp() {
  const [store, setStore] = useState<Store | null>(null);
  const [play, setPlay] = useState<PlayStore | null>(null);
  const [screen, setScreen] = useState<Screen>("home");
  const [run, setRun] = useState<null | { kind: "session"; plan: Plan } | { kind: "quiz" }>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [placed, setPlaced] = useState<string[] | null>(null);
  const [sheet, setSheet] = useState<Lesson | null>(null);
  const [warn, setWarn] = useState(false);

  const reload = useCallback(() => {
    const s = loadLearning(), synced = syncPets(loadPlay(), s, Date.now());
    // /play?track=<id> (the home page's links) opens that track, then the address is left clean.
    const url = new URL(window.location.href), want = url.searchParams.get("track");
    if (want && TRACKS.some((t) => t.id === want)) {
      if (synced.play.track !== want) { synced.play = { ...synced.play, track: want }; savePlay(synced.play); }
      url.searchParams.delete("track"); window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    if (synced.hatched.length) savePlay(synced.play);
    setStore(s); setPlay(synced.play);
  }, []);
  useEffect(() => {
    reload(); setScreen(fromHash());
    const onHash = () => { setScreen(fromHash()); setSheet(null); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [reload]);

  const go = (s: Screen) => { setScreen(s); setSheet(null); window.history.replaceState(null, "", s === "home" ? window.location.pathname : `#${s}`); window.scrollTo(0, 0); };
  const update = (p: PlayStore) => { setPlay(p); if (!savePlay(p)) setWarn(true); };

  const track = trackOf(play?.track ?? "");
  // Levels of every track's lessons: the map shows this track's, the pets page everyone's eggs.
  const lv = useMemo<Levels>(() => (store ? levelsOf(store) : new Map()), [store]);
  const plan = useMemo(() => (store && play ? planSession(track, store, Date.now(), { target: play.prefs.target, focus: play.prefs.focus }) : null), [store, play, track]);

  if (!PLAY) return <main className="wrap wrapNarrow"><h1>Daily practice</h1><p>This page is not available right now. <Link href="/">All tests</Link></p></main>;
  if (!store || !play || !plan) return <main className="play"><div className="plApp" /></main>;
  if (play.off) return (
    <main className="play"><div className="plApp"><div className="plCard plCenter">
      <h1 className="plH2">Daily practice is turned off on this device</h1>
      <p className="plMuted">Nothing was erased: levels, stars and pets are still here.</p>
      <div className="plRow"><button type="button" className="plBtn primary" onClick={() => update({ ...play, off: false })}>Turn it back on</button><Link className="plBtn" href="/">All tests</Link></div>
    </div></div></main>
  );

  const petsOn = play.prefs.pets;
  const buddy = petsOn ? play.pets.find((p) => p.k === play.buddy) ?? play.pets[0] ?? BUDDY : undefined;

  if (run?.kind === "quiz") return <Quiz track={track} buddy={buddy} aloud={play.prefs.aloud} onDone={(passed) => { setRun(null); reload(); setPlaced(passed); go("home"); }} />;
  if (run?.kind === "session") return <Session plan={run.plan} buddy={buddy} aloud={play.prefs.aloud} onQuit={() => { setRun(null); reload(); }}
    onDone={(s) => { setRun(null); reload(); setSummary(s); if (!s.saved) setWarn(true); window.scrollTo(0, 0); }} />;

  const start = (p: Plan) => { setSummary(null); setSheet(null); setPlaced(null); setRun({ kind: "session", plan: p }); window.scrollTo(0, 0); };
  const now = Date.now(), today = play.days[dayKey(now)];
  const week = lastDays(play, now, 7), weekDays = week.filter((d) => d.stat?.n).length;
  const LESSONS = track.lessons, starCount = totalStars(track, lv);
  const mastered = LESSONS.filter((l) => levelOf(lv, l) === 4).length;
  const news = plan.slots.filter((s) => s.kind === "new"), extra = planSize(plan) - news.reduce((n, s) => n + s.count, 0);
  const nextKeys = new Set(news.map((s) => s.lesson.key));
  const dueKeys = new Set(dueItems(store, now).filter((it) => inTrack(it.t, track)).map((it) => skillKey(it.t, it.label)));
  const hello = play.name ? `, ${play.name}` : "";

  // ------------------------------------------------------------ results
  if (summary) {
    const pct = summary.total ? summary.first / summary.total : 0;
    const head = summary.partial ? "Stopped early" : pct >= 0.9 ? "Amazing!" : pct >= 0.7 ? "Great work!" : pct >= 0.5 ? "Nice effort!" : "You are growing your brain!";
    const eggs = summary.changes.filter((c) => c.to === 3 && c.from < 3);
    return (
      <main className="play"><div className="plApp">
        <div className="plCenter plResultHead">
          {buddy && <Pet pet={buddy} size={96} />}
          <h1 className="plH1">{head}</h1>
          <p className="plScore">{summary.first} <span>of {summary.total} right on the first try</span></p>
          {summary.second > 0 && <p className="plMuted">{summary.second} more right after a hint.</p>}
        </div>
        {petsOn && summary.hatched.map((p) => (
          <div key={p.k} className="plCard plCenter plHatch">
            <Pet pet={p} size={120} />
            <h2 className="plH2">A new pet hatched: {p.name} the {petKind(p)}!</h2>
            <p className="plMuted">For mastering {nameOf(p.k)}.</p>
          </div>
        ))}
        {petsOn && eggs.map((c) => (
          <div key={skillKey(c.t, c.label)} className="plCard plCenter">
            <Egg hue={eggHue(skillKey(c.t, c.label))} />
            <h2 className="plH3">Two stars in {nameOf(skillKey(c.t, c.label)) || c.label || c.title}. An egg appeared!</h2>
            <p className="plMuted plSmall">It hatches when you get review questions on it right on two different days.</p>
          </div>
        ))}
        {summary.rows.length > 0 && (
          <div className="plCard">
            <h2 className="plH3">What changed</h2>
            {summary.rows.map((r) => {
              const l = lessonByKey(r.key), level = l ? levelOf(lv, l) : 0;
              const ch = summary.changes.find((c) => skillKey(c.t, c.label) === r.key);
              return (
                <div key={r.key} className="plRs">
                  <span><b>{r.name}</b><br /><span className="plSmall plMuted">{r.first} of {r.n} right on the first try</span></span>
                  <span className="plNoWrap"><Stars n={stars(level)} label={starLabel(level)} />{ch && ch.to > ch.from && <span className="plUp"> NEW!</span>}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="plCard">
          <h2 className="plH3">What happens next</h2>
          <p>{summary.queued ? <><b>{summary.queued === 1 ? "1 missed problem comes" : `${summary.queued} missed problems come`} back tomorrow</b>, then after 3, 7, 16 and 35 days, with new numbers.</> : "Nothing new goes into review."}
            {summary.retired > 0 && ` ${plural(summary.retired, "problem")} passed every review and left the list.`}</p>
          <p className="plSmall plMuted">One star: most of a lesson right. Two stars: all of it right. Three stars: still right in reviews on two different days.</p>
          {summary.partial && <p className="plSmall plMuted">Fewer than half the problems were answered, so no stars changed this time.</p>}
          {warn && <p className="plMsg" role="alert">This device could not save the result (its storage is full or blocked).</p>}
        </div>
        <div className="plRow plEnd">
          <button type="button" className="plBtn" onClick={() => { setSummary(null); go("home"); }}>Home</button>
          <button type="button" className="plBtn primary" onClick={() => start(plan)}>Play again →</button>
        </div>
      </div></main>
    );
  }

  // ------------------------------------------------------------ the skill map
  const tile = (l: Lesson) => {
    const level = levelOf(lv, l), open = isOpen(l, lv, play.prefs.unlock), next = nextKeys.has(l.key), due = dueKeys.has(l.key);
    return (
      <button key={l.key} type="button" className={`plSk${next ? " next" : ""}${open ? "" : " locked"}`} onClick={() => setSheet(l)}>
        {next ? <span className="plBadge">NEXT</span> : due ? <span className="plBadge due">REVIEW DUE</span> : null}
        <span className="plSkName">{!open && <LockIcon />}{l.name}</span>
        <Stars n={stars(level)} label={open ? starLabel(level) : "Locked"} />
      </button>
    );
  };
  const lessonSheet = sheet && (() => {
    const level = levelOf(lv, sheet), open = isOpen(sheet, lv, play.prefs.unlock), prev = before(sheet), sk = lv.get(sheet.key);
    return (
      <div className="plSheetBg" onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
        <div className="plSheet" role="dialog" aria-modal="true" aria-label={sheet.name}>
          <h2 className="plH2">{!open && <LockIcon />}{sheet.name}</h2>
          <p className="plSmall plMuted">{sheet.topic}</p>
          {open ? (<>
            <p><Stars n={stars(level)} label={starLabel(level)} size={24} /></p>
            {sheet.objective && <p className="plSmall">{sheet.objective}</p>}
            {level === 3 && sk && <p className="plSmall plMuted">{toMastered(sk).replace(" for Mastered", " for the third star")}.</p>}
            <button type="button" className="plBtn primary big" autoFocus onClick={() => start(lessonPlan(sheet))}>Practise this lesson</button>
            {sheet.t === "grade3-2020a-4" && !sheet.challenge && (level >= 3
              ? <Link className="plBtn" href="/test/arithmattack">Speed round <span className="plSmall plMuted">(timed; never changes a star)</span></Link>
              : <p className="plSmall plMuted">The timed speed round opens at two stars. It never changes a star.</p>)}
          </>) : <p>Get a star in <b>{prev?.name}</b> first.</p>}
          <button type="button" className="plBtn ghost" onClick={() => setSheet(null)}>Close</button>
        </div>
      </div>
    );
  })();

  if (screen === "map") return (
    <main className="play"><div className="plApp">
      <Top title="Skill map" onBack={() => go("home")} />
      <p className="plMuted plCenter">{petsOn ? "Get three stars on a lesson to hatch a pet." : "Tap a lesson to practise it."} You have <b>{starCount}</b> {starCount === 1 ? "star" : "stars"}.</p>
      {track.worlds.map((w) => (
        <section key={w.name} className="plWorld" style={{ ["--wc" as string]: w.c }}>
          <h2 className="plH3">{w.name}</h2>
          {/* One-lesson topics that follow each other share a row; a topic with several lessons gets its name. */}
          {w.topics.map((id) => topicOf(track, id)!).reduce<{ name: string; lessons: Lesson[] }[]>((gs, t) => {
            const last = gs[gs.length - 1];
            if (t.lessons.length === 1 && last && !last.name) last.lessons.push(...t.lessons);
            else gs.push({ name: t.lessons.length > 1 && w.topics.length > 1 ? t.name : "", lessons: [...t.lessons] });
            return gs;
          }, []).map((g) => (
            <div key={g.lessons[0].key} className="plTopic">
              {g.name && <h3 className="plTopicName">{g.name}</h3>}
              <div className="plSkills">{g.lessons.map(tile)}</div>
            </div>
          ))}
        </section>
      ))}
      {lessonSheet}
    </div></main>
  );

  // ------------------------------------------------------------ pets
  if (screen === "pets" && petsOn) {
    const eggs = TRACKS.flatMap((t) => t.lessons).filter((l) => levelOf(lv, l) === 3);
    return (
      <main className="play"><div className="plApp">
        <Top title="My pets" onBack={() => go("home")} />
        <div className="plBuddy plCenterRow"><Pet pet={buddy!} size={110} /><div><b>{buddy!.name}</b> is your buddy.{play.pets.length > 1 && <><br /><span className="plSmall plMuted">Tap another pet to make it your buddy.</span></>}</div></div>
        <div className="plCard">
          <h2 className="plH3">Hatched by mastering a lesson</h2>
          {play.pets.length === 0 && <p className="plMuted">No pets yet. {BUDDY.name} keeps you company until your first one hatches.</p>}
          <div className="plPetGrid">
            {play.pets.map((p) => (
              <PetTile key={p.k} pet={p} isBuddy={buddy!.k === p.k} lesson={nameOf(p.k)}
                onBuddy={() => update({ ...play, buddy: p.k })}
                onName={(name) => update({ ...play, pets: play.pets.map((q) => (q.k === p.k ? { ...q, name } : q)) })} />
            ))}
          </div>
        </div>
        <div className="plCard">
          <h2 className="plH3">Eggs</h2>
          {eggs.length === 0 ? <p className="plMuted">An egg appears when a lesson reaches two stars.</p> : (
            <div className="plPetGrid">
              {eggs.map((l) => { const n = eggProgress(lv.get(l.key)); return (
                <div key={l.key} className="plPetTile"><Egg hue={eggHue(l.key)} cracks={n} /><b>{l.name}</b><span className="plSmall plMuted">{n} of 3 review answers</span></div>
              ); })}
            </div>
          )}
          <p className="plSmall plMuted plGap">An egg hatches when its lesson is still right in reviews on two different days. Pets are never taken away, and there is nothing to buy.</p>
        </div>
      </div></main>
    );
  }

  if (screen === "grownups") return <GrownUps track={track} store={store} play={play} lv={lv} plan={plan} warn={warn} onBack={() => go("home")} update={update} onQuiz={() => setRun({ kind: "quiz" })} />;

  // ------------------------------------------------------------ home
  const placedAt = play.placed[track.id] ?? 0, setPlaced1 = () => update({ ...play, placed: { ...play.placed, [track.id]: 1 } });
  const firstVisit = !placedAt && !today && starCount === 0 && !Object.keys(play.placed).length;
  return (
    <main className="play"><div className="plApp">
      <div className="plTop">
        <span className="plBrand">{track.name} practice</span>
        <span className="plPill" title="Days practised in the last 7">{weekDays} of 7 days</span>
      </div>
      <div className="plTracks" role="group" aria-label="What to practise">
        {TRACKS.map((t) => <button key={t.id} type="button" className="plTrack" aria-pressed={t.id === track.id} title={t.blurb} onClick={() => { setPlaced(null); update({ ...play, track: t.id }); }}>{t.name}</button>)}
      </div>
      {buddy ? (
        <div className="plBuddy"><Pet pet={buddy} size={96} /><div className="plBubble">Hi{hello}! {today ? "Nice work today." : `Ready for today’s ${planSize(plan) >= 9 ? "ten" : "problems"}?`}</div></div>
      ) : <><h1 className="plH1">{track.name} practice</h1><p className="plMuted">Hello{hello}. About {planSize(plan)} questions, picked for you.</p></>}

      {placed && (
        <div className="plCard" role="status">
          <h2 className="plH3">Quiz done. Thank you!</h2>
          <p>{placed.length ? <>You already know a lot about: <b>{placed.map((id) => topicOf(track, id)?.name).join(", ")}</b>. Those lessons start with one star.</> : "Now we know where to start: at the beginning."}</p>
          <button type="button" className="plBtn ghost" onClick={() => setPlaced(null)}>OK</button>
        </div>
      )}

      {firstVisit && !placed && (
        <div className="plCard">
          <h2 className="plH3">Welcome!</h2>
          <label className="plField">What should we call you? <span className="plSmall plMuted">(you can skip this)</span>
            <input className="plText" value={play.name} maxLength={24} autoComplete="off" onChange={(e) => update({ ...play, name: e.target.value })} /></label>
          <p className="plSmall plMuted">The starting quiz asks a few questions from each part of {track.name}, so practice can begin where it should. It takes about 10 minutes and is not graded.</p>
          <div className="plRow plStart">
            <button type="button" className="plBtn primary" onClick={() => setRun({ kind: "quiz" })}>Take the starting quiz →</button>
            <button type="button" className="plBtn" onClick={setPlaced1}>Start from the beginning</button>
          </div>
        </div>
      )}

      <button type="button" className="plToday" onClick={() => start(plan)}>
        <span className="t1"><span>{today ? "Play again" : "Today’s practice"}</span><span className="go">Start →</span></span>
        <span className="t2">{today ? `Done for today: ${plural(today.n, "problem")}. One more round?` : `About ${planSize(plan)} problems, picked just for you.`}</span>
        <span className="focus">{news.map((s) => <span key={s.lesson.key}>{s.lesson.name}</span>)}{extra > 0 && <span>{news.length ? "+ " : ""}{extra} review</span>}</span>
      </button>

      {!placedAt && !firstVisit && !placed && (
        <div className="plCta">
          <span><b>Take the starting quiz</b><br /><span className="plSmall plMuted">About 10 minutes. It finds where to begin.</span></span>
          <span className="plRow plTight"><button type="button" className="plBtn primary" onClick={() => setRun({ kind: "quiz" })}>Start</button><button type="button" className="plBtn ghost" onClick={setPlaced1}>No thanks</button></span>
        </div>
      )}

      <div className="plTiles">
        <button type="button" className="plTile" onClick={() => go("map")}><b>Skill map</b><span>{starCount} {starCount === 1 ? "star" : "stars"} · {mastered} of {LESSONS.length} mastered</span></button>
        {petsOn && <button type="button" className="plTile" onClick={() => go("pets")}><b>My pets</b><span>{play.pets.length} hatched</span></button>}
        <button type="button" className="plTile" onClick={() => go("grownups")}><b>Grown-ups</b><span>Progress and settings</span></button>
      </div>

      <p className="plSmall plMuted plGap">This week</p>
      <div className="plWeek" role="img" aria-label={`Practised on ${weekDays} of the last 7 days`}>
        {week.map((d) => <span key={d.day}><i className={d.stat?.n ? "on" : undefined} />{d.date.toLocaleDateString(undefined, { weekday: "narrow" })}</span>)}
      </div>
      {warn && <p className="plMsg" role="alert">This device could not save (its storage is full or blocked).</p>}
      <p className="plSmall plMuted plCenter plGap"><Link href="/">All tests on saab.org</Link></p>
    </div></main>
  );
}

function LockIcon() {
  return <svg className="plLock" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Locked"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

function PetTile({ pet, lesson, isBuddy, onBuddy, onName }: { pet: PetData; lesson: string; isBuddy: boolean; onBuddy: () => void; onName: (n: string) => void }) {
  const [edit, setEdit] = useState(false), [name, setName] = useState(pet.name);
  const save = () => { const n = name.trim().slice(0, 24); if (n) onName(n); else setName(pet.name); setEdit(false); };
  return (
    <div className={`plPetTile${isBuddy ? " buddy" : ""}`}>
      <button type="button" className="plPetBtn" onClick={onBuddy} aria-pressed={isBuddy} aria-label={`Make ${pet.name} your buddy`}><Pet pet={pet} size={76} /></button>
      {edit ? (
        <form onSubmit={(e) => { e.preventDefault(); save(); }}><input className="plText" value={name} maxLength={24} autoFocus aria-label="Pet's name" onChange={(e) => setName(e.target.value)} onBlur={save} /></form>
      ) : <b>{pet.name}</b>}
      <span className="plSmall plMuted">{lesson}</span>
      {!edit && <button type="button" className="plLink" onClick={() => setEdit(true)}>Rename</button>}
    </div>
  );
}

// ------------------------------------------------------------ grown-ups
const GATE = [[6, 7], [7, 8], [8, 9], [6, 9], [7, 9], [8, 12], [7, 12], [9, 12]];

function GrownUps({ track, store, play, lv, plan, warn, onBack, update, onQuiz }: {
  track: Track; store: Store; play: PlayStore; lv: Levels; plan: Plan; warn: boolean; onBack: () => void; update: (p: PlayStore) => void; onQuiz: () => void;
}) {
  const [ok, setOk] = useState(false), [guess, setGuess] = useState(""), [miss, setMiss] = useState(false);
  const [gate] = useState(() => GATE[Math.floor(Math.random() * GATE.length)]);
  const now = Date.now();
  const tricky = useMemo(() => {
    const by = new Map<string, number>();
    for (const e of loadLog()) if (inTrack(e.ref.t, track) && !e.ok && e.when > now - 30 * 86_400_000) { const k = skillKey(e.ref.t, e.label); by.set(k, (by.get(k) ?? 0) + 1); }
    return [...by].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => [k, nameOf(k) || k, n] as const);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, track]);
  const LESSONS = track.lessons, TOPICS = track.topics, TIPS = track.tips;

  if (!ok) return (
    <main className="play"><div className="plApp">
      <Top title="For grown-ups" onBack={onBack} />
      <form className="plCard plCenter" onSubmit={(e) => { e.preventDefault(); if (Number(guess.trim()) === gate[0] * gate[1]) setOk(true); else { setMiss(true); setGuess(""); } }}>
        <p>This page is for a parent or teacher. To open it, answer:</p>
        <p className="plScore">{gate[0]} × {gate[1]} = ?</p>
        <input className="plText plGate" inputMode="numeric" autoFocus autoComplete="off" aria-label={`${gate[0]} times ${gate[1]}`} value={guess} onChange={(e) => { setGuess(e.target.value); setMiss(false); }} />
        {miss && <p className="plMsg" role="status">Not quite. Try again.</p>}
        <div className="plRow"><button type="submit" className="plBtn primary">Open</button></div>
      </form>
    </div></main>
  );

  const week = lastDays(play, now, 7), fortnight = lastDays(play, now, 14);
  const sum = (f: (d: NonNullable<(typeof week)[number]["stat"]>) => number) => week.reduce((n, d) => n + (d.stat ? f(d.stat) : 0), 0);
  const n7 = sum((d) => d.n), first7 = sum((d) => d.first), mins = Math.round(sum((d) => d.ms) / 60_000);
  const max = Math.max(10, ...fortnight.map((d) => d.stat?.n ?? 0));
  const mastered = LESSONS.filter((l) => levelOf(lv, l) === 4).length;
  const due = dueItems(store, now).filter((it) => inTrack(it.t, track)).length, queued = store.items.filter((it) => inTrack(it.t, track)).length;
  const news = plan.slots.filter((s) => s.kind === "new");
  const prefs = (p: Partial<PlayStore["prefs"]>) => update({ ...play, prefs: { ...play.prefs, ...p } });

  return (
    <main className="play"><div className="plApp">
      <Top title={`For grown-ups · ${track.name}`} onBack={onBack} />
      <div className="plStats">
        <div><b>{week.filter((d) => d.stat?.n).length} of 7</b><span>days practised this week</span></div>
        <div><b>{mins}</b><span>minutes this week</span></div>
        <div><b>{n7}</b><span>problems this week</span></div>
        <div><b>{n7 ? `${Math.round((first7 / n7) * 100)}%` : "–"}</b><span>right on the first try</span></div>
        <div><b>{mastered} of {LESSONS.length}</b><span>lessons mastered</span></div>
      </div>

      <div className="plCard">
        <h2 className="plH3">Last 14 days</h2>
        <div className="plDays">
          {fortnight.map((d) => { const s = d.stat; return (
            <div key={d.day} title={`${d.date.toLocaleDateString()}: ${s ? `${plural(s.n, "problem")}, ${s.first} right on the first try` : "no practice"}`}>
              <div className="bar" style={{ height: `${((s?.n ?? 0) / max) * 100}%` }}><i style={{ height: `${s?.n ? (s.first / s.n) * 100 : 0}%` }} /></div>
              <span>{d.date.toLocaleDateString(undefined, { weekday: "narrow" })}</span>
            </div>
          ); })}
        </div>
        <p className="plSmall plMuted plGap">Bar height is problems answered; the green part is the share right on the first try. Ten to fifteen minutes on most days is plenty.</p>
      </div>

      <div className="plCard">
        <h2 className="plH3">Working on now</h2>
        {news.length === 0 && <p className="plMuted">Every lesson has at least one star. Sessions now keep them fresh.</p>}
        {news.map((s) => (
          <div key={s.lesson.key} className="plFocusItem">
            <b>{s.lesson.name}</b> <span className="plSmall plMuted">{s.lesson.topic} · {LEVEL_NAMES[levelOf(lv, s.lesson)]}</span>
            {s.lesson.objective && <p className="plSmall">{s.lesson.objective}</p>}
            {TIPS[s.lesson.t] && <p><b>Try at home:</b> {TIPS[s.lesson.t]}</p>}
          </div>
        ))}
      </div>

      <div className="plCard">
        <h2 className="plH3">Missed most often <span className="plSmall plMuted">in the last 30 days</span></h2>
        {tricky.length ? tricky.map(([k, label, n]) => <span key={k} className="plChip">{label} <b>×{n}</b></span>) : <p className="plMuted">Nothing missed yet.</p>}
        <p className="plSmall plMuted plGap">{queued ? `${plural(queued, "missed problem")} ${queued === 1 ? "is" : "are"} in review${due ? `, ${due} due now` : ""}.` : "No problems are waiting for review."} A missed problem comes back a few questions later with new numbers, then on later days until it is answered right.
          {" "}<Link href="/progress/log">See every problem answered</Link>.</p>
      </div>

      <div className="plCard">
        <h2 className="plH3">All lessons</h2>
        {TOPICS.map((t) => {
          const done = t.lessons.filter((l) => levelOf(lv, l) >= 2).length;
          return (
            <details key={t.t} className="plTopicRows">
              <summary><span>{t.name}</span><span className="plSmall plMuted">{done} of {t.lessons.length} with a star</span></summary>
              <div className="plTbl"><table>
                <thead><tr><th>Lesson</th><th>Level</th><th>Right</th><th>Last practised</th></tr></thead>
                <tbody>{t.lessons.map((l) => { const s = lv.get(l.key), level = levelOf(lv, l); return (
                  <tr key={l.key}><td>{l.name}</td><td className="plNoWrap"><Stars n={stars(level)} label={starLabel(level)} size={15} /> <span className="plSmall plMuted">{LEVEL_NAMES[level]}</span></td>
                    <td>{s?.seen ? `${Math.round(s.right * 10) / 10} of ${s.seen}` : "–"}</td><td>{s?.seen ? new Date(s.last).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "–"}</td></tr>
                ); })}</tbody>
              </table></div>
            </details>
          );
        })}
        <p className="plSmall plMuted plGap">These are the site’s usual levels: one star is Familiar, two Proficient, three Mastered. <Link href="/progress">Progress page</Link> · <Link href="/progress/report">printable report</Link></p>
      </div>

      <div className="plCard plSet">
        <h2 className="plH3">Settings</h2>
        <label className="plField">Practising
          <select className="plText" value={track.id} onChange={(e) => update({ ...play, track: e.target.value })}>
            {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.name}: {t.blurb}</option>)}
          </select></label>
        <label className="plField">Child’s name <input className="plText" value={play.name} maxLength={24} autoComplete="off" onChange={(e) => update({ ...play, name: e.target.value })} /></label>
        <label className="plField">Problems in a session
          <select className="plText" value={play.prefs.target} onChange={(e) => prefs({ target: Number(e.target.value) })}>
            {TARGETS.map((n) => <option key={n} value={n}>About {n}</option>)}
          </select></label>
        <label className="plField">The class is working on
          <select className="plText" value={inTrack(play.prefs.focus, track) ? play.prefs.focus : ""} onChange={(e) => prefs({ focus: e.target.value })}>
            <option value="">Follow the usual order</option>
            {TOPICS.map((t) => <option key={t.t} value={t.t}>{t.name}</option>)}
          </select></label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.aloud} onChange={(e) => prefs({ aloud: e.target.checked })} /> Read every question aloud</label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.unlock} onChange={(e) => prefs({ unlock: e.target.checked })} /> Unlock every lesson on the map</label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.pets} onChange={(e) => prefs({ pets: e.target.checked })} /> Show pets and the buddy</label>
        <div className="plRow plStart">
          <button type="button" className="plBtn" onClick={onQuiz}>{(play.placed[track.id] ?? 0) > 1 ? "Redo the starting quiz" : "Take the starting quiz"}</button>
          <Link className="plBtn" href="/progress">Back up or restore</Link>
        </div>
        <p className="plSmall plMuted">The quiz can only raise a lesson to one star; it never lowers anything. No account: everything is kept in this browser on this device, and the backup on the Progress page includes it.</p>
        {warn && <p className="plMsg" role="alert">This device could not save a change (its storage is full or blocked).</p>}
        <hr className="plHr" />
        <div className="plRow plStart"><button type="button" className="plBtn" onClick={() => { if (window.confirm("Turn daily practice off on this device? Nothing is erased, and it can be turned back on from this page's address.")) update({ ...play, off: true }); }}>Turn daily practice off on this device</button></div>
        <p className="plSmall plMuted">The ordinary Grade 3 tests stay where they were, with the same levels.</p>
      </div>
    </div></main>
  );
}
