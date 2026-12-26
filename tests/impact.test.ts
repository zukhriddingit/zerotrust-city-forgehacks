import { expect, it } from "vitest";
import { createGame } from "@/engine/game";
import { getScenario } from "@/scenarios";
import { jobImpact, previewImpact } from "@/components/hud/impact";
import { checkpoint } from "@/components/hud/guide";

const first = createGame(getScenario("first-breach")!);
const jobs = first.scenario.workflows;

it("shows reach and the real cost of human approval without spending a point", () => {
  const { after, percent } = previewImpact(first, checkpoint)!;
  expect(percent).toBe(5);
  expect(jobImpact(first, jobs[0]!, after)).toMatchObject({ status: "100% → 50%", detail: "Slower replies" });
  expect(jobImpact(first, jobs[1]!, after).affected).toBe(false);
  expect(first.actionPoints).toBe(2);
  expect(first.events).toHaveLength(0);
  expect(previewImpact(after, checkpoint)).toBeNull();
  const restore = previewImpact(after, { type: "restore_grant", grantId: "g2" })!;
  expect(restore.percent).toBe(100);
  expect(jobImpact(after, jobs[0]!, restore.after).status).toBe("50% → 100%");
});

it("shows every job affected by isolation and no extra loss for an already stopped job", () => {
  const { after } = previewImpact(first, { type: "isolate", nodeId: "ticket-desk" })!;
  expect(jobs.map(job => jobImpact(first, job, after).status)).toEqual(["100% → 0%", "100% → 0%", "Running"]);
  const offline = { ...after, actionPoints: 2 };
  const cut = previewImpact(offline, { type: "revoke", grantId: "g2" })!;
  expect(jobImpact(offline, jobs[0]!, cut.after).status).toBe("Down");
});

it("separates unnecessary access from a permission needed for releases", () => {
  const game = createGame(getScenario("shared-keys")!);
  const extra = previewImpact(game, { type: "revoke", grantId: "s2" })!;
  expect(extra.percent).toBe(65);
  const releases = game.scenario.workflows[2]!;
  expect(jobImpact(game, releases, extra.after).affected).toBe(false);
  const essential = previewImpact(game, { type: "revoke", grantId: "s6" })!;
  expect(jobImpact(game, releases, essential.after)).toMatchObject({ affected: true, detail: "Updates on hold" });
});
