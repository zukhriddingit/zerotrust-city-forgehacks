import { expect, it } from "vitest";
import { alternatives, defaultOption, snapshot } from "@/components/review/alternatives";
import { reviewRun } from "@/components/review/replay";
import { createGame, whyNot } from "@/engine/game";
import type { Command } from "@/engine/types";
import { getScenario } from "@/scenarios";

const first = getScenario("first-breach")!;
const checkpoint = { type: "require_approval", grantId: "g2" } as const;
const revoke = { type: "revoke", grantId: "g2" } as const;
const isolate = { type: "isolate", nodeId: "ticket-desk" } as const;

it("compares checkpoint, cut, isolation and doing nothing without changing the run", () => {
  const game = createGame(first);
  const decision = { before: game, action: checkpoint };
  const options = alternatives(decision);
  expect(options).not.toContainEqual(checkpoint);
  expect(options[defaultOption(decision, options)]).toEqual(revoke);
  expect(options).toContainEqual(isolate);
  expect(options).toContainEqual({ type: "require_approval", grantId: "g3" });
  expect(options).toContain(null);
  expect(snapshot(game, null)).toEqual({ cost: 0, reach: 100, jobs: [100, 100, 100] });
  expect(snapshot(game, checkpoint)).toEqual({ cost: 1, reach: 5, jobs: [50, 100, 100] });
  expect(snapshot(game, revoke)).toEqual({ cost: 1, reach: 5, jobs: [0, 100, 100] });
  expect(snapshot(game, isolate)).toEqual({ cost: 2, reach: 0, jobs: [0, 0, 100] });
  expect(game).toEqual(createGame(first));
});

it("uses exactly the available point and permissions before the second action", () => {
  const commands: Command[] = [
    { type: "player", action: checkpoint },
    { type: "player", action: { type: "revoke", grantId: "g3" } },
    { type: "end_round", attackerMoveId: "phish:deploy-bot" },
  ];
  const { decisions } = reviewRun(first, commands);
  expect(decisions).toHaveLength(2);
  const second = decisions[1]!;
  const options = alternatives(second);
  expect(options.every(a => !a || !whyNot(second.before, a))).toBe(true);
  expect(options).not.toContainEqual(isolate);
  expect(options).not.toContainEqual(checkpoint);
  expect(options).toContainEqual({ type: "restore_grant", grantId: "g2" });
  expect(snapshot(second.before, null).reach).toBe(5);
});

it("offers every no-defence round on a timeout, before that round's attack", () => {
  const commands = Array<Command>(first.rounds).fill({ type: "end_round", attackerMoveId: "wait" });
  const { decisions } = reviewRun(first, commands);
  expect(decisions).toHaveLength(first.rounds);
  expect(decisions.at(-1)!.before.status).toBe("playing");
  const open = decisions[0]!;
  expect(open.action).toBeNull();
  const options = alternatives(open);
  expect(options).not.toContain(null);
  expect(options[defaultOption(open, options)]).toEqual(checkpoint);
});
