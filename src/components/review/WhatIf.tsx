import { useState } from "react";
import { actionName, alternatives, defaultOption, snapshot } from "./alternatives";
import type { Decision } from "./replay";
import styles from "./review.module.css";

export function WhatIf({ decisions }: { decisions: Decision[] }) {
  const [index, setIndex] = useState(0);
  return <div className={styles.body}>
    <h2>What if you chose differently?</h2>
    <label>Your decision
      <select value={index} onChange={e => setIndex(Number(e.target.value))}>
        {decisions.map(({ before, action }, i) =>
          <option key={i} value={i}>Round {before.round} · {actionName(before, action)}</option>)}
      </select>
    </label>
    <Comparison key={index} decision={decisions[index]!} />
    <small>One decision from the same starting point. The comparison stops before the attacker moves. Your run stays unchanged.</small>
  </div>;
}

function Comparison({ decision }: { decision: Decision }) {
  const { before, action } = decision;
  const options = alternatives(decision);
  const [option, setOption] = useState(() => defaultOption(decision, options));
  const instead = options[option]!;
  const columns = [null, action, instead].map(choice => snapshot(before, choice));
  return <>
    <label>Try instead
      <select value={option} onChange={e => setOption(Number(e.target.value))}>
        {options.map((choice, i) => <option value={i} key={i}>{actionName(before, choice)}</option>)}
      </select>
    </label>
    <div aria-live="polite">
      <div className={styles.picks}>
        <div><b>Actual</b> · {actionName(before, action)}</div>
        <div><b>Instead</b> · {actionName(before, instead)}</div>
      </div>
      <table className={styles.comparison}>
        <caption>Immediate effects · {before.actionPoints} {before.actionPoints === 1 ? "point" : "points"} available</caption>
        <thead><tr><th scope="col">Measure</th><th scope="col">Before</th><th scope="col">Actual</th><th scope="col">Instead</th></tr></thead>
        <tbody>
          <tr><th scope="row">Point cost</th>{columns.map((c, i) => <td key={i}>{i ? c.cost : "—"}</td>)}</tr>
          <tr><th scope="row">Data in reach</th>{columns.map((c, i) => <td key={i}>{c.reach}%</td>)}</tr>
          {before.scenario.workflows.map((job, j) =>
            <tr key={job.id}><th scope="row">{job.name}</th>{columns.map((c, i) => <td key={i}>{c.jobs[j]}%</td>)}</tr>)}
        </tbody>
      </table>
    </div>
    <p>Lower reach protects data. Jobs run at full speed, half speed or stop at 0%.</p>
  </>;
}
