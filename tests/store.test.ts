import { afterEach, expect, it, vi } from "vitest";
import { scenarios } from "@/scenarios";
import { useStore } from "@/store";

const state = useStore.getState;

afterEach(() => {
  vi.unstubAllGlobals();
  state().start(scenarios[0]!);
});

it("labels the local fallback after an invalid choice and sends only history", async () => {
  const request = vi.fn().mockResolvedValue(Response.json({
    moveId: "steal:customer-vault", reasoning: "untrusted", source: "model",
  }));
  vi.stubGlobal("fetch", request);
  state().act({ type: "require_approval", grantId: "g2" });
  const commands = state().commands;
  await state().endRound();
  expect(JSON.parse(request.mock.calls[0]![1].body)).toEqual({ scenarioId: "first-breach", commands });
  expect(state().attacks).toEqual([
    expect.objectContaining({ moveId: "spread:g3", source: "scripted" }),
  ]);
  expect(state().lastAttack?.reasoning).not.toContain("untrusted");
});

it("keeps the correct source on consecutive valid and failed responses", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ moveId: "wait", source: "model", reasoning: "Fixture" }))
    .mockRejectedValueOnce(new Error("Offline")));
  await state().endRound();
  await state().endRound();
  expect(state().attacks.map(a => a.source)).toEqual(["model", "scripted"]);
});

it("ignores a stale reply after a restart and submits only once while waiting", async () => {
  const pending = Promise.withResolvers<Response>();
  const request = vi.fn(() => pending.promise);
  vi.stubGlobal("fetch", request);
  const round = state().endRound();
  await state().endRound();
  expect(request).toHaveBeenCalledTimes(1);
  state().start(scenarios[1]!);
  pending.resolve(new Response(null, { status: 503 }));
  await round;
  expect(state().game.scenario.id).toBe("shared-keys");
  expect(state()).toMatchObject({ commands: [], attacks: [], thinking: false });
});

it("advances a forced pass locally and keeps it distinct from a chosen wait", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({
    moveId: "phish:billing-bot", source: "model", reasoning: "Fixture",
  }));
  vi.stubGlobal("fetch", request);
  state().act({ type: "isolate", nodeId: "ticket-desk" });
  await state().endRound();
  state().act({ type: "isolate", nodeId: "billing-bot" });
  await state().endRound();
  expect(request).toHaveBeenCalledTimes(1);
  expect(state().game.round).toBe(3);
  expect(state().lastAttack).toEqual({ source: "none", moveId: "wait", reasoning: "No move available" });
});
