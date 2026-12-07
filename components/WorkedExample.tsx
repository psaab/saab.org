"use client";
// "Learn with an example" before a new skill (P1-1): two unscored problems from
// the same generator, then the test.
//   1. worked: the steps open one at a time, then the full solution;
//   2. completion: the steps are shown, the learner gives the final answer.
// Nothing here is recorded (no levels, no review queue).
import { useState } from "react";
import type { Problem } from "@/lib/problem";
import { answered, grade, rightAnswer, type Given } from "@/lib/grade";
import MathText from "@/components/MathText";
import FunctionGraph from "@/components/FunctionGraph";

const Txt = ({ p, text }: { p: Problem; text: string }) => <MathText text={text} html={p.html} />;

export default function WorkedExample({ title, problems, onDone }: { title: string; problems: Problem[]; onDone: () => void }) {
  const ex = problems[0], two = problems[1];
  const steps = [...(ex.steps ?? (ex.hint ? [ex.hint] : [])), ex.solution];
  const [shown, setShown] = useState(1);
  const [stage, setStage] = useState(0);
  const [input, setInput] = useState(""), [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<null | boolean>(null), [msg, setMsg] = useState("");
  // The completion problem needs a single answer (typed or one choice); anything else skips it.
  const canTry = !!two && !two.board && !two.fields && !two.answerIndices && !two.plot;
  const twoSteps = two?.steps ?? (two?.hint ? [two.hint] : []);

  const figure = (p: Problem) => <>
    {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt="Picture for this problem" /></div>}
    {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
    {p.plot && <div className="mediaStage"><FunctionGraph spec={{ ...p.plot.spec, point: p.plot.target }} trace={false} /></div>}
  </>;
  const check = () => {
    const g: Given = { input, picked, checked: [], fields: [], pairs: [] };
    if (!answered(two, g)) { setMsg(two.choices ? "Pick an answer first." : "Type your answer first."); return; }
    setMsg(""); setResult(grade(two, g));
  };

  return (
    <main className="wrap wrapNarrow">
      <p className="crumb">{title}</p>
      <div className="card exampleCard">
        <p className="exampleTag">{stage === 0 ? "Worked example · not scored" : "Your turn · not scored"}</p>
        {stage === 0 ? (
          <>
            <div className="prompt" data-bigfrac=""><Txt p={ex} text={ex.prompt.trim()} /></div>
            {figure(ex)}
            {ex.choices && <ol type="A" className="sampleChoices" data-bigfrac="">{ex.choices.map((c, i) => <li key={i}><Txt p={ex} text={c} /></li>)}</ol>}
            <div className="hintBox">
              {steps.slice(0, shown).map((h, i) => (
                <div key={i} className={i === steps.length - 1 ? "hintStep solutionStep" : "hintStep"}>
                  <p className="hintLabel">{i === steps.length - 1 ? "Solution" : `Step ${i + 1}`}</p>
                  <Txt p={ex} text={h} />
                  {i === steps.length - 1 && <p style={{ margin: ".4rem 0 0" }}><strong>Answer:</strong> <Txt p={ex} text={rightAnswer(ex)} /></p>}
                </div>
              ))}
            </div>
            <div className="row">
              {shown < steps.length
                ? <button className="primary" onClick={() => setShown(shown + 1)}>{shown === steps.length - 1 ? "Show the solution" : "Next step"}</button>
                : canTry ? <button className="primary" onClick={() => setStage(1)}>Try one yourself</button>
                  : <button className="primary" onClick={onDone}>Start the test</button>}
              <button type="button" onClick={onDone}>Skip to the test</button>
            </div>
          </>
        ) : (
          <>
            <div className="prompt" data-bigfrac=""><Txt p={two} text={two.prompt.trim()} /></div>
            {figure(two)}
            {twoSteps.length > 0 && (
              <div className="hintBox">
                <p className="hintLabel">The steps — finish it</p>
                {twoSteps.map((h, i) => <div key={i} className="hintStep"><Txt p={two} text={h} /></div>)}
              </div>
            )}
            {two.choices ? (
              <div className="choices" data-bigfrac="">
                {two.choices.map((c, i) => (
                  <div key={i} className="choiceWrap">
                    <button type="button" disabled={result !== null} aria-pressed={picked === i}
                      className={`choice${picked === i ? " picked" : ""}${result !== null ? (two.answerIndex === i ? " right" : picked === i ? " wrong" : "") : ""}`}
                      onClick={() => setPicked(i)}>
                      <span className="letter">{String.fromCharCode(65 + i)}</span><span className="choiceBody"><Txt p={two} text={c} /></span>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <form className="answerRow" onSubmit={(e) => { e.preventDefault(); if (result === null) check(); else onDone(); }}>
                <input aria-label="Your answer" value={input} disabled={result !== null} onChange={(e) => setInput(e.target.value)} placeholder="Your answer" autoFocus autoComplete="off" />
                {two.unit && <span className="unit">{two.unit}</span>}
              </form>
            )}
            {msg && <p role="status" className="bad">{msg}</p>}
            {result !== null && (
              <div role="status" className={`feedback ${result ? "isRight" : "isWrong"}`}>
                <p className={`feedbackBanner ${result ? "ok" : "bad"}`}>{result ? "Correct." : <>Not quite — the answer is <Txt p={two} text={rightAnswer(two)} />.</>}</p>
                <div className="solution"><Txt p={two} text={two.solution} /></div>
              </div>
            )}
            <div className="row">
              {result === null ? <button className="primary" onClick={check}>Check</button> : <button className="primary" onClick={onDone}>Start the test</button>}
              {result === null && <button type="button" onClick={onDone}>Skip to the test</button>}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
