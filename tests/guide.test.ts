import { expect, it } from "vitest";
import { scriptedMove } from "@/attacker/scripted";
import { accessGoal, bridge, checkpoint, checkpointImpact, guideStep, nextRepair, sharedHint, urgentSite } from "@/components/hud/guide";
import { flightStops, nextStop } from "@/components/scene/flight";
import { applyCommand, createGame } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import type { GameState } from "@/engine/types";
import { getScenario } from "@/scenarios";

const city = getScenario("first-breach")!;
const opening = createGame(city);
const guarded = applyCommand(opening, { type: "player", action: checkpoint });
const advance = (game: GameState) => applyCommand(game, {
  type: "end_round", attackerMoveId: scriptedMove(game, legalAttackerMoves(game)).id,
});

it("places the drone over the crossing and accounts for camera rotation", () => {
  const stops = flightStops(city);
  const desk = stops.find(s => s.id === "ticket-desk")!;
  const gate = nextStop(stops, desk, 0, 1, 0);
  expect(gate).toEqual({ ...bridge, x: -1.5, z: 0 });
  expect(nextStop(stops, desk, Math.PI, -1, 0)).toBe(gate);
  expect(nextStop(stops, desk, Math.PI / 2, 0, 1)).toBe(gate);
});

it("guides the real first checkpoint without spending points on travel or the preview", () => {
  expect(guideStep(opening, null, false)).toBe(1);
  expect(guideStep(opening, bridge, false)).toBe(2);
  expect(checkpointImpact(opening)).toEqual({
    from: 100, to: 5, name: "Customer support", full: 100, remaining: 50,
  });
  expect(opening).toEqual(createGame(city));
  expect(guideStep(guarded, bridge, false)).toBe(3);
  expect(checkpointImpact(guarded)).toEqual(checkpointImpact(opening));
  expect(guarded.actionPoints).toBe(1);
  expect(guideStep(advance(guarded), bridge, false)).toBe(0);
});

it("gets out of the way on skip, a detour, a different action or Shared Keys", () => {
  expect(guideStep(opening, null, true)).toBe(0);
  expect(guideStep(opening, { type: "node", id: "support-bot" }, false)).toBe(0);
  const revoked = applyCommand(opening, { type: "player", action: { type: "revoke", grantId: "g2" } });
  expect(guideStep(revoked, bridge, false)).toBe(0);
  expect(guideStep(createGame(getScenario("shared-keys")!), null, false)).toBe(0);
});

it("keeps the guide in sync with alternative previews before and after the checkpoint", () => {
  const cut = applyCommand(opening, { type: "player", action: { type: "revoke", grantId: "g2" } });
  expect(checkpointImpact(opening, cut)).toMatchObject({ from: 100, to: 5, full: 100, remaining: 0 });
  const restored = applyCommand(guarded, { type: "player", action: { type: "restore_grant", grantId: "g2" } });
  expect(checkpointImpact(guarded, restored)).toMatchObject({ from: 5, to: 100, full: 50, remaining: 100 });
  expect(checkpointImpact(guarded)).toMatchObject({ from: 100, to: 5, full: 100, remaining: 50 });
});

it("follows the actual breach and ticket, then guides isolation, cleaning and reconnection", () => {
  const spread = advance(guarded);
  expect(urgentSite(spread)).toBe("billing-bot");
  const isolated = applyCommand(spread, { type: "player", action: nextRepair(spread, "billing-bot")! });
  expect(urgentSite(isolated)).toBeUndefined();
  let game = advance(isolated);
  const target = urgentSite(game)!;
  expect(target).toBe("deploy-bot");
  for (const type of ["isolate", "clean", "reconnect"]) {
    const action = nextRepair(game, target)!;
    expect(action).toEqual({ type, nodeId: target });
    game = applyCommand(game, { type: "player", action });
    if (!game.actionPoints) game = advance(game);
  }
  expect(nextRepair(game, target)).toBeNull();
  expect(urgentSite(game)).not.toBe(target);
});

it("offers the unused route and the actual ticket victim as opt-in Shared Keys hints", () => {
  const shared = createGame(getScenario("shared-keys")!);
  expect(sharedHint(opening)).toBeNull();
  expect(sharedHint(shared)).toContain("Shared Key → Deploy Bot");
  const cut = applyCommand(shared, { type: "player", action: { type: "revoke", grantId: "s2" } });
  expect(sharedHint(cut)).toContain("Ticket Desk");
  const ready = applyCommand(cut, { type: "player", action: { type: "require_approval", grantId: "s3" } });
  expect(sharedHint(ready)).toContain("End the round");
  expect(sharedHint(advance(ready))).toContain("Isolate Billing Bot");
  const other = applyCommand(ready, { type: "end_round", attackerMoveId: "phish:deploy-bot" });
  expect(sharedHint(other)).toContain("Isolate Deploy Bot");
});

it("requires containment, revocation and working services for the optional goal only", () => {
  expect(accessGoal(opening)).toBeNull();
  const shared = createGame(getScenario("shared-keys")!);
  expect(accessGoal(shared)).toMatchObject({ extra: { id: "s2" }, removed: false, working: 3 });
  const end: GameState = { ...shared, status: "contained", compromised: [] };
  const goal = (grants: GameState["grants"]) => accessGoal({ ...end, grants: { ...end.grants, ...grants } });
  expect(goal({ s2: "approval" })?.achieved).toBe(false);
  expect(goal({ s2: "revoked", s3: "approval" })?.achieved).toBe(true);
  expect(goal({ s2: "revoked", s3: "revoked" })).toMatchObject({ achieved: false, working: 2 });
  expect(accessGoal({ ...shared, status: "finished", grants: { ...shared.grants, s2: "revoked" } })?.achieved).toBe(false);
  expect(sharedHint(end)).toBeNull();
});

const sharedCut = applyCommand(createGame(getScenario("shared-keys")!), {
  type: "player", action: { type: "revoke", grantId: "s2" },
});
const sharedGuarded = applyCommand(sharedCut, {
  type: "player", action: { type: "require_approval", grantId: "s3" },
});

it("skips a clean site until its breached neighbour is offline or the bridge is guarded", () => {
  let game = applyCommand(sharedGuarded, { type: "end_round", attackerMoveId: "wait" });
  game = applyCommand(game, { type: "player", action: { type: "isolate", nodeId: "shared-key" } });
  game = applyCommand(game, { type: "end_round", attackerMoveId: "wait" });
  game = applyCommand(game, { type: "player", action: { type: "clean", nodeId: "shared-key" } });
  expect(nextRepair(game, "shared-key")).toBeNull();
  expect(sharedHint(game)).not.toContain("Reconnect");
  const guardedBridge = applyCommand(game, { type: "player", action: { type: "require_approval", grantId: "s1" } });
  expect(nextRepair(guardedBridge, "shared-key")?.type).toBe("reconnect");
  game = applyCommand(game, { type: "end_round", attackerMoveId: "wait" });
  expect(urgentSite(game)).toBe("support-bot");
  expect(sharedHint(game)).toContain("Isolate Support Bot");
  game = applyCommand(game, { type: "player", action: { type: "isolate", nodeId: "support-bot" } });
  expect(nextRepair(game, "shared-key")?.type).toBe("reconnect");
});

for (const start of [guarded, sharedGuarded]) {
  it(`contains every legal attack following repair advice on ${start.scenario.name}`, () => {
    function explore(game: GameState, history: string[]): number {
      if (game.status !== "playing") {
        expect(game.status, history.join(", ")).toBe("contained");
        return 1;
      }

      // Spend only the points the guide recommends, then branch on every reply, including waits.
      for (let site = urgentSite(game); site; site = urgentSite(game)) {
        const action = nextRepair(game, site)!;
        game = applyCommand(game, { type: "player", action });
      }
      let endings = 0;
      for (const { id } of legalAttackerMoves(game)) {
        const next = applyCommand(game, { type: "end_round", attackerMoveId: id });
        endings += explore(next, [...history, id]);
      }
      return endings;
    }
    const endings = explore(start, []);
    console.log(start.scenario.name, endings, "contained lines");
    expect(endings).toBeGreaterThan(1);
  });
}
