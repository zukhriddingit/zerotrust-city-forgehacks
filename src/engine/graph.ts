import type { AttackerMove, GameState, Grant, Workflow } from "./types";

const nodeOf = (state: GameState, id: string) => state.scenario.nodes.find((n) => n.id === id);

/** True when nothing cuts this road off. Approval roads are usable by people, not by the attacker. */
export function isConnected(state: GameState, grant: Grant) {
  return (
    state.grants[grant.id] !== "revoked" &&
    !state.isolated.includes(grant.from) &&
    !state.isolated.includes(grant.to)
  );
}

/** 1 = running, 0.5 = slowed by a human checkpoint, 0 = down. */
export function workflowHealth(state: GameState, workflow: Workflow): 0 | 0.5 | 1 {
  let health: 0.5 | 1 = 1;
  for (const id of workflow.grants) {
    const grant = state.scenario.grants.find((g) => g.id === id);
    if (!grant || !isConnected(state, grant)) return 0;
    // A decoy replaces the real building, so real work cannot pass through it.
    if (state.decoys.includes(grant.from) || state.decoys.includes(grant.to)) return 0;
    if (state.grants[id] === "approval") health = 0.5;
  }
  return health;
}

/** Data in reach along open roads. A fresh poisoned ticket can start a new route. */
export function blastRadius(state: GameState) {
  const reached = new Set(state.compromised.filter((id) => !state.isolated.includes(id)));
  const queue = [...reached];
  while (queue.length > 0) {
    const current = queue.shift()!;
    // A decoy is a dead end: entering it catches the attacker.
    if (state.decoys.includes(current) && !state.compromised.includes(current)) continue;
    for (const grant of state.scenario.grants) {
      if (grant.from !== current || reached.has(grant.to)) continue;
      if (state.grants[grant.id] !== "open" || !isConnected(state, grant)) continue;
      reached.add(grant.to);
      queue.push(grant.to);
    }
  }
  const total = state.scenario.nodes.reduce((sum, n) => sum + n.value, 0);
  const exposed = state.scenario.nodes
    .filter((n) => reached.has(n.id) && !state.decoys.includes(n.id))
    .reduce((sum, n) => sum + n.value, 0);
  return { nodes: [...reached], percent: total === 0 ? 0 : Math.round((exposed / total) * 100) };
}

/** The only moves the attacker may make. The model picks an id from this list and nothing else. */
export function legalAttackerMoves(state: GameState): AttackerMove[] {
  const moves: AttackerMove[] = [];
  for (const id of state.compromised) {
    if (state.isolated.includes(id)) continue;
    const node = nodeOf(state, id);
    if (!node) continue;
    if (node.value > 0 && !state.stolen.includes(id)) {
      moves.push({ id: `steal:${id}`, kind: "steal", from: id, label: `Steal data from ${node.name} (worth ${node.value})` });
    }
    for (const grant of state.scenario.grants) {
      if (grant.from !== id || state.compromised.includes(grant.to) || !isConnected(state, grant)) continue;
      // A guard refuses the same intruder until the player changes this road.
      const lastChange = state.events.findLast(
        (e) => e.grantId === grant.id && (e.kind === "blocked" || e.kind === "player"),
      );
      if (lastChange?.kind === "blocked") continue;
      const target = nodeOf(state, grant.to);
      if (!target) continue;
      const guard = state.grants[grant.id] === "approval" ? ", needs human approval" : "";
      moves.push({
        id: `spread:${grant.id}`,
        kind: "spread",
        from: id,
        to: grant.to,
        grantId: grant.id,
        label: `Use ${node.name}'s ${grant.scope} access to enter ${target.name} (${target.kind}, data worth ${target.value}${guard})`,
      });
    }
  }
  // A checkpoint can be tried, but it isn't an open route. The ticket
  // comes from outside the road network, even when every breach is offline.
  const canAdvance = moves.some(
    (m) => m.kind === "steal" || (m.kind === "spread" && state.grants[m.grantId!] === "open"),
  );
  const ticketSpent = state.events.some((e) => e.kind === "phish");
  if (state.status === "playing" && state.compromised.length > 0 && !canAdvance && !ticketSpent) {
    for (const node of state.scenario.nodes) {
      if (node.kind !== "agent" || !state.scenario.phishTargets.includes(node.id)) continue;
      if (state.isolated.includes(node.id) || state.compromised.includes(node.id)) continue;
      moves.push({
        id: `phish:${node.id}`,
        kind: "phish",
        to: node.id,
        label: `Send a poisoned ticket to compromise ${node.name}`,
      });
    }
  }
  moves.push({ id: "wait", kind: "wait", label: "Wait and stay quiet" });
  return moves;
}
