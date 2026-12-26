import { expect, it } from "vitest";
import trace from "../docs/evidence/cloud-haiku-first-breach-tutorial-10.json";
import { forcedPass, HaikuResponseSchema } from "@/attacker/contract";
import { scriptedMove } from "@/attacker/scripted";
import { applyCommand, replay, score } from "@/engine/game";
import { blastRadius, legalAttackerMoves } from "@/engine/graph";
import { CommandSchema } from "@/engine/types";
import { getScenario } from "@/scenarios";
import { reviewRun } from "@/components/review/replay";

it("compares accepted decisions and the script on identical saved First Breach states", () => {
  const scenario = getScenario(trace.scenarioId)!;
  const commands = CommandSchema.array().parse(trace.commands);
  const { turns } = reviewRun(scenario, commands);
  expect(turns).toHaveLength(trace.turns.length);
  const rows = turns.flatMap(({ before, selected }, i) => {
    const recorded = trace.turns[i]!;
    const moves = legalAttackerMoves(before);
    expect(recorded.moveId).toBe(selected.id);
    if (forcedPass(moves)) {
      expect(recorded.source).toBe("none");
      return [];
    }
    expect(recorded.source).not.toBe("none");
    if (recorded.source === "model") HaikuResponseSchema.parse(recorded);
    return [{
      round: before.round, choices: moves.length, accepted: recorded.moveId,
      legal: moves.some(m => m.id === recorded.moveId),
      script: scriptedMove(before, moves).id, ms: recorded.ms, fallback: recorded.source === "scripted",
    }];
  });
  const times = rows.map(r => r.ms).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const result = turns.at(-1)!.after;
  const summary = {
    decisions: rows.length, forced: turns.length - rows.length,
    legalPercent: 100 * rows.filter(r => r.legal).length / rows.length,
    matches: rows.filter(r => !r.fallback && r.accepted === r.script).length,
    distinctChoices: new Set(rows.map(r => r.accepted)).size,
    medianMs: (times[middle]! + times[Math.floor((times.length - 1) / 2)]!) / 2,
    maxMs: times.at(-1), fallbacks: rows.filter(r => r.fallback).length,
    result: result.status, score: score(result).total,
  };
  console.log("Saved First Breach decisions. Timings include the local server.");
  console.table(rows);
  console.table([summary]);
  expect(rows.map(r => r.round)).toEqual([1, 2, 3, 4]);
  expect(rows.map(r => r.choices)).toEqual([3, 3, 2, 2]);
  expect(summary).toEqual({
    decisions: 4, forced: 5, legalPercent: 100, matches: 4, distinctChoices: 3,
    medianMs: 809, maxMs: 1814, fallbacks: 0, result: "contained", score: 80,
  });
});

it("reconstructs the two possible ticket outcomes without simulating a model sample", () => {
  const before = replay(getScenario("shared-keys")!, [
    { type: "player", action: { type: "revoke", grantId: "s2" } },
    { type: "player", action: { type: "require_approval", grantId: "s3" } },
  ]);
  const moves = legalAttackerMoves(before);
  expect(blastRadius(before).percent).toBe(0);
  expect(moves.map(m => m.id)).toEqual(["spread:s3", "phish:deploy-bot", "phish:billing-bot", "wait"]);
  const scripted = scriptedMove(before, moves).id;
  const outcomes = moves.filter(m => m.kind === "phish").sort((a,b) => a.id.localeCompare(b.id)).map(m => {
    const after = applyCommand(before, { type: "end_round", attackerMoveId: m.id });
    const reach = blastRadius(after);
    return {
      ticket: m.id, script: scripted === m.id, reachPercent: reach.percent,
      inReach: reach.nodes.filter(id => !before.compromised.includes(id)).join(" → "),
      thefts: after.stolen.length,
    };
  });
  console.log("Shared Keys engine outcomes only. Historical frequencies are in docs/evidence/balance.md.");
  console.table(outcomes);
  expect(outcomes).toEqual([
    { ticket: "phish:billing-bot", script: true, reachPercent: 44, inReach: "billing-bot → payments-api → customer-vault", thefts: 0 },
    { ticket: "phish:deploy-bot", script: false, reachPercent: 35, inReach: "deploy-bot → build-server → secrets-vault", thefts: 0 },
  ]);
});
