import { describe, expect, it } from "vitest";
import { scriptedMove } from "@/attacker/scripted";
import { applyCommand, createGame, previewAction, replay, score } from "@/engine/game";
import { blastRadius, legalAttackerMoves } from "@/engine/graph";
import type { Command, GameState, PlayerAction } from "@/engine/types";
import { scenarios } from "@/scenarios";

const scenario = scenarios[0]!;
const act = (state: GameState, action: PlayerAction) => applyCommand(state, { type: "player", action });

/** Plays a plan (one list of actions per round) against the scripted attacker. */
function play(plan: PlayerAction[][]) {
  let state = createGame(scenario);
  const commands: Command[] = [];
  const run = (command: Command) => {
    state = applyCommand(state, command);
    commands.push(command);
  };
  while (state.status === "playing") {
    for (const action of plan[state.round - 1] ?? []) run({ type: "player", action });
    run({ type: "end_round", attackerMoveId: scriptedMove(state, legalAttackerMoves(state)).id });
  }
  return { state, commands };
}

const respond: PlayerAction[][] = [
  [{ type: "isolate", nodeId: "ticket-desk" }],
  [{ type: "isolate", nodeId: "deploy-bot" }],
  [{ type: "clean", nodeId: "deploy-bot" }, { type: "reconnect", nodeId: "deploy-bot" }],
  [{ type: "clean", nodeId: "ticket-desk" }, { type: "require_approval", grantId: "g1" }],
  [{ type: "isolate", nodeId: "support-bot" }],
  [{ type: "clean", nodeId: "support-bot" }, { type: "reconnect", nodeId: "support-bot" }],
  [{ type: "reconnect", nodeId: "ticket-desk" }, { type: "restore_grant", grantId: "g1" }],
];

describe("scenarios", () => {
  it.each(scenarios)("$id only points at things that exist", (s) => {
    const nodes = new Set(s.nodes.map((n) => n.id));
    const grants = new Set(s.grants.map((g) => g.id));
    expect(s.compromised.every((id) => nodes.has(id))).toBe(true);
    expect(s.grants.every((g) => nodes.has(g.from) && nodes.has(g.to))).toBe(true);
    expect(s.workflows.every((w) => w.grants.every((id) => grants.has(id)))).toBe(true);
  });
});

describe("blast radius", () => {
  it("starts with everything in reach and drops when a key building is isolated", () => {
    const state = createGame(scenario);
    expect(blastRadius(state).percent).toBe(100);
    expect(previewAction(state, { type: "isolate", nodeId: "ticket-desk" })?.percent).toBe(0);
  });

  it("does not follow roads that need approval", () => {
    const state = act(createGame(scenario), { type: "require_approval", grantId: "g2" });
    expect(blastRadius(state).nodes).not.toContain("identity-hub");
  });
});

describe("rounds", () => {
  it("rejects moves the attacker is not allowed to make", () => {
    expect(() => applyCommand(createGame(scenario), { type: "end_round", attackerMoveId: "steal:customer-vault" })).toThrow();
  });

  it("rejects actions the player cannot afford", () => {
    const state = act(createGame(scenario), { type: "isolate", nodeId: "ticket-desk" });
    expect(() => act(state, { type: "revoke", grantId: "g2" })).toThrow("Not enough action points.");
  });

  it("catches the attacker in a decoy without naming the decoy in its options", () => {
    const state = act(createGame(scenario), { type: "deploy_decoy", nodeId: "identity-hub" });
    const move = legalAttackerMoves(state).find((m) => m.to === "identity-hub")!;
    expect(move.label.toLowerCase()).not.toContain("decoy");
    const after = applyCommand(state, { type: "end_round", attackerMoveId: move.id });
    expect(after.isolated).toContain("ticket-desk");
    expect(after.compromised).not.toContain("identity-hub");
  });

  it("replays to exactly the same result", () => {
    const { state, commands } = play(respond);
    expect(replay(scenario, commands)).toEqual(state);
  });
});

describe("balance", () => {
  const nothing = score(play([]).state).total;
  const lockdown = score(play([[{ type: "isolate", nodeId: "ticket-desk" }]]).state).total;
  const response = play(respond).state;

  it("rewards a real response over a lockdown, and a lockdown over doing nothing", () => {
    expect(response.status).toBe("contained");
    expect(score(response).total).toBeGreaterThan(lockdown);
    expect(lockdown).toBeGreaterThan(nothing);
  });
});
