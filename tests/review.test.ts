import { expect, it } from "vitest";
import { compareWithScript, describeChoice, reviewRun, summarizeTurn } from "@/components/review/replay";
import { createGame, replay } from "@/engine/game";
import type { Command, PlayerAction } from "@/engine/types";
import { getScenario } from "@/scenarios";

const first = getScenario("first-breach")!;
const act = (action: PlayerAction): Command => ({ type: "player", action });
const turn = (attackerMoveId: string): Command => ({ type: "end_round", attackerMoveId });
const isolate = (nodeId: string) => act({ type: "isolate", nodeId });
const reply = { moveId: "wait", source: "model", reasoning: "Do not display inferred reasoning" } as const;

it("compares different ticket choices on the same board without rewriting the run", () => {
  const scenario = getScenario("shared-keys")!;
  for (const target of ["billing-bot", "deploy-bot"]) {
    const moveId = "phish:" + target;
    const commands = [
      act({ type: "revoke", grantId: "s2" }),
      act({ type: "require_approval", grantId: "s3" }),
      turn(moveId),
    ];
    const chosen = reviewRun(scenario, commands).turns[0]!;
    const copy = structuredClone(chosen);
    expect(compareWithScript(chosen, { ...reply, moveId })).toEqual({
      same: target === "billing-bot", title: "Fake ticket → Billing Bot", reach: 44, stolen: 0,
    });
    expect(compareWithScript(chosen, { ...reply, moveId, source: "scripted" })).toBeNull();
    expect(chosen).toEqual(copy);
  }
});

it("rebuilds the state after defence and before each attack, including a guard refusal", () => {
  const commands = [
    act({ type: "require_approval", grantId: "g2" }), turn("spread:g2"), turn("spread:g3"), isolate("billing-bot"),
  ];
  const { turns } = reviewRun(first, commands);
  expect(turns).toHaveLength(2);
  const [guard, crossed] = turns;
  expect(guard!.before).toEqual(replay(first, commands.slice(0, 1)));
  expect(guard!.after).toEqual(crossed!.before);
  expect(describeChoice(guard!.before, guard!.selected).detail).toMatch(/customer support.*guards/);
  expect(guard!.after.events.at(-1)!.kind).toBe("blocked");
  expect(crossed!.choices.map(c => c.id)).toEqual(["spread:g3", "wait"]);
  expect(crossed!.after.isolated).toEqual([]);
});

it("distinguishes a ticket, a voluntary wait and a forced pass using the original choices", () => {
  const { turns } = reviewRun(first, [
    isolate("ticket-desk"), turn("wait"), turn("phish:deploy-bot"), isolate("deploy-bot"), turn("wait"),
  ]);
  expect(turns[0]!.choices.map(m => m.id)).toEqual(["phish:billing-bot", "phish:deploy-bot", "wait"]);
  expect(describeChoice(turns[0]!.before, turns[0]!.choices[0]!).detail).toContain("refunds");
  expect(describeChoice(turns[0]!.before, turns[0]!.choices[1]!).detail).toContain("software releases");
  const chosen = summarizeTurn(turns[0]!, reply);
  expect(chosen.outcome).toContain("Voluntary");
  expect(chosen.source).toContain("Live AI");
  expect(JSON.stringify(chosen)).not.toContain(reply.reasoning);
  const ticket = summarizeTurn(turns[1]!, { ...reply, moveId: "phish:deploy-bot", source: "scripted", fallback: "timeout" });
  expect(ticket).toMatchObject({ reach: [0, 30], stolen: [0, 0] });
  expect(ticket.source).toMatch(/Scripted.*Fallback.*timed out/);
  const forced = summarizeTurn(turns[2]!, { ...reply, source: "none" });
  expect(compareWithScript(turns[2]!, { ...reply, source: "none" })).toBeNull();
  expect(forced.source).toContain("No move available");
  expect(forced.outcome).toContain("Forced pass");
});

it("counts actual theft separately from exposure, even with no defence", () => {
  const { turns } = reviewRun(first, [turn("spread:g2"), turn("spread:g6"), turn("steal:customer-vault")]);
  expect(summarizeTurn(turns[2]!, { ...reply, moveId: "steal:customer-vault" }))
    .toMatchObject({ reach: [100, 100], stolen: [0, 55], outcome: "Data stolen from Customer Vault" });
});

it("does not tag a hidden decoy in the list of choices", () => {
  const game = createGame(first);
  const { turns } = reviewRun(first, [act({ type: "deploy_decoy", nodeId: "identity-hub" }), turn("spread:g2")]);
  const caught = turns[0]!;
  expect(describeChoice(caught.before, caught.selected)).toEqual(describeChoice(game, caught.selected));
  expect(caught.after.events.some(e => e.kind === "decoy")).toBe(true);
});
