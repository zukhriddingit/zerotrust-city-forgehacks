import { useMemo, useRef, useState } from "react";
import type { AttackerResponse } from "@/attacker/contract";
import type { Command, Scenario } from "@/engine/types";
import { compareWithScript, describeChoice, reviewRun, summarizeTurn, type Turn } from "./replay";
import { WhatIf } from "./WhatIf";
import { AssistantExercise } from "./AssistantExercise";
import styles from "./review.module.css";

const pages = ["Attacker moves", "What if?", "AI practice"] as const;
type Page = typeof pages[number];

// The three decisions the game practises, phrased for a tool the player might really use.
const questions = [
  "What does it need to do this job?",
  "What could a fake message make it do?",
  "Which actions should wait for a person?",
];

type Props = { scenario: Scenario; commands: Command[]; attacks: AttackerResponse[]; finished?: boolean };

export function Review(props: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<Page | null>(null);
  if (!props.attacks.length) return null;
  const show = (next: Page) => { setPage(next); dialog.current?.showModal(); };
  return <>
    {props.finished && <div className={styles.takeaway}>
      <h3>Before you connect an AI assistant, ask</h3>
      <ol>{questions.map(q => <li key={q}>{q}</li>)}</ol>
      <button className="primary" aria-haspopup="dialog" onClick={() => show("AI practice")}>Try it: secure an AI assistant</button>
    </div>}
    <button className={props.finished ? styles.launch : styles.inspect} aria-haspopup="dialog"
      onClick={() => show("Attacker moves")}>
      {props.finished ? "Inspect moves · What if?" : "Inspect moves"}
    </button>
    <dialog className={styles.panel} ref={dialog} aria-label="Review this run" onClose={() => setPage(null)}>
      <div className={styles.top}>
        <span>{props.scenario.name} · Run review</span>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {page && <Contents {...props} initial={page} />}
    </dialog>
  </>;
}

function Contents({ scenario, commands, attacks, finished, initial }: Props & { initial: Page }) {
  const { turns, decisions } = useMemo(() => reviewRun(scenario, commands), [scenario, commands]);
  const [page, setPage] = useState<Page>(initial);
  return <>
    {finished && <div className={styles.tabs} role="group" aria-label="Review tools">
      {pages.map(name =>
        <button key={name} aria-pressed={page === name} onClick={() => setPage(name)}>{name}</button>)}
    </div>}
    {page === "Attacker moves" && <MoveInspector turns={turns} attacks={attacks} start={finished ? 0 : turns.length - 1} />}
    {page === "What if?" && <WhatIf decisions={decisions} />}
    {page === "AI practice" && <AssistantExercise />}
  </>;
}

function MoveInspector({ turns, attacks, start }: { turns: Turn[]; attacks: AttackerResponse[]; start: number }) {
  const [index, setIndex] = useState(start);
  const turn = turns[index]!;
  const { before, choices, selected } = turn;
  const summary = summarizeTurn(turn, attacks[index]!);
  const baseline = compareWithScript(turn, attacks[index]!);
  return <div className={styles.body}>
    <h2>Attacker decisions</h2>
    <label>Completed turn
      <select value={index} onChange={e => setIndex(Number(e.target.value))}>
        {turns.map(({ before: game, selected: move, choices: options }, i) =>
          <option value={i} key={i}>Round {game.round} · {options.length === 1 ? "Forced pass" : describeChoice(game, move).title}</option>)}
      </select>
    </label>
    <div className={styles.result} aria-live="polite">
      <b>{summary.source}</b>
      <div>{summary.outcome}</div>
      <div className={styles.metrics}>
        <span>Data in reach <strong>{summary.reach.join("% → ")}%</strong></span>
        <span>Data stolen <strong>{summary.stolen.join("% → ")}%</strong></span>
      </div>
    </div>
    <div className={styles.caption}>Legal moves · {choices.length}</div>
    <ul className={styles.choices} tabIndex={0} aria-label="Legal moves">
      {choices.map(move => {
        const chosen = move.id === selected.id;
        const { title, detail } = describeChoice(before, move);
        return <li key={move.id} className={chosen ? styles.taken : undefined}>
          <div><b>{title}</b>{chosen && <em>{choices.length === 1 ? "Forced" : "Chosen"}</em>}</div>
          {detail}
        </li>;
      })}
    </ul>
    <details className={styles.evidence}>
      <summary>How does the AI compare with the script?</summary>
      <p><b>This turn</b> · {baseline ? <>
        {baseline.same ? "Both chose the same move." : "The script would have chosen a different move."}
        {" "}The script picks “{baseline.title}”. That leaves {baseline.reach}% in reach and {baseline.stolen}% stolen.
      </> : choices.length === 1 ? "No decision was needed. The game skipped the model." :
        "The script played this turn. There is no live AI choice to compare."}</p>
      <p><b>Earlier tests</b> · In one saved First Breach game, Haiku matched the script on all four decisions. Five forced passes were excluded.</p>
      <p>In 20 trials from the same Shared Keys position, Haiku sent a fake ticket to Billing Bot 18 times and Deploy Bot twice. The script always chooses Billing Bot there.</p>
      <small>Those trials show variation. They don’t establish which opponent is stronger.</small>
    </details>
    <small>Replayed locally. The rules explain what each move allows.</small>
  </div>;
}
