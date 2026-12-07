"use client";
// One problem with everything a student never sees at once: the answer marked, accepted forms,
// hint ladder, solution, per-choice explanations, skill / template slot, and a grading self-check.
import type { Problem } from "@/lib/problem";
import { grade, rightAnswer } from "@/lib/grade";
import { rightInput } from "@/lib/rightinput";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";

const T = ({ p, text }: { p: Problem; text: string }) => <MathText text={text} html={p.html} />;

export function selfCheck(p: Problem): boolean {
  try { return grade(p, rightInput(p)); } catch { return false; }
}

export default function ProblemCard({ p, title, flags }: { p: Problem; title?: string; flags?: string[] }) {
  const ok = selfCheck(p);
  const type = p.board ? "pairs" : p.plot ? "place a point" : p.line ? "draw a line" : p.answerIndices ? "select all" : p.choices ? "multiple choice" : p.fields ? "several numbers" : p.check ? "typed (custom check)" : p.accept ? "typed text" : "typed number";
  return (
    <article className={`adminCard${ok && !flags?.length ? "" : " hasFlag"}`}>
      <header className="adminCardHead">
        {title && <strong>{title}</strong>}
        <span className="adminTag">{type}</span>
        {p.skill && <span className="adminTag">skill: {p.skill}</span>}
        {p.slot && <span className="adminTag">source {p.slot.src} · variant {p.slot.k}</span>}
        {p.html && <span className="adminTag">imported HTML</span>}
        <span className={`adminTag ${ok ? "good" : "bad"}`}>{ok ? "✓ right answer grades right" : "✗ right answer does NOT grade right"}</span>
      </header>
      {flags?.map((f, i) => <p key={i} className="adminFlag">⚑ {f}</p>)}
      <div className="prompt" data-bigfrac=""><T p={p} text={p.prompt.trim()} /></div>
      {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt="" /></div>}
      {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
      {p.plot && <div className="mediaStage"><FunctionGraph spec={{ ...p.plot.spec, point: p.plot.target }} trace={false} /></div>}
      {p.line && <div className="mediaStage"><FunctionGraph spec={{ ...p.line.spec, fn: "line", a: p.line.m, b: p.line.b }} trace={false} /></div>}
      {p.choices && (
        <ol type="A" className="adminChoices" data-bigfrac="">
          {p.choices.map((c, i) => {
            const right = p.answerIndices ? p.answerIndices.includes(i) : p.answerIndex === i;
            return <li key={i} className={right ? "right" : undefined}><T p={p} text={c} />{right && <span className="ok"> ✓</span>}
              {p.whyWrong?.[i] && <span className="muted small"> — why wrong: <T p={p} text={p.whyWrong[i]!} /></span>}</li>;
          })}
        </ol>
      )}
      {p.board && <p className="small">Pairs: {p.board.left.map((l, i) => `${i + 1}→${String.fromCharCode(65 + p.board!.match[i])}`).join(", ")}</p>}
      <dl className="adminFacts">
        <dt>Answer</dt><dd><T p={p} text={rightAnswer(p)} /></dd>
        {p.answer !== undefined && <><dt>Value</dt><dd>{p.answer}{p.tolerance !== undefined ? ` (± ${p.tolerance})` : ""}</dd></>}
        {p.accept && <><dt>Accepted</dt><dd>{p.accept.join(" · ")}</dd></>}
        {p.fields && <><dt>Fields</dt><dd>{p.fields.map((f) => `${f.label} = ${f.answer}`).join(", ")}</dd></>}
        {p.unit && <><dt>Unit</dt><dd>{p.unit}</dd></>}
        {p.tries && <><dt>Tries</dt><dd>{p.tries}{p.creditByTries ? " (credit by tries)" : ""}</dd></>}
      </dl>
      {(p.steps ?? (p.hint ? [p.hint] : [])).map((h, i) => <div key={i} className="hintStep"><p className="hintLabel">Hint {i + 1}</p><T p={p} text={h} /></div>)}
      <div className="solution"><T p={p} text={p.solution} /></div>
    </article>
  );
}
