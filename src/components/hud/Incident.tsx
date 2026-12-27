import { useRef } from "react";
import { debrief } from "@/engine/debrief";
import type { Command, GameState } from "@/engine/types";
import { accessGoal } from "./guide";
import { dataOutcome, riskyPermission, serviceHistory } from "./history";

export function Incident({ game, commands, children }: { game: GameState; commands: Command[]; children: React.ReactNode }) {
  const details = useRef<HTMLDialogElement>(null);
  const { mostUseful, mostExpensive, turningPoint, lesson } = debrief(commands, game.scenario);
  const goal = accessGoal(game);
  const data = dataOutcome(game);
  const { jobs, rounds, effects } = serviceHistory(game.scenario, commands, mostExpensive);
  return <>
    <div className="impact row">
      <span>Records <b>{data.records}</b></span><span>Secrets <b>{data.secrets}</b></span>
    </div>
    <p><b>Turning point</b> · {turningPoint}</p>
    {goal ? <p>
      <b>Optional goal {goal.achieved ? "met" : "missed"}</b> · No job needs Shared Key → Deploy Bot.
      {" "}{goal.removed ? "You removed it." : "You left it in place."} {goal.working}/{goal.jobs} jobs working.
      {game.status === "finished" && " Containment required."}
    </p> : <p>{lesson}</p>}
    <div className="row report-links">
      <button onClick={() => details.current?.showModal()}>Incident report</button>
      {children}
    </div>
    <dialog ref={details} className="sheet incident" aria-labelledby="incident-title">
      <div className="stamp">{game.scenario.name} · {rounds} rounds played</div>
      <h2 id="incident-title">Incident report</h2>
      <p><b>Data kept</b> · {data.retained.join(", ") || "None"}<br />
        <b>Data stolen</b> · {data.stolen.join(", ") || "None"}</p>
      <p><b>Risky access</b> · {riskyPermission(game)}</p>
      <p><b>Biggest drop in reach</b> · {mostUseful ?
        <>{mostUseful.text} ({mostUseful.before}% → {mostUseful.after}%)</> : "No action reduced reach."}</p>
      <table>
        <caption>Service in the rounds you played</caption>
        <thead><tr><th>Job</th><th>Rounds down</th><th>At half speed</th></tr></thead>
        <tbody>{jobs.map(({ job, down, slow }) => <tr key={job.id}>
          <th scope="row">{job.name}</th><td>{down}</td><td>{slow}</td>
        </tr>)}</tbody>
      </table>
      <p><b>Most costly action</b> · {mostExpensive ?
        <>Round {mostExpensive.round} · {mostExpensive.text}. {effects.join(". ")}.</> :
        "No action reduced work."}</p>
      <p><b>For real AI tools</b> · Give each bot its own account and only the permissions its job needs. Require a person to check and approve risky actions like issuing refunds. Approving without reading protects nothing.</p>
      <button className="primary" onClick={() => details.current?.close()}>Back to results</button>
    </dialog>
  </>;
}
