import { applyCommand, createGame } from "./game";
import { blastRadius, workflowHealth } from "./graph";
import type { Command, GameState, Scenario } from "./types";
import { scenarios } from "@/scenarios";

function output(game: GameState) {
  return game.scenario.workflows.reduce((sum, w) => sum + workflowHealth(game, w) * w.value, 0);
}

type Impact = { round: number; text: string; before: number; after: number; cost: number };

/** Compare consecutive frames of the actual replay, without guessing what
 * the attacker would have done in a different game. Costs are per round. */
export function debrief(commands: Command[], scenario: Scenario = scenarios[0]!) {
  let game = createGame(scenario);
  let mostUseful: Impact | null = null;
  let mostExpensive: Impact | null = null;
  let worstTheft = 0;
  let theft = "";
  for (const command of commands) {
    const next = applyCommand(game, command);
    const event = next.events[game.events.length]!;
    if (command.type === "player") {
      const before = blastRadius(game).percent;
      const after = blastRadius(next).percent;
      const cost = output(game) - output(next);
      const impact = { round: game.round, text: event.text, before, after, cost };
      if (before - after > (mostUseful ? mostUseful.before - mostUseful.after : 0)) mostUseful = impact;
      if (cost > (mostExpensive?.cost ?? 0)) mostExpensive = impact;
    } else if (event.kind === "steal") {
      const loss = scenario.nodes.find((n) => n.id === event.nodeId)!.value;
      if (loss > worstTheft) {
        worstTheft = loss;
        theft = `Round ${game.round} · ${event.text}.`;
      }
    }
    game = next;
  }
  const ticket = game.events.find((e) => e.kind === "phish");
  const turningPoint = ticket
    ? `Round ${ticket.round} · ${ticket.text}.`
    : mostUseful
      ? `Round ${mostUseful.round} · ${mostUseful.text}. Data in reach fell from ${mostUseful.before}% to ${mostUseful.after}%.`
      : theft ||
        (game.status === "contained" ? "You cleaned and reconnected every site." : "The breach stayed open.");
  const lesson =
    scenario.id === "shared-keys"
      ? "Give each bot its own identity. A shared key lets one hijacked bot use another bot’s access."
      : game.decoys.length
        ? "A decoy catches an intruder, but it also takes a real service out of use."
        : "Give each bot only the roads it needs. A single extra permission can open a path to the vault.";
  return { turningPoint, mostUseful, mostExpensive, lesson };
}
