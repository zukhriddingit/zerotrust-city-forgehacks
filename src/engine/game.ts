import { blastRadius, legalAttackerMoves, workflowHealth } from "./graph";
import type { Command, GameEvent, GameState, PlayerAction, Scenario } from "./types";

export const ACTION_COST: Record<PlayerAction["type"], number> = {
  revoke: 1,
  require_approval: 1,
  restore_grant: 1,
  isolate: 2,
  clean: 1,
  reconnect: 1,
  deploy_decoy: 2,
};

export function createGame(scenario: Scenario): GameState {
  return {
    scenario,
    round: 1,
    actionPoints: scenario.actionPoints,
    status: "playing",
    grants: Object.fromEntries(scenario.grants.map((g) => [g.id, "open" as const])),
    compromised: [...scenario.compromised],
    isolated: [],
    decoys: [],
    stolen: [],
    earned: 0,
    possible: 0,
    events: [],
  };
}

const nameOf = (state: GameState, id: string) => state.scenario.nodes.find((n) => n.id === id)?.name ?? id;

/** Returns a reason the action is not allowed, or null when it is fine. */
export function whyNot(state: GameState, action: PlayerAction): string | null {
  if (state.status !== "playing") return "The game is over.";
  if (state.actionPoints < ACTION_COST[action.type]) return "Not enough action points.";
  if ("grantId" in action) {
    const status = state.grants[action.grantId];
    if (!Object.hasOwn(state.grants, action.grantId)) return "Unknown road.";
    if (action.type === "revoke" && status === "revoked") return "Already revoked.";
    if (action.type === "require_approval" && status !== "open") return "Only an open road can get a checkpoint.";
    if (action.type === "restore_grant" && status === "open") return "Already open.";
    return null;
  }
  const node = state.scenario.nodes.find((n) => n.id === action.nodeId);
  if (!node) return "Unknown building.";
  const isolated = state.isolated.includes(node.id);
  if (action.type === "isolate" && isolated) return "Already isolated.";
  if (action.type === "reconnect" && !isolated) return "Not isolated.";
  if (action.type === "clean" && !state.compromised.includes(node.id)) return "Nothing to clean here.";
  if (action.type === "clean" && !isolated) return "Isolate it first.";
  if (action.type === "deploy_decoy") {
    if (node.kind !== "service") return "Decoys go on service buildings.";
    if (state.decoys.includes(node.id)) return "Already a decoy.";
    if (state.compromised.includes(node.id)) return "Too late, it is compromised.";
  }
  return null;
}

function applyPlayer(state: GameState, action: PlayerAction): GameState {
  const problem = whyNot(state, action);
  if (problem) throw new Error(problem);
  const next = { ...state, actionPoints: state.actionPoints - ACTION_COST[action.type] };
  let text = "";
  if ("grantId" in action) {
    const grant = state.scenario.grants.find((g) => g.id === action.grantId)!;
    const road = `${nameOf(state, grant.from)} to ${nameOf(state, grant.to)}`;
    const status = action.type === "revoke" ? "revoked" : action.type === "require_approval" ? "approval" : "open";
    next.grants = { ...state.grants, [grant.id]: status };
    text = { revoked: `Revoked access: ${road}`, approval: `Checkpoint added: ${road}`, open: `Restored access: ${road}` }[status];
  } else if (action.type === "isolate") {
    next.isolated = [...state.isolated, action.nodeId];
    text = `Isolated ${nameOf(state, action.nodeId)}`;
  } else if (action.type === "clean") {
    next.compromised = state.compromised.filter((id) => id !== action.nodeId);
    text = `Cleaned ${nameOf(state, action.nodeId)}`;
  } else if (action.type === "reconnect") {
    next.isolated = state.isolated.filter((id) => id !== action.nodeId);
    text = `Reconnected ${nameOf(state, action.nodeId)}`;
  } else {
    next.decoys = [...state.decoys, action.nodeId];
    text = `Decoy placed at ${nameOf(state, action.nodeId)}`;
  }
  next.events = [
    ...state.events,
    {
      round: state.round,
      kind: action.type === "deploy_decoy" ? "decoy_placed" : "player",
      text,
      nodeId: "nodeId" in action ? action.nodeId : undefined,
      grantId: "grantId" in action ? action.grantId : undefined,
    },
  ];
  return next;
}

function endRound(state: GameState, attackerMoveId: string): GameState {
  if (state.status !== "playing") throw new Error("The game is over.");
  const move = legalAttackerMoves(state).find((m) => m.id === attackerMoveId);
  if (!move) throw new Error(`Illegal attacker move: ${attackerMoveId}`);

  const next: GameState = { ...state };
  const events: GameEvent[] = [];
  const round = state.round;

  if (move.kind === "steal") {
    next.stolen = [...state.stolen, move.from!];
    events.push({ round, kind: "steal", text: `Data stolen from ${nameOf(state, move.from!)}`, nodeId: move.from });
  } else if (move.kind === "phish") {
    next.compromised = [...state.compromised, move.to!];
    events.push({ round, kind: "phish", text: `A poisoned ticket compromised ${nameOf(state, move.to!)}`, nodeId: move.to });
  } else if (move.kind === "spread" && state.grants[move.grantId!] === "approval") {
    events.push({ round, kind: "blocked", text: `A human refused entry to ${nameOf(state, move.to!)}`, nodeId: move.to, grantId: move.grantId });
  } else if (move.kind === "spread" && state.decoys.includes(move.to!)) {
    // The decoy exposes the agent that walked into it, so that agent is cut off for free.
    next.isolated = [...state.isolated, move.from!];
    events.push({ round, kind: "decoy", text: `Decoy caught ${nameOf(state, move.from!)}. It is now isolated.`, nodeId: move.to, grantId: move.grantId });
  } else if (move.kind === "spread") {
    next.compromised = [...state.compromised, move.to!];
    events.push({ round, kind: "spread", text: `${nameOf(state, move.to!)} is compromised`, nodeId: move.to, grantId: move.grantId });
  } else {
    events.push({ round, kind: "wait", text: "The attacker is waiting" });
  }

  for (const workflow of state.scenario.workflows) {
    const health = workflowHealth(next, workflow);
    next.possible += workflow.value;
    next.earned += workflow.value * health;
    if (health === 0) events.push({ round, kind: "workflow_down", text: `Down · ${workflow.name}` });
  }

  // Containment means the attacker is gone and every building is back online.
  if (next.compromised.length === 0 && next.isolated.length === 0) {
    next.status = "contained";
    const roundsLeft = state.scenario.rounds - round;
    for (const workflow of state.scenario.workflows) {
      next.possible += workflow.value * roundsLeft;
      next.earned += workflow.value * workflowHealth(next, workflow) * roundsLeft;
    }
  } else if (round >= state.scenario.rounds) {
    next.status = "finished";
  }
  if (next.status !== "playing") {
    events.push({ round, kind: "end", text: next.status === "contained" ? "Attack contained" : "Time is up" });
  } else {
    next.round = round + 1;
    next.actionPoints = state.scenario.actionPoints;
  }
  next.events = [...state.events, ...events];
  return next;
}

export function applyCommand(state: GameState, command: Command): GameState {
  return command.type === "player" ? applyPlayer(state, command.action) : endRound(state, command.attackerMoveId);
}

/** Same scenario plus same commands always gives the same state. */
export function replay(scenario: Scenario, commands: Command[]): GameState {
  return commands.reduce(applyCommand, createGame(scenario));
}

const TIMEOUT_SCORE_CAP = 70;

export function score(state: GameState) {
  const total = state.scenario.nodes.reduce((sum, n) => sum + n.value, 0);
  const lost = state.scenario.nodes.filter((n) => state.stolen.includes(n.id)).reduce((sum, n) => sum + n.value, 0);
  const safety = total === 0 ? 100 : Math.round((1 - lost / total) * 100);
  const uptime = state.possible === 0 ? 100 : Math.round((state.earned / state.possible) * 100);
  const weighted = Math.round(safety * 0.6 + uptime * 0.4);
  const capped = state.status === "finished" && weighted > TIMEOUT_SCORE_CAP;
  return { safety, uptime, total: capped ? TIMEOUT_SCORE_CAP : weighted, capped };
}

/** What the blast radius would be after this action. Drives the hover preview. */
export function previewAction(state: GameState, action: PlayerAction) {
  return whyNot(state, action) ? null : blastRadius(applyPlayer(state, action));
}
