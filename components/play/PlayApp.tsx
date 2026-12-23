"use client";
// /play: Grade 3 daily practice (docs/PLAY.md). One button starts a session the site picks
// (lib/play.ts); the skill map, pets and the grown-ups page are views of the same local record.
// Nothing here has its own scoring: levels and the review queue are lib/learning.ts's.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "@/components/Link";
import { PLAY } from "@/lib/features";
import { LEVELS as LEVEL_NAMES, dayKey, dueItems, loadLearning, skillKey, toMastered, type Store } from "@/lib/learning";
import { loadLog } from "@/lib/problemlog";
import { TARGETS, TRACKS, before, eggProgress, inTrack, isOpen, lastDays, lessonByKey, lessonPlan, levelOf, levelsOf, loadPlay, planSession, planSize, savePlay, stars, syncPets, topicOf, totalStars, trackOf,
  type Lesson, type Levels, type Pet as PetData, type Plan, type PlayStore, type Track } from "@/lib/play";
import { useT, type T } from "@/lib/lang";
import { BUDDY, Egg, Pet, Stars, petTitle } from "./Pet";
import { Quiz, Session, type Summary } from "./Session";

type Screen = "home" | "map" | "pets" | "grownups";
const SCREENS: Screen[] = ["home", "map", "pets", "grownups"];
const fromHash = (): Screen => { const h = window.location.hash.slice(1) as Screen; return SCREENS.includes(h) ? h : "home"; };
const starLabel = (t: T["t"], level: number) => t("{n} of 3 stars ({level})", { n: stars(level), level: t(LEVEL_NAMES[level]) });
/** The locale for dates: the page's language, with the digits 0–9 in Arabic. */
const localeOf = (lang: T["lang"]) => (lang === "en" ? undefined : lang === "ar" ? "ar-u-nu-latn" : lang);
const nameOf = (key: string) => lessonByKey(key)?.name ?? "";
const eggHue = (key: string) => (key.length * 47) % 360;

function Top({ title, onBack }: { title: string; onBack: () => void }) {
  const { t } = useT();
  return (
    <div className="plTop">
      <button type="button" className="plIcon" onClick={onBack} aria-label={t("Back")}>←</button>
      <h1 className="plH2">{title}</h1>
      <span className="plSpacer" />
    </div>
  );
}

export default function PlayApp() {
  const { t, tx, lang } = useT();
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
    if (want && TRACKS.some((tr) => tr.id === want)) {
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

  if (!PLAY) return <main className="wrap wrapNarrow"><h1>{t("Daily practice")}</h1><p>{t("This page is not available right now.")} <Link href="/">{t("All tests")}</Link></p></main>;
  if (!store || !play || !plan) return <main className="play"><div className="plApp" /></main>;
  if (play.off) return (
    <main className="play"><div className="plApp"><div className="plCard plCenter">
      <h1 className="plH2">{t("Daily practice is turned off on this device")}</h1>
      <p className="plMuted">{t("Nothing was erased: levels, stars and pets are still here.")}</p>
      <div className="plRow"><button type="button" className="plBtn primary" onClick={() => update({ ...play, off: false })}>{t("Turn it back on")}</button><Link className="plBtn" href="/">{t("All tests")}</Link></div>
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
  const loc = localeOf(lang);

  // ------------------------------------------------------------ results
  if (summary) {
    const pct = summary.total ? summary.first / summary.total : 0;
    const head = summary.partial ? t("Stopped early") : pct >= 0.9 ? t("Amazing!") : pct >= 0.7 ? t("Great work!") : pct >= 0.5 ? t("Nice effort!") : t("You are growing your brain!");
    const eggs = summary.changes.filter((c) => c.to === 3 && c.from < 3);
    return (
      <main className="play"><div className="plApp">
        <div className="plCenter plResultHead">
          {buddy && <Pet pet={buddy} size={96} />}
          <h1 className="plH1">{head}</h1>
          <p className="plScore">{summary.first} <span>{t("of {total} right on the first try", { total: summary.total })}</span></p>
          {summary.second > 0 && <p className="plMuted">{t("{n} more right after a hint.", { n: summary.second })}</p>}
        </div>
        {petsOn && summary.hatched.map((p) => (
          <div key={p.k} className="plCard plCenter plHatch">
            <Pet pet={p} size={120} />
            <h2 className="plH2">{t("A new pet hatched: {pet}!", { pet: petTitle(t, p) })}</h2>
            <p className="plMuted">{t("For mastering {lesson}.", { lesson: t(nameOf(p.k)) })}</p>
          </div>
        ))}
        {petsOn && eggs.map((c) => (
          <div key={skillKey(c.t, c.label)} className="plCard plCenter">
            <Egg hue={eggHue(skillKey(c.t, c.label))} />
            <h2 className="plH3">{t("Two stars in {lesson}. An egg appeared!", { lesson: t(nameOf(skillKey(c.t, c.label)) || c.label || c.title) })}</h2>
            <p className="plMuted plSmall">{t("It hatches when you get review questions on it right on two different days.")}</p>
          </div>
        ))}
        {summary.rows.length > 0 && (
          <div className="plCard">
            <h2 className="plH3">{t("What changed")}</h2>
            {summary.rows.map((r) => {
              const l = lessonByKey(r.key), level = l ? levelOf(lv, l) : 0;
              const ch = summary.changes.find((c) => skillKey(c.t, c.label) === r.key);
              return (
                <div key={r.key} className="plRs">
                  <span><b>{t(r.name)}</b><br /><span className="plSmall plMuted">{t("{first} of {n} right on the first try", { first: r.first, n: r.n })}</span></span>
                  <span className="plNoWrap"><Stars n={stars(level)} label={starLabel(t, level)} />{ch && ch.to > ch.from && <span className="plUp"> {t("NEW!")}</span>}</span>
                </div>
              );
            })}
          </div>
        )}
        <div className="plCard">
          <h2 className="plH3">{t("What happens next")}</h2>
          <p>{summary.queued ? tx("{back}, then after 3, 7, 16 and 35 days, with new numbers.", { back: <b>{summary.queued === 1 ? t("1 missed problem comes back tomorrow") : t("{n} missed problems come back tomorrow", { n: summary.queued })}</b> }) : t("Nothing new goes into review.")}
            {summary.retired > 0 && <>{" "}{summary.retired === 1 ? t("1 problem passed every review and left the list.") : t("{n} problems passed every review and left the list.", { n: summary.retired })}</>}</p>
          <p className="plSmall plMuted">{t("One star: most of a lesson right. Two stars: all of it right. Three stars: still right in reviews on two different days.")}</p>
          {summary.partial && <p className="plSmall plMuted">{t("Fewer than half the problems were answered, so no stars changed this time.")}</p>}
          {warn && <p className="plMsg" role="alert">{t("This device could not save the result (its storage is full or blocked).")}</p>}
        </div>
        <div className="plRow plEnd">
          <button type="button" className="plBtn" onClick={() => { setSummary(null); go("home"); }}>{t("Home")}</button>
          <button type="button" className="plBtn primary" onClick={() => start(plan)}>{t("Play again →")}</button>
        </div>
      </div></main>
    );
  }

  // ------------------------------------------------------------ the skill map
  const tile = (l: Lesson) => {
    const level = levelOf(lv, l), open = isOpen(l, lv, play.prefs.unlock), next = nextKeys.has(l.key), due = dueKeys.has(l.key);
    return (
      <button key={l.key} type="button" className={`plSk${next ? " next" : ""}${open ? "" : " locked"}`} onClick={() => setSheet(l)}>
        {next ? <span className="plBadge">{t("NEXT")}</span> : due ? <span className="plBadge due">{t("REVIEW DUE")}</span> : null}
        <span className="plSkName">{!open && <LockIcon />}{t(l.name)}</span>
        <Stars n={stars(level)} label={open ? starLabel(t, level) : t("Locked")} />
      </button>
    );
  };
  const lessonSheet = sheet && (() => {
    const level = levelOf(lv, sheet), open = isOpen(sheet, lv, play.prefs.unlock), prev = before(sheet), sk = lv.get(sheet.key);
    const third = sk ? `${toMastered(sk).replace(" for Mastered", " for the third star")}.` : "";
    return (
      <div className="plSheetBg" onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
        <div className="plSheet" role="dialog" aria-modal="true" aria-label={t(sheet.name)}>
          <h2 className="plH2">{!open && <LockIcon />}{t(sheet.name)}</h2>
          <p className="plSmall plMuted">{t(sheet.topic)}</p>
          {open ? (<>
            <p><Stars n={stars(level)} label={starLabel(t, level)} size={24} /></p>
            {sheet.objective && <p className="plSmall">{t(sheet.objective)}</p>}
            {level === 3 && sk && <p className="plSmall plMuted">{t(third)}</p>}
            <button type="button" className="plBtn primary big" autoFocus onClick={() => start(lessonPlan(sheet))}>{t("Practise this lesson")}</button>
            {sheet.t === "grade3-2020a-4" && !sheet.challenge && (level >= 3
              ? <Link className="plBtn" href="/test/arithmattack">{t("Speed round")} <span className="plSmall plMuted">{t("(timed; never changes a star)")}</span></Link>
              : <p className="plSmall plMuted">{t("The timed speed round opens at two stars. It never changes a star.")}</p>)}
          </>) : <p>{tx("Get a star in {lesson} first.", { lesson: <b>{t(prev?.name ?? "")}</b> })}</p>}
          <button type="button" className="plBtn ghost" onClick={() => setSheet(null)}>{t("Close")}</button>
        </div>
      </div>
    );
  })();

  if (screen === "map") return (
    <main className="play"><div className="plApp">
      <Top title={t("Skill map")} onBack={() => go("home")} />
      <p className="plMuted plCenter">{petsOn ? t("Get three stars on a lesson to hatch a pet.") : t("Tap a lesson to practise it.")} {starCount === 1 ? tx("You have {n} star.", { n: <b>{starCount}</b> }) : tx("You have {n} stars.", { n: <b>{starCount}</b> })}</p>
      {track.worlds.map((w) => (
        <section key={w.name} className="plWorld" style={{ ["--wc" as string]: w.c }}>
          <h2 className="plH3">{t(w.name)}</h2>
          {/* One-lesson topics that follow each other share a row; a topic with several lessons gets its name. */}
          {w.topics.map((id) => topicOf(track, id)!).reduce<{ name: string; lessons: Lesson[] }[]>((gs, tp) => {
            const last = gs[gs.length - 1];
            if (tp.lessons.length === 1 && last && !last.name) last.lessons.push(...tp.lessons);
            else gs.push({ name: tp.lessons.length > 1 && w.topics.length > 1 ? tp.name : "", lessons: [...tp.lessons] });
            return gs;
          }, []).map((g) => (
            <div key={g.lessons[0].key} className="plTopic">
              {g.name && <h3 className="plTopicName">{t(g.name)}</h3>}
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
    const eggs = TRACKS.flatMap((tr) => tr.lessons).filter((l) => levelOf(lv, l) === 3);
    return (
      <main className="play"><div className="plApp">
        <Top title={t("My pets")} onBack={() => go("home")} />
        <div className="plBuddy plCenterRow"><Pet pet={buddy!} size={110} /><div>{tx("{name} is your buddy.", { name: <b>{buddy!.name}</b> })}{play.pets.length > 1 && <><br /><span className="plSmall plMuted">{t("Tap another pet to make it your buddy.")}</span></>}</div></div>
        <div className="plCard">
          <h2 className="plH3">{t("Hatched by mastering a lesson")}</h2>
          {play.pets.length === 0 && <p className="plMuted">{t("No pets yet. {name} keeps you company until your first one hatches.", { name: BUDDY.name })}</p>}
          <div className="plPetGrid">
            {play.pets.map((p) => (
              <PetTile key={p.k} pet={p} isBuddy={buddy!.k === p.k} lesson={t(nameOf(p.k))}
                onBuddy={() => update({ ...play, buddy: p.k })}
                onName={(name) => update({ ...play, pets: play.pets.map((q) => (q.k === p.k ? { ...q, name } : q)) })} />
            ))}
          </div>
        </div>
        <div className="plCard">
          <h2 className="plH3">{t("Eggs")}</h2>
          {eggs.length === 0 ? <p className="plMuted">{t("An egg appears when a lesson reaches two stars.")}</p> : (
            <div className="plPetGrid">
              {eggs.map((l) => { const n = eggProgress(lv.get(l.key)); return (
                <div key={l.key} className="plPetTile"><Egg hue={eggHue(l.key)} cracks={n} /><b>{t(l.name)}</b><span className="plSmall plMuted">{t("{n} of 3 review answers", { n })}</span></div>
              ); })}
            </div>
          )}
          <p className="plSmall plMuted plGap">{t("An egg hatches when its lesson is still right in reviews on two different days. Pets are never taken away, and there is nothing to buy.")}</p>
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
        <span className="plBrand">{t("{track} practice", { track: t(track.name) })}</span>
        <span className="plPill" title={t("Days practised in the last 7")}>{t("{n} of 7 days", { n: weekDays })}</span>
      </div>
      <div className="plTracks" role="group" aria-label={t("What to practise")}>
        {TRACKS.map((tr) => <button key={tr.id} type="button" className="plTrack" aria-pressed={tr.id === track.id} title={t(tr.blurb)} onClick={() => { setPlaced(null); update({ ...play, track: tr.id }); }}>{t(tr.name)}</button>)}
      </div>
      {buddy ? (
        <div className="plBuddy"><Pet pet={buddy} size={96} /><div className="plBubble">{play.name ? t("Hi, {name}!", { name: play.name }) : t("Hi!")} {today ? t("Nice work today.") : planSize(plan) >= 9 ? t("Ready for today’s ten?") : t("Ready for today’s problems?")}</div></div>
      ) : <><h1 className="plH1">{t("{track} practice", { track: t(track.name) })}</h1><p className="plMuted">{play.name ? t("Hello, {name}.", { name: play.name }) : t("Hello.")} {t("About {n} questions, picked for you.", { n: planSize(plan) })}</p></>}

      {placed && (
        <div className="plCard" role="status">
          <h2 className="plH3">{t("Quiz done. Thank you!")}</h2>
          <p>{placed.length ? tx("You already know a lot about: {topics}. Those lessons start with one star.", { topics: <b>{placed.map((id) => t(topicOf(track, id)?.name ?? "")).join(", ")}</b> }) : t("Now we know where to start: at the beginning.")}</p>
          <button type="button" className="plBtn ghost" onClick={() => setPlaced(null)}>{t("OK")}</button>
        </div>
      )}

      {firstVisit && !placed && (
        <div className="plCard">
          <h2 className="plH3">{t("Welcome!")}</h2>
          <label className="plField">{t("What should we call you?")} <span className="plSmall plMuted">{t("(you can skip this)")}</span>
            <input className="plText" value={play.name} maxLength={24} autoComplete="off" onChange={(e) => update({ ...play, name: e.target.value })} /></label>
          <p className="plSmall plMuted">{t("The starting quiz asks a few questions from each part of {track}, so practice can begin where it should. It takes about 10 minutes and is not graded.", { track: t(track.name) })}</p>
          <div className="plRow plStart">
            <button type="button" className="plBtn primary" onClick={() => setRun({ kind: "quiz" })}>{t("Take the starting quiz →")}</button>
            <button type="button" className="plBtn" onClick={setPlaced1}>{t("Start from the beginning")}</button>
          </div>
        </div>
      )}

      <button type="button" className="plToday" onClick={() => start(plan)}>
        <span className="t1"><span>{today ? t("Play again") : t("Today’s practice")}</span><span className="go">{t("Start →")}</span></span>
        <span className="t2">{today ? (today.n === 1 ? t("Done for today: 1 problem. One more round?") : t("Done for today: {n} problems. One more round?", { n: today.n })) : t("About {n} problems, picked just for you.", { n: planSize(plan) })}</span>
        <span className="focus">{news.map((s) => <span key={s.lesson.key}>{t(s.lesson.name)}</span>)}{extra > 0 && <span>{news.length ? t("+ {n} review", { n: extra }) : t("{n} review", { n: extra })}</span>}</span>
      </button>

      {!placedAt && !firstVisit && !placed && (
        <div className="plCta">
          <span><b>{t("Take the starting quiz")}</b><br /><span className="plSmall plMuted">{t("About 10 minutes. It finds where to begin.")}</span></span>
          <span className="plRow plTight"><button type="button" className="plBtn primary" onClick={() => setRun({ kind: "quiz" })}>{t("Start")}</button><button type="button" className="plBtn ghost" onClick={setPlaced1}>{t("No thanks")}</button></span>
        </div>
      )}

      <div className="plTiles">
        <button type="button" className="plTile" onClick={() => go("map")}><b>{t("Skill map")}</b><span>{starCount === 1 ? t("{stars} star · {mastered} of {n} mastered", { stars: starCount, mastered, n: LESSONS.length }) : t("{stars} stars · {mastered} of {n} mastered", { stars: starCount, mastered, n: LESSONS.length })}</span></button>
        {petsOn && <button type="button" className="plTile" onClick={() => go("pets")}><b>{t("My pets")}</b><span>{t("{n} hatched", { n: play.pets.length })}</span></button>}
        <button type="button" className="plTile" onClick={() => go("grownups")}><b>{t("Grown-ups")}</b><span>{t("Progress and settings")}</span></button>
      </div>

      <p className="plSmall plMuted plGap">{t("This week")}</p>
      <div className="plWeek" role="img" aria-label={t("Practised on {n} of the last 7 days", { n: weekDays })}>
        {week.map((d) => <span key={d.day}><i className={d.stat?.n ? "on" : undefined} />{d.date.toLocaleDateString(loc, { weekday: "narrow" })}</span>)}
      </div>
      {warn && <p className="plMsg" role="alert">{t("This device could not save (its storage is full or blocked).")}</p>}
      <p className="plSmall plMuted plCenter plGap"><Link href="/">{t("All tests on saab.org")}</Link></p>
    </div></main>
  );
}

function LockIcon() {
  const { t } = useT();
  return <svg className="plLock" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={t("Locked")}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
}

function PetTile({ pet, lesson, isBuddy, onBuddy, onName }: { pet: PetData; lesson: string; isBuddy: boolean; onBuddy: () => void; onName: (n: string) => void }) {
  const { t } = useT();
  const [edit, setEdit] = useState(false), [name, setName] = useState(pet.name);
  const save = () => { const n = name.trim().slice(0, 24); if (n) onName(n); else setName(pet.name); setEdit(false); };
  return (
    <div className={`plPetTile${isBuddy ? " buddy" : ""}`}>
      <button type="button" className="plPetBtn" onClick={onBuddy} aria-pressed={isBuddy} aria-label={t("Make {name} your buddy", { name: pet.name })}><Pet pet={pet} size={76} /></button>
      {edit ? (
        <form onSubmit={(e) => { e.preventDefault(); save(); }}><input className="plText" value={name} maxLength={24} autoFocus aria-label={t("Pet's name")} onChange={(e) => setName(e.target.value)} onBlur={save} /></form>
      ) : <b>{pet.name}</b>}
      <span className="plSmall plMuted">{lesson}</span>
      {!edit && <button type="button" className="plLink" onClick={() => setEdit(true)}>{t("Rename")}</button>}
    </div>
  );
}

// ------------------------------------------------------------ grown-ups
const GATE = [[6, 7], [7, 8], [8, 9], [6, 9], [7, 9], [8, 12], [7, 12], [9, 12]];

function GrownUps({ track, store, play, lv, plan, warn, onBack, update, onQuiz }: {
  track: Track; store: Store; play: PlayStore; lv: Levels; plan: Plan; warn: boolean; onBack: () => void; update: (p: PlayStore) => void; onQuiz: () => void;
}) {
  const { t, lang } = useT(), loc = localeOf(lang);
  const [ok, setOk] = useState(false), [guess, setGuess] = useState(""), [miss, setMiss] = useState(false);
  const [gate] = useState(() => GATE[Math.floor(Math.random() * GATE.length)]);
  const now = Date.now();
  const tricky = useMemo(() => {
    const by = new Map<string, number>();
    for (const e of loadLog()) if (inTrack(e.ref.t, track) && !e.ok && e.when > now - 30 * 86_400_000) { const k = skillKey(e.ref.t, e.label); by.set(k, (by.get(k) ?? 0) + 1); }
    return [...by].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => [k, nameOf(k), n] as const);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, track]);
  const LESSONS = track.lessons, TOPICS = track.topics, TIPS = track.tips;

  if (!ok) return (
    <main className="play"><div className="plApp">
      <Top title={t("For grown-ups")} onBack={onBack} />
      <form className="plCard plCenter" onSubmit={(e) => { e.preventDefault(); if (Number(guess.trim()) === gate[0] * gate[1]) setOk(true); else { setMiss(true); setGuess(""); } }}>
        <p>{t("This page is for a parent or teacher. To open it, answer:")}</p>
        <p className="plScore">{gate[0]} × {gate[1]} = ?</p>
        <input className="plText plGate" inputMode="numeric" autoFocus autoComplete="off" aria-label={t("{a} times {b}", { a: gate[0], b: gate[1] })} value={guess} onChange={(e) => { setGuess(e.target.value); setMiss(false); }} />
        {miss && <p className="plMsg" role="status">{t("Not quite. Try again.")}</p>}
        <div className="plRow"><button type="submit" className="plBtn primary">{t("Open")}</button></div>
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
      <Top title={t("For grown-ups · {track}", { track: t(track.name) })} onBack={onBack} />
      <div className="plStats">
        <div><b>{t("{a} of {b}", { a: week.filter((d) => d.stat?.n).length, b: 7 })}</b><span>{t("days practised this week")}</span></div>
        <div><b>{mins}</b><span>{t("minutes this week")}</span></div>
        <div><b>{n7}</b><span>{t("problems this week")}</span></div>
        <div><b>{n7 ? `${Math.round((first7 / n7) * 100)}%` : "–"}</b><span>{t("right on the first try")}</span></div>
        <div><b>{t("{a} of {b}", { a: mastered, b: LESSONS.length })}</b><span>{t("lessons mastered")}</span></div>
      </div>

      <div className="plCard">
        <h2 className="plH3">{t("Last 14 days")}</h2>
        <div className="plDays">
          {fortnight.map((d) => { const s = d.stat, date = d.date.toLocaleDateString(loc); return (
            <div key={d.day} title={s ? (s.n === 1 ? t("{date}: 1 problem, {first} right on the first try", { date, first: s.first }) : t("{date}: {n} problems, {first} right on the first try", { date, n: s.n, first: s.first })) : t("{date}: no practice", { date })}>
              <div className="bar" style={{ height: `${((s?.n ?? 0) / max) * 100}%` }}><i style={{ height: `${s?.n ? (s.first / s.n) * 100 : 0}%` }} /></div>
              <span>{d.date.toLocaleDateString(loc, { weekday: "narrow" })}</span>
            </div>
          ); })}
        </div>
        <p className="plSmall plMuted plGap">{t("Bar height is problems answered; the green part is the share right on the first try. Ten to fifteen minutes on most days is plenty.")}</p>
      </div>

      <div className="plCard">
        <h2 className="plH3">{t("Working on now")}</h2>
        {news.length === 0 && <p className="plMuted">{t("Every lesson has at least one star. Sessions now keep them fresh.")}</p>}
        {news.map((s) => (
          <div key={s.lesson.key} className="plFocusItem">
            <b>{t(s.lesson.name)}</b> <span className="plSmall plMuted">{t(s.lesson.topic)} · {t(LEVEL_NAMES[levelOf(lv, s.lesson)])}</span>
            {s.lesson.objective && <p className="plSmall">{t(s.lesson.objective)}</p>}
            {TIPS[s.lesson.t] && <p><b>{t("Try at home:")}</b> {t(TIPS[s.lesson.t])}</p>}
          </div>
        ))}
      </div>

      <div className="plCard">
        <h2 className="plH3">{t("Missed most often")} <span className="plSmall plMuted">{t("in the last 30 days")}</span></h2>
        {tricky.length ? tricky.map(([k, label, n]) => <span key={k} className="plChip">{label ? t(label) : k} <b>×{n}</b></span>) : <p className="plMuted">{t("Nothing missed yet.")}</p>}
        <p className="plSmall plMuted plGap">{queued
          ? (queued === 1
            ? (due ? t("1 missed problem is in review, {due} due now.", { due }) : t("1 missed problem is in review."))
            : (due ? t("{n} missed problems are in review, {due} due now.", { n: queued, due }) : t("{n} missed problems are in review.", { n: queued })))
          : t("No problems are waiting for review.")} {t("A missed problem comes back a few questions later with new numbers, then on later days until it is answered right.")}
          {" "}<Link href="/progress/log">{t("See every problem answered")}</Link>.</p>
      </div>

      <div className="plCard">
        <h2 className="plH3">{t("All lessons")}</h2>
        {TOPICS.map((tp) => {
          const done = tp.lessons.filter((l) => levelOf(lv, l) >= 2).length;
          return (
            <details key={tp.t} className="plTopicRows">
              <summary><span>{t(tp.name)}</span><span className="plSmall plMuted">{t("{done} of {n} with a star", { done, n: tp.lessons.length })}</span></summary>
              <div className="plTbl"><table>
                <thead><tr><th>{t("Lesson")}</th><th>{t("Level")}</th><th>{t("Right")}</th><th>{t("Last practised")}</th></tr></thead>
                <tbody>{tp.lessons.map((l) => { const s = lv.get(l.key), level = levelOf(lv, l); return (
                  <tr key={l.key}><td>{t(l.name)}</td><td className="plNoWrap"><Stars n={stars(level)} label={starLabel(t, level)} size={15} /> <span className="plSmall plMuted">{t(LEVEL_NAMES[level])}</span></td>
                    <td>{s?.seen ? t("{a} of {b}", { a: Math.round(s.right * 10) / 10, b: s.seen }) : "–"}</td><td>{s?.seen ? new Date(s.last).toLocaleDateString(loc, { month: "short", day: "numeric" }) : "–"}</td></tr>
                ); })}</tbody>
              </table></div>
            </details>
          );
        })}
        <p className="plSmall plMuted plGap">{t("These are the site’s usual levels: one star is Familiar, two Proficient, three Mastered.")} <Link href="/progress">{t("Progress page")}</Link> · <Link href="/progress/report">{t("printable report")}</Link></p>
      </div>

      <div className="plCard plSet">
        <h2 className="plH3">{t("Settings")}</h2>
        <label className="plField">{t("Practising")}
          <select className="plText" value={track.id} onChange={(e) => update({ ...play, track: e.target.value })}>
            {TRACKS.map((tr) => <option key={tr.id} value={tr.id}>{t(tr.name)}: {t(tr.blurb)}</option>)}
          </select></label>
        <label className="plField">{t("Child’s name")} <input className="plText" value={play.name} maxLength={24} autoComplete="off" onChange={(e) => update({ ...play, name: e.target.value })} /></label>
        <label className="plField">{t("Problems in a session")}
          <select className="plText" value={play.prefs.target} onChange={(e) => prefs({ target: Number(e.target.value) })}>
            {TARGETS.map((n) => <option key={n} value={n}>{t("About {n}", { n })}</option>)}
          </select></label>
        <label className="plField">{t("The class is working on")}
          <select className="plText" value={inTrack(play.prefs.focus, track) ? play.prefs.focus : ""} onChange={(e) => prefs({ focus: e.target.value })}>
            <option value="">{t("Follow the usual order")}</option>
            {TOPICS.map((tp) => <option key={tp.t} value={tp.t}>{t(tp.name)}</option>)}
          </select></label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.aloud} onChange={(e) => prefs({ aloud: e.target.checked })} /> {t("Read every question aloud")}</label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.unlock} onChange={(e) => prefs({ unlock: e.target.checked })} /> {t("Unlock every lesson on the map")}</label>
        <label className="plCheck"><input type="checkbox" checked={play.prefs.pets} onChange={(e) => prefs({ pets: e.target.checked })} /> {t("Show pets and the buddy")}</label>
        <div className="plRow plStart">
          <button type="button" className="plBtn" onClick={onQuiz}>{(play.placed[track.id] ?? 0) > 1 ? t("Redo the starting quiz") : t("Take the starting quiz")}</button>
          <Link className="plBtn" href="/progress">{t("Back up or restore")}</Link>
        </div>
        <p className="plSmall plMuted">{t("The quiz can only raise a lesson to one star; it never lowers anything. No account: everything is kept in this browser on this device, and the backup on the Progress page includes it.")}</p>
        {warn && <p className="plMsg" role="alert">{t("This device could not save a change (its storage is full or blocked).")}</p>}
        <hr className="plHr" />
        <div className="plRow plStart"><button type="button" className="plBtn" onClick={() => { if (window.confirm(t("Turn daily practice off on this device? Nothing is erased, and it can be turned back on from this page's address."))) update({ ...play, off: true }); }}>{t("Turn daily practice off on this device")}</button></div>
        <p className="plSmall plMuted">{t("The ordinary Grade 3 tests stay where they were, with the same levels.")}</p>
      </div>
    </div></main>
  );
}
