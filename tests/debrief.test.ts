import { expect, it } from "vitest";
import { debrief } from "@/engine/debrief";
import { createGame, replay } from "@/engine/game";
import { blastRadius, legalAttackerMoves, workflowHealth } from "@/engine/graph";
import { scenarios } from "@/scenarios";

it("distinguishes the most useful cut from the most expensive one", () => {
  const report = debrief([
    { type: "player", action: { type: "require_approval", grantId: "g2" } },
    { type: "player", action: { type: "revoke", grantId: "g3" } },
  ]);
  expect(report.mostUseful).toMatchObject({ before: 100, after: 5, cost: 1.5 });
  expect(report.mostExpensive).toMatchObject({ cost: 4, after: 0 });
  expect(report.turningPoint).toContain("100% to 5%");
});

it("reports a real theft when there was no defence", () => {
  const report = debrief(
    ["spread:g2", "spread:g6", "steal:customer-vault"].map((attackerMoveId) => ({
      type: "end_round",
      attackerMoveId,
    })),
  );
  expect(report.turningPoint).toContain("Round 3 · Data stolen from Customer Vault");
  expect(report.mostExpensive).toBeNull();
});

it("cutting the unused shared identity protects Deploy Bot without stopping a job", () => {
  const scenario = scenarios[1]!;
  expect(scenario.nodes.length).toBeGreaterThanOrEqual(10);
  expect(scenario.nodes.length).toBeLessThanOrEqual(12);
  const game = createGame(scenario);
  expect(legalAttackerMoves(game).some((m) => m.to === "deploy-bot")).toBe(true);
  const next = replay(scenario, [{ type: "player", action: { type: "revoke", grantId: "s2" } }]);
  expect(blastRadius(next).nodes).not.toContain("deploy-bot");
  expect(scenario.workflows.every((w) => workflowHealth(next, w) === 1)).toBe(true);
  expect(next.actionPoints).toBe(game.actionPoints - 1);
  expect(debrief([], scenario).lesson).toContain("shared key");
});
