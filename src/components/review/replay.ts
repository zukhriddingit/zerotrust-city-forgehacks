import type { AttackerResponse } from "@/attacker/contract";
import { scriptedMove } from "@/attacker/scripted";
import { applyCommand, createGame, score } from "@/engine/game";
import { blastRadius, legalAttackerMoves } from "@/engine/graph";
import type { AttackerMove, Command, GameState, PlayerAction, Scenario } from "@/engine/types";
import { opponentLabel } from "../hud/opponentLabel";

export type Decision = { before: GameState; action: PlayerAction | null };
export type Turn = {
  before: GameState;
  after: GameState;
  choices: AttackerMove[];
  selected: AttackerMove;
};

// Replay recorded commands exactly once. An unfinished round contributes no attack.
export function reviewRun(scenario: Scenario, commands: Command[]) {
  const turns: Turn[] = [];
  const decisions: Decision[] = [];
  let game = createGame(scenario);
  for (const command of commands) {
    const before = game;
    game = applyCommand(before, command);
    if (command.type === "player") {
      decisions.push({ before, action: command.action });
      continue;
    }
    if (before.actionPoints === scenario.actionPoints) decisions.push({ before, action: null });
    const choices = legalAttackerMoves(before);
    const selected = choices.find(m => m.id === command.attackerMoveId)!;
    turns.push({ before, after: game, choices, selected });
  }
  return { turns, decisions };
}

export function nameOf(game: GameState, id: string) {
  return game.scenario.nodes.find(n => n.id === id)!.name;
}

export function describeChoice(game: GameState, move: AttackerMove) {
  const name = (id: string) => nameOf(game, id);
  switch (move.kind) {
    case "spread": {
      const road = game.scenario.grants.find(g => g.id === move.grantId)!;
      const jobs = game.scenario.workflows.filter(w => w.grants.includes(road.id)).map(w => w.name);
      const scope = { read: "read data", write: "change data", admin: "manage the service" }[road.scope];
      return {
        title: name(road.from) + " → " + name(road.to),
        detail: "Permission to " + scope + ". " +
          (jobs.length ? "Used for " + jobs.join(", ").toLowerCase() + "." : "No job needs it.") +
          (game.grants[road.id] === "approval" ? " A human guards this bridge." : ""),
      };
    }
    case "phish": {
      const exits = game.scenario.grants.filter(g => g.from === move.to);
      const job = game.scenario.workflows.find(w => exits.some(g => w.grants.includes(g.id)));
      return {
        title: "Fake ticket → " + name(move.to!),
        detail: "A trapped attacker can bypass bridges and hijack this bot" +
          (job ? " used for " + job.name.toLowerCase() : "") + ".",
      };
    }
    case "steal":
      return { title: "Steal from " + name(move.from!), detail: "The attacker already controls this site. Copying its data takes a separate move." };
    case "wait":
      return { title: "Wait", detail: "Take no action this turn." };
  }
}

export function summarizeTurn(turn: Turn, attack: AttackerResponse) {
  const { before, after, choices, selected } = turn;
  const event = after.events[before.events.length]!;
  const forced = choices.length === 1 && selected.kind === "wait";
  const label = opponentLabel(attack);
  const fallback = attack.source === "scripted" && attack.fallback && attack.fallback !== "disabled";
  return {
    source: label.name + " · " + (fallback ? "Fallback · " : "") + label.detail,
    outcome: forced ? "Forced pass. No other move was legal." :
      selected.kind === "wait" ? "Voluntary wait. Other moves were available." : event.text,
    reach: [blastRadius(before).percent, blastRadius(after).percent],
    stolen: [100 - score(before).safety, 100 - score(after).safety],
  };
}

// Compare one completed model decision on its original board. Never feed
// the alternative into the next round or count a forced pass as a match.
export function compareWithScript(turn: Turn, attack: AttackerResponse) {
  if (attack.source !== "model" || turn.choices.length < 2) return null;
  const { before, choices, selected } = turn;
  const move = scriptedMove(before, choices);
  const result = applyCommand(before, { type: "end_round", attackerMoveId: move.id });
  return {
    same: move.id === selected.id,
    title: describeChoice(before, move).title,
    reach: blastRadius(result).percent,
    stolen: 100 - score(result).safety,
  };
}
