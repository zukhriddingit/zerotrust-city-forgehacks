import type { GameState } from "@/engine/types";
import { accessGoal, bridge, checkpointImpact, route, urgentSite } from "./guide";

type GuideProps = { game: GameState; preview?: GameState; step: number; fly: () => void; skip: () => void };

export function Briefing({ game, preview, step, fly, skip }: GuideProps) {
  const name = (id: string) => game.scenario.nodes.find(n => n.id === id)!.name;
  const impact = step > 1 ? checkpointImpact(game, preview) : null;
  const option = preview?.grants[bridge.id];
  const alternative = option === "revoked" ? {
    title: "Revoke access?",
    text: "This cuts the bridge completely. Customers stop getting replies.",
  } : option === "open" ? {
    title: "Restore access?",
    text: "Replies return to full speed. The attacker can reach the vault again.",
  } : null;
  return (
    <div className="briefing">
      <div className="row">
        <span className="stamp">First defence · {step} / 3</span>
        <button className="skip" onClick={skip}>Skip guide</button>
      </div>
      {impact ? <>
        <h2>{alternative?.title ?? (step === 2 ? "Block the crossing" : "Gate down")}</h2>
        <div className="impact" role="status">
          <div className="row">Data in reach <b>{impact.from}% → {impact.to}%</b></div>
          <div className="row">{impact.name} <b>{impact.full}% → {impact.remaining}%</b></div>
        </div>
        <p>{alternative?.text ?? (step === 2 ? "Add a checkpoint. A human blocks the attacker, but customers wait longer for replies." :
          "Billing Bot is still in reach. End the round to see where the attacker goes.")}</p>
        {step === 3 && !alternative && <p className="cost-note"><b>In real life</b>, a checkpoint only works if the person checks each request.</p>}
      </> : <>
        <h2>Protect 10,000 shoppers</h2>
        <p>You run security for an online shop. A fake request hijacked its AI Support Bot and Ticket Desk. Block this path to private records.</p>
        <ol className="danger-route" aria-label="Route to customer data">
          {route.map(id => <li key={id}>{name(id)}</li>)}
        </ol>
        <button className="primary mission" onClick={fly}>Fly to the marked bridge <span>→</span></button>
        <p className="cost-note">Fly free. Spend {game.scenario.actionPoints} points each round. Keep replies, refunds and updates moving.</p>
      </>}
    </div>
  );
}

export function Recovery({ game, fly }: { game: GameState; fly: (id: string) => void }) {
  const goal = accessGoal(game);
  const site = goal ? undefined : urgentSite(game);
  const target = game.scenario.nodes.find(n => n.id === site);
  const attack = game.events.findLast(e => e.kind === "phish" || e.kind === "spread");
  const ticket = attack?.kind === "phish" && attack.nodeId &&
    game.compromised.includes(attack.nodeId) && !game.isolated.includes(attack.nodeId);
  const clear = !game.compromised.length && !game.isolated.length;
  const starting = game.events.length === 0;
  const title = clear ? "City clear" : starting && goal ? "One sign-in, two bots" :
    starting ? "Protect the vaults" : ticket ? "Poisoned ticket!" : "Repair the city";
  return (
    <div className="briefing">
      <h2>{title}</h2>
      <p>{clear ? "End the round to win." : starting && goal ?
        "You run security for an online shop. Its hijacked AI Support Bot shares a sign-in with Deploy Bot, which ships software. Protect customer records and company secrets." :
        starting ? game.scenario.briefing :
        ticket ? "Another bot opened a fake request. It bypassed the bridges." :
        "Blocking bridges buys time. Isolate each breach, then clean and reconnect it."}</p>
      {goal && <div className="impact">
        <b>Optional · {goal.removed ? "Unused permission removed" : "Remove unused access"}</b>
        <div>{goal.removed ? "Finish with all jobs working." : "Find the bridge no job needs. Keep all jobs working by the end."} {goal.working}/{goal.jobs} working now.</div>
      </div>}
      {target && !starting && <button className="primary mission" onClick={() => fly(target.id)}>
        Fly to {target.name}<span>→</span>
      </button>}
      {starting && <p>Choose a bridge to inspect its access. Flying is free. Spend {game.scenario.actionPoints} points per round.</p>}
    </div>
  );
}
