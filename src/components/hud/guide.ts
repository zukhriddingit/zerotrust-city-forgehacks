import { applyCommand, createGame, whyNot } from "@/engine/game";
import { blastRadius, workflowHealth } from "@/engine/graph";
import type { GameState, PlayerAction } from "@/engine/types";
import type { Selection } from "@/store";

export const bridge = { type: "grant", id: "g2" } as const;
export const checkpoint = { type: "require_approval", grantId: bridge.id } as const;
export const route = ["ticket-desk", "identity-hub", "customer-vault"];

export function guideStep(game: GameState, selection: Selection, skipped: boolean) {
  if (skipped || game.scenario.id !== "first-breach" || game.round !== 1) return 0;
  if (selection && selection.id !== bridge.id) return 0;
  if (!game.events.length) return selection ? 2 : 1;
  return game.events.length === 1 && game.grants[bridge.id] === "approval" ? 3 : 0;
}

// Compare a hovered alternative with the current position. Otherwise show
// the tutorial checkpoint and its immediate result, even after placing it.
export function checkpointImpact(game: GameState, preview?: GameState) {
  const before = preview ? game : createGame(game.scenario);
  const after = preview ?? (game.grants[bridge.id] === "approval"
    ? game : applyCommand(before, { type: "player", action: checkpoint }));
  const job = game.scenario.workflows.find(w => w.grants.includes(bridge.id))!;
  return {
    from: blastRadius(before).percent, to: blastRadius(after).percent, name: job.name,
    full: workflowHealth(before, job) * 100, remaining: workflowHealth(after, job) * 100,
  };
}

export function nextRepair(game: GameState, nodeId: string): PlayerAction | null {
  const infected = game.compromised.includes(nodeId);
  const offline = game.isolated.includes(nodeId);
  if (infected) return { type: offline ? "clean" : "isolate", nodeId };
  if (!offline) return null;
  // Reconnecting would let an online attacker walk straight back in.
  const exposed = game.scenario.grants.some(({ id, from, to }) =>
    to === nodeId && game.grants[id] === "open" &&
    game.compromised.includes(from) && !game.isolated.includes(from),
  );
  return exposed ? null : { type: "reconnect", nodeId };
}

export function urgentSite(game: GameState) {
  const latest = game.events.findLast(e => e.kind === "spread" || e.kind === "phish");
  const sites = [latest?.nodeId, ...game.compromised, ...game.isolated];
  return sites.find(id => {
    const action = id && nextRepair(game, id);
    return action && !whyNot(game, action);
  });
}

// Optional challenge only. A job behind a checkpoint is still doing work.
export function accessGoal(game: GameState) {
  if (game.scenario.id !== "shared-keys") return null;
  const { grants, workflows } = game.scenario;
  const extra = grants.find(g => !workflows.some(w => w.grants.includes(g.id)))!;
  const removed = game.grants[extra.id] === "revoked";
  const working = workflows.filter(w => workflowHealth(game, w) > 0).length;
  return {
    extra, removed, working, jobs: workflows.length,
    achieved: game.status === "contained" && removed && working === workflows.length,
  };
}

// Shared Keys gives a specific suggestion only inside the optional hint.
export function sharedHint(game: GameState) {
  const goal = accessGoal(game);
  if (!goal || game.status !== "playing") return null;
  if (game.actionPoints === 0) return "End the round. Check the duty log to see where the attacker went.";
  if (game.round === 1 && !goal.removed) {
    return "Inspect Shared Key → Deploy Bot. No job uses that permission. Revoking it cuts one route without delaying anyone.";
  }
  if (game.round === 1 && game.grants.s3 === "open") {
    return "Support Bot can still reach Ticket Desk. Try a checkpoint there to keep replies moving.";
  }
  const id = urgentSite(game);
  if (id) {
    const site = game.scenario.nodes.find(n => n.id === id)!;
    if (!game.isolated.includes(id)) return "Isolate " + site.name + " to stop it using its bridges.";
    if (game.compromised.includes(id)) return "Clean " + site.name + " while it’s offline.";
    return "Reconnect " + site.name + " now that it’s clean.";
  }
  if (!goal.removed) return "No job needs Shared Key → Deploy Bot. Revoke that permission for the optional goal.";
  if (game.compromised.length) return "Isolation costs two points. Check the red routes before ending the round.";
  return goal.working < goal.jobs ? "Inspect the stopped jobs. Reopen the bridges they need if it’s safe." :
    "Every site is back online. End the round to win.";
}
