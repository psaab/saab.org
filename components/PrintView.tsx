"use client";
// Any seeded test as paper or on a projector (P1-5):
//   print   — Student (questions only: no answers anywhere in the page) or
//             Teacher (answer key on its own page, or under each problem),
//             compact or with room to work, own title and instruction line,
//             "Version B" = the same options with new numbers;
//   present — one problem at a time in big type, Reveal for the answer and solution.
import { useEffect, useState } from "react";
import type { Problem } from "@/lib/problem";
import { rightAnswer } from "@/lib/grade";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";

const Txt = ({ p, text }: { p: Problem; text: string }) => <MathText text={text} html={p.html} />;

function Figure({ p }: { p: Problem }) {
  return <>
    {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt="Picture for this problem" /></div>}
    {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
    {p.plot && <div className="mediaStage"><FunctionGraph spec={p.plot.spec} trace={false} /></div>}
  </>;
}

/** The problem as it is set on paper: prompt, figure, lettered choices / pairing lists / answer lines. */
function Question({ p, room }: { p: Problem; room: boolean }) {
  return <>
    <div className="pvPrompt" data-bigfrac=""><Txt p={p} text={p.prompt.trim()} /></div>
    <Figure p={p} />
    {p.board ? (
      <div className="pvBoard">
        <ol>{p.board.left.map((t, i) => <li key={i}><Txt p={p} text={t} /></li>)}</ol>
        <ol type="A">{p.board.right.map((t, i) => <li key={i}><Txt p={p} text={t} /></li>)}</ol>
      </div>
    ) : p.choices ? (
      <ol type="A" className="pvChoices" data-bigfrac="">{p.choices.map((c, i) => <li key={i}><Txt p={p} text={c} /></li>)}</ol>
    ) : p.fields ? (
      <p className="pvLines">{p.fields.map((f, i) => <span key={i}><MathText text={f.label} /> = ________ </span>)}</p>
    ) : null}
    {p.answerIndices && <p className="muted small">Circle every correct answer.</p>}
    {room && !p.choices && !p.board && !p.plot && <div className="pvWork" aria-hidden="true" />}
    {p.plot && <p className="pvLines">Mark the point on the grid. Its coordinates: ( ____ , ____ )</p>}
    {!p.choices && !p.board && !p.fields && !p.plot && <p className="pvLines">Answer: ________________{p.unit ? ` ${p.unit}` : ""}</p>}
  </>;
}

function Key({ p }: { p: Problem }) {
  return <div className="pvAnswer"><strong>Answer:</strong> <Txt p={p} text={p.board ? p.board.left.map((l, i) => `${i + 1}–${String.fromCharCode(65 + p.board!.match[i])}`).join(", ") : rightAnswer(p)} />
    {!p.board && p.solution && <div className="solution"><Txt p={p} text={p.solution} /></div>}</div>;
}

export default function PrintView({ mode, title, problems, code, link, onMode, onBack, onVersionB }: {
  mode: "print" | "present"; title: string; problems: Problem[]; code: string; link?: string;
  onMode: (m: "print" | "present") => void; onBack: () => void; onVersionB: () => void;
}) {
  const [teacher, setTeacher] = useState(false);
  const [inline, setInline] = useState(false);
  const [room, setRoom] = useState(true);
  const [head, setHead] = useState(title);
  const [instr, setInstr] = useState("Show your work.");
  const [at, setAt] = useState(0);
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    if (mode !== "present") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { setAt((a) => Math.min(problems.length - 1, a + 1)); setReveal(false); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { setAt((a) => Math.max(0, a - 1)); setReveal(false); }
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); setReveal((r) => !r); }
      else if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, problems.length, onBack]);

  if (mode === "present") {
    const p = problems[at];
    return (
      <main className="presentShell">
        <div className="presentBar noprint">
          <button type="button" onClick={onBack}>← Exit</button>
          <span className="runTitle">{title}</span>
          <span>{at + 1} / {problems.length}</span>
        </div>
        <div className="presentStage">
          <Question p={p} room={false} />
          {reveal && <Key p={p} />}
        </div>
        <div className="presentNav noprint">
          <button type="button" disabled={at === 0} onClick={() => { setAt(at - 1); setReveal(false); }}>← Previous</button>
          <button type="button" className="primary" onClick={() => setReveal(!reveal)}>{reveal ? "Hide the answer" : "Reveal the answer"}</button>
          <button type="button" disabled={at + 1 >= problems.length} onClick={() => { setAt(at + 1); setReveal(false); }}>Next →</button>
        </div>
        <p className="muted small noprint" style={{ textAlign: "center" }}>Arrow keys to move · Space to reveal · Esc to exit</p>
      </main>
    );
  }

  return (
    <main className="wrap wrapNarrow">
      <button type="button" className="link crumb noprint" onClick={onBack}>← Back to the test</button>
      <div className="card noprint">
        <h1 style={{ marginTop: 0 }}>Print {title}</h1>
        <div className="optBlock">
          <h3>Copy</h3>
          <div className="segmented" role="group" aria-label="Copy">
            <button aria-pressed={!teacher} onClick={() => setTeacher(false)}>Student (questions only)</button>
            <button aria-pressed={teacher} onClick={() => setTeacher(true)}>Teacher (with answers)</button>
          </div>
        </div>
        {teacher && <div className="optBlock">
          <h3>Answers</h3>
          <div className="segmented" role="group" aria-label="Where the answers go">
            <button aria-pressed={!inline} onClick={() => setInline(false)}>Key on its own page</button>
            <button aria-pressed={inline} onClick={() => setInline(true)}>Under each problem</button>
          </div>
        </div>}
        <div className="optBlock">
          <h3>Spacing</h3>
          <div className="segmented" role="group" aria-label="Spacing">
            <button aria-pressed={room} onClick={() => setRoom(true)}>Room to work</button>
            <button aria-pressed={!room} onClick={() => setRoom(false)}>Compact</button>
          </div>
        </div>
        <label>Title <input value={head} onChange={(e) => setHead(e.target.value)} maxLength={90} /></label>
        <label>Instructions <input value={instr} onChange={(e) => setInstr(e.target.value)} maxLength={160} /></label>
        <div className="row">
          <button className="primary" onClick={() => window.print()}>Print</button>
          <button onClick={onVersionB} title="The same options with new numbers">Version B (new numbers)</button>
          <button onClick={() => onMode("present")}>Present on screen</button>
        </div>
        <p className="muted small">Set {code} — {problems.length} problems. {link ? "The link below the sheet gives these exact problems again." : ""}</p>
      </div>

      <section className={`card pvSheet${room ? " pvRoom" : ""}`}>
        <div className="wsHead"><span>Name: ____________________</span><span>Date: ____________</span><span>Score: ______ / {problems.length}</span></div>
        <h2>{head}</h2>
        {instr && <p className="pvInstr">{instr}</p>}
        <ol className="pvList">
          {problems.map((p, i) => (
            <li key={i} className="pvItem">
              <Question p={p} room={room} />
              {teacher && inline && <Key p={p} />}
            </li>
          ))}
        </ol>
        <p className="pvRef muted small">Set {code}{link ? ` · ${link}` : ""}</p>
      </section>
      {teacher && !inline && (
        <section className="card pvSheet pvKey">
          <h2>Answer key — {head}</h2>
          <ol className="pvList">{problems.map((p, i) => <li key={i} className="pvItem"><Key p={p} /></li>)}</ol>
        </section>
      )}
    </main>
  );
}
