import { ACTION_COST, applyCommand, whyNot } from "@/engine/game";
import { blastRadius, workflowHealth } from "@/engine/graph";
import type { GameState, PlayerAction } from "@/engine/types";
import { nameOf, type Decision } from "./replay";

const verbs = {
  require_approval: "Checkpoint", revoke: "Revoke", restore_grant: "Restore",
  isolate: "Isolate", clean: "Clean", reconnect: "Reconnect", deploy_decoy: "Swap for a decoy",
};

export function actionName(game: GameState, action: PlayerAction | null) {
  if (!action) return "Do nothing";
  if ("nodeId" in action) return verbs[action.type] + " · " + nameOf(game, action.nodeId);
  const road = game.scenario.grants.find(g => g.id === action.grantId)!;
  return verbs[action.type] + " · " + nameOf(game, road.from) + " → " + nameOf(game, road.to);
}

export function alternatives({ before, action }: Decision) {
  const options: (PlayerAction | null)[] = [];
  const target = (a: PlayerAction) => "grantId" in a ? a.grantId : a.nodeId;
  const add = (option: PlayerAction) => {
    if (action?.type === option.type && target(action) === target(option)) return;
    if (!whyNot(before, option)) options.push(option);
  };
  for (const type of ["require_approval", "revoke", "restore_grant"] as const) {
    for (const grant of before.scenario.grants) add({ type, grantId: grant.id });
  }
  for (const type of ["isolate", "clean", "reconnect", "deploy_decoy"] as const) {
    for (const node of before.scenario.nodes) add({ type, nodeId: node.id });
  }
  if (action) options.push(null);
  return options;
}

// Prefer comparing two defences on the same bridge, or the first critical
// bridge if the player passed. Never offer an unaffordable alternative.
export function defaultOption({ before, action }: Decision, options: (PlayerAction | null)[]) {
  const bridge = action && "grantId" in action ? action.grantId :
    before.scenario.id === "first-breach" ? "g2" : "s2";
  return Math.max(0, options.findIndex(a => a && "grantId" in a && a.grantId === bridge));
}

// A pass spends nothing and every comparison stops before the attacker moves.
export function snapshot(before: GameState, action: PlayerAction | null) {
  const state = action ? applyCommand(before, { type: "player", action }) : before;
  return {
    cost: action ? ACTION_COST[action.type] : 0,
    reach: blastRadius(state).percent,
    jobs: state.scenario.workflows.map(job => workflowHealth(state, job) * 100),
  };
}
