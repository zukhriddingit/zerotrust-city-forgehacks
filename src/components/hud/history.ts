import { applyCommand, createGame } from "@/engine/game";
import { workflowHealth } from "@/engine/graph";
import type { Command, GameState, Scenario } from "@/engine/types";

// Count actual end-of-round service, excluding the score's early-win projection.
export function serviceHistory(scenario: Scenario, commands: Command[], costly?: { round: number; text: string } | null) {
  let game = createGame(scenario);
  const jobs = scenario.workflows.map(job => ({ job, down: 0, slow: 0 }));
  let rounds = 0;
  const effects: string[] = [];
  for (const command of commands) {
    const before = game;
    game = applyCommand(game, command);
    if (command.type === "player") {
      if (costly?.round === before.round && costly.text === game.events.at(-1)?.text) {
        for (const { job } of jobs) {
          const health = workflowHealth(game, job);
          if (health < workflowHealth(before, job)) effects.push(job.name + (health ? " slowed" : " stopped"));
        }
      }
      continue;
    }
    rounds++;
    for (const row of jobs) {
      const health = workflowHealth(game, row.job);
      if (health === 0) row.down++;
      if (health === 0.5) row.slow++;
    }
  }
  return { jobs, rounds, effects };
}

export function dataOutcome(game: GameState) {
  const { nodes } = game.scenario;
  const lost = (id: string) => game.stolen.includes(id);
  return {
    records: lost("customer-vault") ? "stolen" : "kept",
    secrets: lost("secrets-vault") ? "stolen" : "kept",
    stolen: nodes.filter(n => lost(n.id)).map(n => n.name),
    retained: nodes.filter(n => n.value > 0 && !lost(n.id)).map(n => n.name),
  };
}

export function riskyPermission(game: GameState) {
  const { nodes, grants } = game.scenario;
  const event = game.events.find(e => e.kind === "spread")
    ?? game.events.find(e => e.kind === "blocked" || e.kind === "decoy");
  if (!event) return game.scenario.id === "shared-keys" ?
    "The shared sign-in put Deploy Bot in reach at the start. The attacker never crossed a bridge." :
    "Ticket Desk could reach customer records through Identity Hub at the start. The attacker never crossed a bridge.";
  const road = grants.find(g => g.id === event.grantId)!;
  const name = (id: string) => nodes.find(n => n.id === id)!.name;
  const result = event.kind === "spread" ? "The attacker crossed this bridge" :
    event.kind === "blocked" ? "A human blocked entry" : "Your decoy caught the attacker";
  return name(road.from) + " → " + name(road.to) + ". " + result + " in round " + event.round + ".";
}
