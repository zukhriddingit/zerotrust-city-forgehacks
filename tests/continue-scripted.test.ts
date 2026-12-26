import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useStore } from "@/store";
import { scenarios } from "@/scenarios";
import { opponentLabel } from "@/components/hud/opponentLabel";
import { reviewRun, summarizeTurn } from "@/components/review/replay";
import { replay } from "@/engine/game";

const state = useStore.getState;
const local = () => state().endRound("continue-scripted");
const live = () => Response.json({ source: "model", model: "claude-haiku-5-5", moveId: "spread:g3", reasoning: "Fixture" });
const failed = () => new Response(null, { status: 503 });

beforeEach(() => {
  vi.stubGlobal("window", { location: { search: "?opponent=haiku" } });
  state().start(scenarios[0]!);
});
afterEach(() => {
  vi.unstubAllGlobals();
  state().start(scenarios[0]!);
});

it("keeps strict play unchanged until an explicit switch, then completes entirely locally", async () => {
  const request = vi.fn().mockResolvedValueOnce(live()).mockResolvedValueOnce(failed());
  vi.stubGlobal("fetch", request);
  await local();
  expect(request).not.toHaveBeenCalled();
  expect(state().commands).toHaveLength(0);
  state().act({ type: "require_approval", grantId: "g2" });
  await state().endRound();
  state().act({ type: "isolate", nodeId: "billing-bot" });
  const { game, commands, attacks } = state();
  await state().endRound();
  expect(state()).toMatchObject({ retryHaiku: true, localOpponent: false, thinking: false });
  expect(state().game).toBe(game);
  expect(state().commands).toBe(commands);
  expect(state().attacks).toBe(attacks);
  await Promise.all([local(), local()]);
  expect(state().game.round).toBe(3);
  expect(state()).toMatchObject({ retryHaiku: false, localOpponent: true });
  expect(state().attacks[0]).toBe(attacks[0]);
  expect(state().lastAttack).toMatchObject({ source: "scripted", moveId: "phish:deploy-bot" });
  expect(state().lastAttack?.fallback).toBeUndefined();
  state().act({ type: "isolate", nodeId: "deploy-bot" });
  await state().endRound();
  expect(state().lastAttack).toMatchObject({ source: "scripted", moveId: "wait" });
  state().act({ type: "isolate", nodeId: "ticket-desk" });
  await state().endRound();
  expect(state().lastAttack?.source).toBe("none");
  const { turns } = reviewRun(game.scenario, state().commands);
  const labels = turns.map((t, i) => summarizeTurn(t, state().attacks[i]!).source);
  expect(labels[0]).toContain("Live AI move");
  expect(labels[1]).toContain("Scripted attacker");
  expect(labels[2]).toContain("Scripted move");
  expect(labels[3]).toContain("No move available");
  for (let i = 0; i < 6; i++) await state().endRound();
  expect(state().game.status).toBe("finished");
  expect(state().game).toEqual(replay(game.scenario, state().commands));
  expect(request).toHaveBeenCalledTimes(2);
});

it.each(scenarios)("clears local mode on restart or change to $id", async level => {
  const request = vi.fn().mockImplementation(failed);
  vi.stubGlobal("fetch", request);
  await state().endRound();
  await local();
  expect(state().localOpponent).toBe(true);
  state().start(level);
  expect(state()).toMatchObject({ localOpponent: false, retryHaiku: false, attacks: [], lastAttack: null });
  await local();
  await state().endRound();
  expect(state().retryHaiku).toBe(true);
  expect(request.mock.calls.map(([path]) => path)).toEqual(Array(2).fill("/api/attacker?opponent=haiku"));
});

it("rejects a switch during retry and ignores a stale success after restarting and switching", async () => {
  const pending = Promise.withResolvers<Response>();
  const request = vi.fn().mockResolvedValueOnce(failed()).mockReturnValueOnce(pending.promise).mockResolvedValueOnce(failed());
  vi.stubGlobal("fetch", request);
  await state().endRound();
  const retry = state().endRound();
  await local();
  await state().endRound();
  expect(state()).toMatchObject({ thinking: true, commands: [], localOpponent: false });
  state().start(scenarios[0]!);
  await state().endRound();
  await local();
  const switched = state();
  pending.resolve(live());
  await retry;
  expect(state()).toBe(switched);
  expect(state().attacks).toHaveLength(1);
  expect(opponentLabel(state().lastAttack).name).toBe("Scripted attacker");
  expect(request).toHaveBeenCalledTimes(3);
});
