import { useRef } from "react";
import type { GameState } from "@/engine/types";
import { sharedHint } from "./guide";

export function FieldGuide({ game }: { game: GameState }) {
  const help = useRef<HTMLDialogElement>(null);
  const hint = useRef<HTMLDialogElement>(null);
  const shared = game.scenario.id === "shared-keys";
  return <>
    <button onClick={() => help.current?.showModal()}>How to play</button>
    {shared && game.status === "playing" &&
      <button onClick={() => hint.current?.showModal()}>Hint</button>}
    <dialog ref={help} aria-labelledby="help-title" className="sheet">
      <div className="stamp">{game.scenario.name} · Field guide</div>
      <h2 id="help-title">You run security for an online shop</h2>
      <p>{shared ? "A shared sign-in lets the hijacked Support Bot reach Deploy Bot." :
        "A fake request hijacked the shop’s AI helper and Ticket Desk."} Protect records and secrets. Keep replies, refunds and updates moving.</p>
      <dl>
        <dt>Follow the bridges</dt>
        <dd>Buildings are apps and data. The attacker controls red buildings. Bridges give one app permission to use another. Follow the arrows to see how far a breach can spread.</dd>
        <dt>Defend, then repair</dt>
        <dd>Fly for free or use the list. Spend up to {game.scenario.actionPoints} points. Ending a round lets the attacker act. Even cut off, it can trick another bot with one more fake ticket.</dd>
        <dd>Isolate each breach, clean it, then reconnect. End a round with every site clean and online to win.</dd>
        <dt>Read your score</dt>
        <dd>Reach shows data at risk. Theft takes another move. Safety (60%) tracks data value kept. Uptime (40%) tracks work done, weighted by job value.</dd>
        <dd>Win early and the current work rate carries forward. Timeouts score at most 70.</dd>
      </dl>
      <button className="primary" onClick={() => help.current?.close()}>Back to the harbour</button>
    </dialog>
    <dialog ref={hint} aria-labelledby="hint-title">
      <h2 id="hint-title">Shared Keys · Hint</h2>
      <p>{sharedHint(game)}</p>
      <button className="primary" onClick={() => hint.current?.close()}>Back to the harbour</button>
    </dialog>
  </>;
}
