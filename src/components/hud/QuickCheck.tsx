import { useRef } from "react";
import { cases, comparison, type Choice } from "./cases";

type Props = { phase: keyof typeof cases; answer?: Choice; before?: Choice; remember: (choice: Choice) => void };

export function QuickCheck(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const { answer } = props;
  const exercise = cases[props.phase];
  const comparisonText = props.phase === "after" && comparison(props.before, answer);
  const choose = (choice: Choice) => {
    if (answer) return;
    props.remember(choice);
    done.current?.focus();
  };
  return <>
    <button className="check-link" onClick={() => dialog.current?.showModal()}>
      {props.phase === "before" ? "Quick check" : "Real-life case"}
    </button>
    <dialog className="sheet exercise" ref={dialog} aria-labelledby="exercise-title">
      <div className="stamp">Optional · {props.phase === "before" ? "Before playing" : "After playing"}</div>
      <h2 id="exercise-title">{exercise.title}</h2>
      <p>{exercise.question}</p>
      <div className="options">
        {exercise.options.map(choice =>
          <button key={choice.label} disabled={!!answer} onClick={() => choose(choice)}
            className={answer === choice ? "picked" : ""}>{choice.label}</button>)}
      </div>
      <div role="status">
        {answer && <>
          <p><b>{answer.correct ? "That keeps the job working." : "Think about what the job needs."}</b> {answer.why}</p>
          {!answer.correct && <p><b>Better choice</b> · {exercise.options.find(c => c.correct)!.label}.</p>}
          {comparisonText && <div className="impact"><b>{comparisonText}</b>
            <div>Two different questions. This pair alone can’t show how much you learned.</div>
          </div>}
        </>}
      </div>
      <div className="row">
        <small>Private to this game. No score change.</small>
        <button ref={done} className="primary" onClick={() => dialog.current?.close()}>
          {answer ? "Done" : "Skip"}
        </button>
      </div>
    </dialog>
  </>;
}
