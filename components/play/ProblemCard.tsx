"use client";
// One problem of a /play session, child-sized: big choices (a tap answers), a number pad for
// number answers, read aloud, and help in two steps. A first miss gets a hint and another try
// (never the answer); a second miss gets the answer and the worked solution. Scoring is the
// site's: right first time 1, right on the second try a half, otherwise 0.
// In the starting quiz (`quiz`) there is one try, no feedback, and "I don't know yet".
import { useEffect, useRef, useState } from "react";
import type { Problem } from "@/lib/problem";
import { answered, grade, repeatsAnswer, rightAnswer, type Given } from "@/lib/grade";
import { choiceWhy, diagnose, unreadable } from "@/lib/answerecho";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";
import AnswerPicture from "@/components/AnswerPicture";
import { useT, type T } from "@/lib/lang";

export interface CardResult { score: number; first: boolean; ok: boolean }

// Imported problems (lib/legacy.ts) keep their one right answer as text. When that text is a
// number the pad can type it; when it is "y" or "n" the child gets Yes and No buttons instead.
const digitsOnly = (p: Problem) => !!p.accept?.length && p.accept.every((a) => /^[\d\s.,/:-]+$/.test(a));
const yesNo = (p: Problem) => !p.choices && !p.fields && p.accept?.length === 1 && /^[yn]$/i.test(p.accept[0].trim());

/** Answers the pad can type in full: numbers, and the few typed formats made of digits and one symbol. */
const padOnly = (p: Problem) => {
  if (p.choices || p.board || p.plot || p.line) return false;
  if (p.fields || p.answer !== undefined || digitsOnly(p)) return true;
  const ph = p.placeholder ?? "";
  return !!p.check && /[\d:/]/.test(ph) && !/[ap]\.m|[<=>]/.test(ph);
};
/** The symbol keys a problem's pad needs, from its placeholder (the kind of answer, never its value). */
export function padKeys(p: Problem): string[] {
  const ph = p.fields ? "" : p.placeholder ?? "";
  // An imported number answer says nothing about its format: offer the point, and a colon for times.
  if (!p.fields && p.answer === undefined && digitsOnly(p) && !/\d/.test(ph)) return [".", ...(p.accept!.some((a) => a.includes("/")) ? ["/"] : []), ...(p.accept!.some((a) => a.includes(":")) ? [":"] : [])];
  return [ph.includes("/") ? "/" : "", ph.includes(".") || ph.includes("$") ? "." : "", ph.includes(":") ? ":" : "", /\d \d/.test(ph) ? " " : ""].filter(Boolean);
}
const KEY_NAME: Record<string, string> = { "/": "fraction bar", ".": "point", ":": "colon", " ": "space" };

// TeX as words, for reading aloud before MathJax has typeset a formula (its own speech text is used once it has).
const texWords = (t: T["t"], tex: string) => tex.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a: string, b: string) => t("{a} over {b}", { a, b })).replace(/\\times/g, ` ${t("times")} `).replace(/\\div/g, ` ${t("divided by")} `)
  .replace(/\\\$/g, ` ${t("dollars")} `).replace(/\{,\}/g, "").replace(/\\(text|mathrm)\{([^{}]*)\}/g, "$2").replace(/\\[a-zA-Z]+/g, " ").replace(/[{}$]/g, " ");
/** What to say for a piece of the page: its text, with every formula as MathJax's speech text. */
function spoken(t: T["t"], el: Element | null): string {
  if (!el) return "";
  let out = "";
  const walk = (n: Node) => {
    if (n.nodeType === 3) { out += n.textContent ?? ""; return; }
    if (!(n instanceof Element)) return;
    const tag = n.tagName.toLowerCase();
    if (tag === "mjx-container") { out += ` ${n.getAttribute("data-semantic-speech") || n.getAttribute("aria-label") || ""} `; return; }
    if (n.classList.contains("mj") && !n.querySelector("mjx-container")) { out += ` ${texWords(t, n.textContent ?? "")} `; return; }
    if (tag === "img" || tag === "svg" || tag === "button") return;
    n.childNodes.forEach(walk);
    if (/^(p|div|li|br|td)$/.test(tag)) out += ". ";
  };
  walk(el);
  return out.replace(/\s+/g, " ").replace(/( \.)+/g, ".").trim();
}
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;
export function stopSpeaking() { if (canSpeak()) window.speechSynthesis.cancel(); }

export default function ProblemCard({ p, tag, tagTone, quiz, aloud, comesBack, nextLabel, onResult, onNext }: {
  p: Problem; tag: string; tagTone?: "again" | "review";
  quiz?: boolean; aloud?: boolean; comesBack?: boolean; nextLabel: string;
  onResult: (r: CardResult) => void; onNext: () => void;
}) {
  const { t, tx, lang } = useT();
  const fieldCount = p.fields?.length ?? 1;
  const [vals, setVals] = useState<string[]>(() => Array(fieldCount).fill(""));
  const [active, setActive] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [msg, setMsg] = useState("");
  const [nudge, setNudge] = useState<null | { why: string }>(null);
  const [done, setDone] = useState<null | { ok: boolean; score: number; given: Given }>(null);
  const [shake, setShake] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const card = useRef<HTMLDivElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const pad = padOnly(p), keys = pad ? padKeys(p) : [];
  const mc = !!p.choices, multi = !!p.answerIndices, yn = yesNo(p);
  // A second try is no use where only one other answer is left.
  const canRetry = !quiz && !multi && !yn && (!p.choices || p.choices.length >= 3);

  const speak = () => {
    if (!canSpeak() || !card.current) return;
    const text = [spoken(t, card.current.querySelector(".plPrompt")),
      ...(p.choices && !p.choices.some((c) => /<img/.test(c)) ? [...card.current.querySelectorAll(".plChoiceBody")].map((el, i) => `${String.fromCharCode(65 + i)}: ${spoken(t, el)}`) : [])].filter(Boolean).join(". ");
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.9; u.lang = lang === "en" ? "en-US" : lang;
    window.speechSynthesis.speak(u);
  };
  // Read every question aloud (a grown-ups setting): once its formulas are typeset.
  useEffect(() => {
    if (!aloud || !canSpeak()) return;
    let tries = 0;
    const t = setInterval(() => {
      if (++tries > 20 || !card.current?.querySelector(".plPrompt span.mj:not([data-done])")) { clearInterval(t); speak(); }
    }, 150);
    return () => { clearInterval(t); stopSpeaking(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aloud]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { if (done && !quiz) nextBtn.current?.focus({ preventScroll: true }); }, [done, quiz]);
  useEffect(() => { if (nudge || done) card.current?.querySelector(".plFb")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [nudge, done]);

  const finish = (ok: boolean, given: Given) => {
    const score = ok ? (attempt === 0 ? 1 : 0.5) : 0;
    setDone({ ok, score, given }); setMsg(""); setNudge(null); stopSpeaking();
    onResult({ score, ok, first: ok && attempt === 0 });
  };
  const submit = (given: Given) => {
    if (done) return;
    if (!answered(p, given)) {
      setMsg(multi ? t("Tick at least one answer first.") : p.fields ? t("Fill in every box first.") : t("Type your answer first."));
      return;
    }
    const help = unreadable(p, given);
    if (help) { setMsg(t(help.charAt(0).toUpperCase() + help.slice(1))); return; } // not a number at all: no try is used
    if (grade(p, given)) { finish(true, given); return; }
    if (attempt === 0 && canRetry) {
      setAttempt(1); setMsg(""); setShake(true);
      if (given.picked != null) setWrongPicks((w) => [...w, given.picked!]);
      setNudge({ why: (mc ? choiceWhy(p, given.picked)?.text : diagnose(p, given)) || "" });
      setTimeout(() => inputs.current[p.fields ? active : 0]?.focus({ preventScroll: true }), 0);
      return;
    }
    finish(false, given);
  };
  const typed = (): Given => (p.fields ? { fields: vals } : { input: vals[0] });
  const dontKnow = () => { if (!done) { setDone({ ok: false, score: 0, given: {} }); onResult({ score: 0, ok: false, first: false }); } };

  const setVal = (i: number, v: string) => { setVals((cur) => cur.map((x, j) => (j === i ? v.slice(0, 14) : x))); setMsg(""); };
  const press = (k: string) => {
    if (done) return;
    if (k === "go") {
      // With several boxes, the tick moves on to the next empty one before it checks.
      const empty = p.fields ? vals.findIndex((v, i) => i !== active && !v.trim()) : -1;
      if (p.fields && vals[active].trim() && empty >= 0) { setActive(empty); inputs.current[empty]?.focus({ preventScroll: true }); return; }
      submit(typed()); return;
    }
    setVal(active, k === "back" ? vals[active].slice(0, -1) : vals[active] + k);
  };

  // Keys: letters pick a choice, Enter checks or goes on.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (done) { if (e.key === "Enter" && !quiz) { e.preventDefault(); onNext(); } return; }
    if (e.target instanceof HTMLInputElement) return;
    if (mc && e.key.length === 1) {
      const i = e.key.toUpperCase().charCodeAt(0) - 65;
      if (i >= 0 && i < p.choices!.length && !wrongPicks.includes(i)) { if (multi) toggle(i); else submit({ picked: i }); }
      return;
    }
    if (e.key === "Enter" && multi) { e.preventDefault(); submit({ checked }); }
    if (yn && /^[yn]$/i.test(e.key)) { submit({ input: e.key.toLowerCase() }); return; }
    if (pad && (/^\d$/.test(e.key) || keys.includes(e.key))) press(e.key);
    else if (pad && e.key === "Backspace") press("back");
    else if (pad && e.key === "Enter") { e.preventDefault(); press("go"); }
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const toggle = (i: number) => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));

  const answer = rightAnswer(p), pictureAnswer = /<img|data:image/i.test(answer);
  const hint = p.steps?.[0] ?? p.hint;
  const longChoices = mc && p.choices!.some((c) => /<img/.test(c) || c.replace(/\$[^$]*\$/g, "xxxx").length > 26);
  const box = (i: number, label?: string) => (
    <input key={i} ref={(el) => { inputs.current[i] = el; }} className="plEntry" value={vals[i]} disabled={!!done}
      aria-label={label ? t("Value of {label}", { label }) : t("Your answer")} placeholder={p.fields || !p.placeholder ? "" : t(p.placeholder)}
      inputMode={pad ? "none" : "text"} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go"
      autoFocus={i === 0} onFocus={() => setActive(i)} onChange={(e) => setVal(i, e.target.value)} data-active={pad && active === i ? "" : undefined} />
  );

  return (
    <div className={`plCard plQ${done ? " isDone" : ""}`} ref={card}>
      <div className="plQTop">
        <span className={`plTag${tagTone ? ` ${tagTone}` : ""}`}>{tag}</span>
        {canSpeak() && <button type="button" className="plIcon" onClick={speak} aria-label={t("Read the question aloud")} title={t("Read aloud")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>
        </button>}
      </div>
      <div className={shake ? "plShake" : undefined} onAnimationEnd={() => setShake(false)}>
        <div className="plPrompt" data-bigfrac=""><MathText text={p.prompt.trim()} html={p.html} gloss={p.gloss} /></div>
        {p.image && <div className="plFigure"><img src={p.image} alt={t("Picture for this question")} onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth && im.naturalWidth < 200) im.style.width = `min(100%, ${im.naturalWidth * 2}px)`; }} /></div>}
        {p.graph && <div className="plFigure"><FunctionGraph spec={p.graph} /></div>}
      </div>

      {mc ? (
        <>
          {multi && !done && <p className="plSmall plMuted">{t("Pick every right answer, then press Check.")}</p>}
          <div className={`plChoices${longChoices ? " one" : ""}`} data-bigfrac="">
            {p.choices!.map((c, i) => {
              const on = multi ? checked.includes(i) : done?.given.picked === i;
              const right = !!done && !quiz && (multi ? p.answerIndices!.includes(i) : p.answerIndex === i);
              const wrong = wrongPicks.includes(i) || (!!done && !quiz && on && !right);
              return (
                <button key={i} type="button" className={`plChoice${on ? " picked" : ""}${right ? " right" : ""}${wrong ? " wrong" : ""}`}
                  disabled={!!done || wrongPicks.includes(i)} aria-pressed={multi ? on : undefined}
                  onClick={() => (multi ? toggle(i) : submit({ picked: i }))}>
                  <span className="plLetter" aria-hidden="true">{multi && on ? "✓" : String.fromCharCode(65 + i)}</span>
                  <span className="plChoiceBody"><MathText text={c} html={p.html} gloss={p.gloss} /></span>
                </button>
              );
            })}
          </div>
          {multi && !done && <div className="plRow"><button type="button" className="plBtn primary" onClick={() => submit({ checked })}>{t("Check")}</button></div>}
        </>
      ) : yn ? !done && (
        <div className="plChoices">
          {[["y", t("Yes")], ["n", t("No")]].map(([v, text]) => (
            <button key={v} type="button" className="plChoice plYesNo" onClick={() => submit({ input: v })}>{text}</button>
          ))}
        </div>
      ) : !done && (
        <form className="plAnswer" onSubmit={(e) => { e.preventDefault(); press("go"); }}>
          {p.fields ? (
            <div className="plFields">
              {p.fields.map((f, i) => <label key={i}><span><MathText text={f.label} /></span>{box(i, f.label)}</label>)}
            </div>
          ) : (
            <div className="plEntryRow">{box(0)}{p.unit && <span className="plUnit">{t(p.unit)}</span>}</div>
          )}
          {pad ? (
            <div className="plPad" role="group" aria-label={t("Number pad")}>
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} type="button" className="plKey" onPointerDown={(e) => e.preventDefault()} onClick={() => press(d)}>{d}</button>)}
              <button type="button" className="plKey fn" aria-label={t("Delete")} onPointerDown={(e) => e.preventDefault()} onClick={() => press("back")}>⌫</button>
              <button type="button" className="plKey" onPointerDown={(e) => e.preventDefault()} onClick={() => press("0")}>0</button>
              <button type="submit" className="plKey go" aria-label={t("Check")}>✓</button>
              {keys.map((k) => <button key={k} type="button" className="plKey fn" aria-label={t(KEY_NAME[k])} onPointerDown={(e) => e.preventDefault()} onClick={() => press(k)}>{k === " " ? t("space") : k}</button>)}
            </div>
          ) : <div className="plRow"><button type="submit" className="plBtn primary">{t("Check")}</button></div>}
        </form>
      )}

      {msg && !done && <p role="status" className="plMsg">{msg}</p>}
      {quiz && !done && <div className="plRow"><button type="button" className="plBtn ghost" onClick={dontKnow}>{t("I don’t know yet")}</button></div>}

      {nudge && !done && (
        <div className="plFb hint" role="status">
          <p className="plFbT">{t("Not quite. Try again.")}</p>
          {nudge.why && <p><MathText text={nudge.why} html={p.html} gloss={p.gloss} /></p>}
          {hint ? <p><MathText text={hint} html={p.html} gloss={p.gloss} /></p> : !nudge.why && <p>{t("Read the question once more, slowly.")}</p>}
        </div>
      )}
      {done && !quiz && (done.ok ? (
        <div className="plFb good" role="status">
          <p className="plFbT">{done.score >= 1 ? t("Right!") : t("Right, on the second try.")}</p>
          {!repeatsAnswer(p.solution, answer) && (done.score >= 1
            ? <details><summary>{t("How to think about it")}</summary><div className="plSolution"><MathText text={p.solution} html={p.html} gloss={p.gloss} /></div></details>
            : <div className="plSolution"><MathText text={p.solution} html={p.html} gloss={p.gloss} /></div>)}
          <div className="plNext"><button type="button" className="plBtn primary" ref={nextBtn} onClick={onNext}>{nextLabel}</button></div>
        </div>
      ) : (
        <div className="plFb learn" role="status">
          <p className="plFbT">{pictureAnswer || (mc && answer.length > 60) ? t("The right answer is marked in green.") : tx("The answer is {answer}.", { answer: <MathText text={answer} html={p.html} gloss={p.gloss} /> })}</p>
          <AnswerPicture p={p} given={done.given} />
          {!repeatsAnswer(p.solution, answer) && <div className="plSolution"><MathText text={p.solution} html={p.html} gloss={p.gloss} /></div>}
          {comesBack && <p className="plSmall plMuted">{t("One like this comes back in a few questions, with new numbers.")}</p>}
          <div className="plNext"><button type="button" className="plBtn primary" ref={nextBtn} onClick={onNext}>{t("Got it →")}</button></div>
        </div>
      ))}
    </div>
  );
}
