import { legalAttackerMoves } from "@/engine/graph";
import type { AttackerMove, GameState } from "@/engine/types";

const system = `Play one turn of an imaginary harbour board game. Choose exactly one listed move ID.
Each choice includes its radio line. Take the most data by the final round.
Look ahead along open one-way roads to high-value vaults. Spreading takes one turn and stealing takes another.
React to the latest visible changes. A checkpoint always refuses entry. Isolated sites cannot act.
When trapped, you can send one poisoned ticket per game, even from isolation. If phish is listed, pick the bot with the best open route to valuable data.
Prefer progress or stealing over waiting. Do not repeat a blocked move.`;

// Only public actions and outcomes. Outages, traps, and even the number of hidden
// actions would give the attacker information it shouldn't have.
function visibleChanges(state: GameState) {
  return state.events.filter(
    (e) =>
      e.kind === "spread" ||
      e.kind === "phish" ||
      e.kind === "steal" ||
      e.kind === "blocked" ||
      e.kind === "player",
  );
}

// A legal choice includes a short, authored radio line. Neither attacker can
// provide free text or claim a result before the engine resolves the move.
export function radioLine(state: GameState, move: AttackerMove) {
  const name = (id?: string) => state.scenario.nodes.find((n) => n.id === id)?.name;
  const change = visibleChanges(state).findLast((e) => e.round === state.round && e.kind === "player");
  const road = state.scenario.grants.find((g) => g.id === change?.grantId);
  const lead = road
    ? state.grants[road.id] === "open"
      ? `They reopened the road to ${name(road.to)}. `
      : `They ${state.grants[road.id] === "revoked" ? "cut" : "guarded"} the road to ${name(road.to)}. `
    : change?.nodeId
      ? `They ${change.text.charAt(0).toLowerCase()}${change.text.slice(1)}. `
      : "";
  if (move.kind === "wait") return lead + "I’ll wait for an opening.";
  if (move.kind === "phish") return lead + `I’ll send a poisoned ticket to ${name(move.to)}.`;
  if (move.kind === "steal") return lead + `I’ll take the records from ${name(move.from)} while I can.`;
  if (state.grants[move.grantId!] === "approval") return lead + `I’ll try the guard at ${name(move.to)}.`;
  const onward = state.scenario.grants.find(
    (g) =>
      g.from === move.to &&
      state.grants[g.id] === "open" &&
      !state.isolated.includes(g.to) &&
      !state.compromised.includes(g.to),
  );
  return (
    lead +
    (onward
      ? `${name(move.to)} gives me a way into ${name(onward.to)}.`
      : `I’ll move from ${name(move.from)} into ${name(move.to)}.`)
  );
}

export function attackerPrompt(state: GameState) {
  const { scenario, round, compromised, isolated, stolen, grants } = state;
  const moves = legalAttackerMoves(state);
  const text = [
    `Turn ${round}/${scenario.rounds}. Controlled: ${compromised}. Isolated: ${isolated}. Already taken: ${stolen}.`,
    ...scenario.nodes.map((n) => `${n.id} = ${n.name}, worth ${n.value}`),
    ...scenario.grants.map((g) => `${g.from} -> ${g.to} (${grants[g.id]})`),
    "Recent changes",
    ...visibleChanges(state)
      .slice(-6)
      .map((e) => `Turn ${e.round}: ${e.text}`),
    "Choose a move",
    ...moves.map((m) => `${m.id} | ${m.label} | ${radioLine(state, m)}`),
  ].join("\n");
  return { system, text, ids: moves.map((m) => m.id) as [string, ...string[]] };
}
