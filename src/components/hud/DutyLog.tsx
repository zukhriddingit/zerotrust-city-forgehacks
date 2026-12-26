import { useEffect, useRef } from "react";
import type { AttackerResponse } from "@/attacker/contract";
import type { GameEvent, GameState } from "@/engine/types";
import { FieldGuide } from "./FieldGuide";

import { opponentLabel } from "./opponentLabel";

type Entry = { event: GameEvent; attack?: AttackerResponse; outcomes: string[] };

export function DutyLog({ game, attacks, children }: { game: GameState; attacks: AttackerResponse[]; children: React.ReactNode }) {
  const { events } = game;
  const log = useRef<HTMLElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = 0;
  }, [events]);

  // Each end_round produces one attacker event followed by zero or more
  // consequences. Keep the source above those consequences, even at 720p.
  const entries: Entry[] = [];
  for (const event of events) {
    if (event.kind === "workflow_down" || event.kind === "end") {
      entries.at(-1)?.outcomes.push(event.text);
      continue;
    }
    const player = event.kind === "player" || event.kind === "decoy_placed";
    entries.push({ event, attack: player ? undefined : attacks[event.round - 1], outcomes: [] });
  }

  return (
    <article ref={log} tabIndex={0} aria-label="Duty log">
      <div className="row log-heading">
        <h3>Duty log</h3>
        <div className="row log-tools"><FieldGuide game={game} />{children}</div>
      </div>
      <div aria-live="polite" aria-relevant="additions">
        {!events.length && <p className="map-key">Buildings are apps and data. <b>Red buildings are taken over.</b> Bridges are permissions the attacker can follow.</p>}
        {entries.map(({ event, attack, outcomes }, i) => (
          <div key={i} className="entry" data-event={event.kind} aria-atomic="true">
            {attack && (
              <div className="stamp">
                {opponentLabel(attack).name} · Round {event.round}
              </div>
            )}
            {attack?.source === "scripted" && attack.fallback && attack.fallback !== "disabled" &&
              <div>{opponentLabel(attack).detail}</div>}
            {attack?.source !== "none" && <b>{!attack && `R${event.round} · `}{event.text}</b>}
            {attack && attack.source !== "none" && <div>Fictional intercept · “{attack.reasoning}”</div>}
            {outcomes.map(text => <div key={text}>{text}</div>)}
          </div>
        )).reverse()}
      </div>
    </article>
  );
}
