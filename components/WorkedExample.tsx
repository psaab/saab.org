"use client";
// "Learn with an example" before a new skill (P1-1): two unscored problems from
// the same generator, then the test.
//   1. worked: the steps open one at a time, then the full solution;
//   2. completion: the steps are shown, the learner gives the final answer.
// Nothing here is recorded (no levels, no review queue).
import { Buddy, kidStyle } from "@/components/kid/Kid";
import type { Quest } from "@/lib/kid";
import { useState } from "react";
import type { Problem } from "@/lib/problem";
import { answered, grade, rightAnswer, type Given } from "@/lib/grade";
import MathText from "@/components/MathText";
import { useT } from "@/lib/lang";
import { westernDigits } from "@/lib/i18n";
import FunctionGraph from "@/components/FunctionGraph";

const Txt = ({ p, text }: { p: Problem; text: string }) => <MathText text={text} html={p.html} gloss={p.gloss} />;

export default function WorkedExample({ title, problems, onDone, quest }: { title: string; problems: Problem[]; onDone: () => void; quest?: Quest }) {
  const { t, tx } = useT();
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
    {p.image && <div className="mediaStage"><img className="qimg" src={p.image} alt={t("Picture for this question")} /></div>}
    {p.graph && <div className="mediaStage"><FunctionGraph spec={p.graph} /></div>}
    {p.plot && <div className="mediaStage"><FunctionGraph spec={{ ...p.plot.spec, point: p.plot.target }} trace={false} /></div>}
  </>;
  const check = () => {
    const g: Given = { input, picked, checked: [], fields: [], pairs: [] };
    if (!answered(two, g)) { setMsg(two.choices ? "Pick an answer first." : "Type your answer first."); return; }
    setMsg(""); setResult(grade(two, g));
  };

  return (
    <main className={`wrap wrapNarrow${quest ? " kd" : ""}`} style={quest ? kidStyle(quest) : undefined}>
      <p className="crumb">{t(title)}</p>
      <div className="card exampleCard">
        {quest && <div className="kdRunTop"><Buddy quest={quest} size={64} mood={result ? "happy" : "idle"}
          say={stage === 0 ? "Watch me do one first. It doesn’t count!" : result === null ? "Now you try one. It’s just a warm-up!" : result ? "You’ve got it! Let’s start the quest." : "Good try! Now you know the trick. Let’s start the quest."} /></div>}
        <p className="exampleTag">{stage === 0 ? t("Worked example · not scored") : t("Your turn · not scored")}</p>
        {stage === 0 ? (
          <>
            <div className="prompt" data-bigfrac=""><Txt p={ex} text={ex.prompt.trim()} /></div>
            {figure(ex)}
            {ex.choices && <ol type="A" className="sampleChoices" data-bigfrac="">{ex.choices.map((c, i) => <li key={i}><Txt p={ex} text={c} /></li>)}</ol>}
            <div className="hintBox">
              {steps.slice(0, shown).map((h, i) => (
                <div key={i} className={i === steps.length - 1 ? "hintStep solutionStep" : "hintStep"}>
                  <p className="hintLabel">{i === steps.length - 1 ? t("Solution") : t("Step {n}", { n: i + 1 })}</p>
                  <Txt p={ex} text={h} />
                  {i === steps.length - 1 && <p style={{ margin: ".4rem 0 0" }}><strong>{t("Answer:")}</strong> <Txt p={ex} text={rightAnswer(ex)} /></p>}
                </div>
              ))}
            </div>
            <div className="row">
              {shown < steps.length
                ? <button className="primary" onClick={() => setShown(shown + 1)}>{shown === steps.length - 1 ? t("Show the solution") : t("Next step")}</button>
                : canTry ? <button className="primary" onClick={() => setStage(1)}>{t("Try one yourself")}</button>
                  : <button className="primary" onClick={onDone}>{quest ? t("Start the quest!") : t("Start the test")}</button>}
              <button type="button" onClick={onDone}>{quest ? t("Skip to the quest") : t("Skip to the test")}</button>
            </div>
          </>
        ) : (
          <>
            <div className="prompt" data-bigfrac=""><Txt p={two} text={two.prompt.trim()} /></div>
            {figure(two)}
            {twoSteps.length > 0 && (
              <div className="hintBox">
                <p className="hintLabel">{t("The steps — finish it")}</p>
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
                <input aria-label={t("Your answer")} value={input} disabled={result !== null} onChange={(e) => setInput(westernDigits(e.target.value))} placeholder={t("Your answer")} autoFocus autoComplete="off" />
                {two.unit && <span className="unit">{t(two.unit)}</span>}
              </form>
            )}
            {msg && <p role="status" className="bad">{t(msg)}</p>}
            {result !== null && (
              <div role="status" className={`feedback ${result ? "isRight" : "isWrong"}`}>
                <p className={`feedbackBanner ${result ? "ok" : "bad"}`}>{result ? t("Correct.") : <>{tx("Not quite — the answer is {answer}", { answer: <Txt p={two} text={rightAnswer(two)} /> })}.</>}</p>
                <div className="solution"><Txt p={two} text={two.solution} /></div>
              </div>
            )}
            <div className="row">
              {result === null ? <button className="primary" onClick={check}>{t("Check!")}</button> : <button className="primary" onClick={onDone}>{quest ? t("Start the quest!") : t("Start the test")}</button>}
              {result === null && <button type="button" onClick={onDone}>{quest ? t("Skip to the quest") : t("Skip to the test")}</button>}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
