import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/attacker/route";
import { opponentLabel } from "@/components/hud/opponentLabel";
import { scenarios } from "@/scenarios";
import { useStore } from "@/store";

afterEach(() => {
  vi.unstubAllGlobals();
  useStore.getState().start(scenarios[0]!);
});

it("shows scripted-only play before a turn but never promises a live move", async () => {
  expect(await GET().json()).toEqual({ scriptedOnly: true });
  expect(opponentLabel(null, true).name).toBe("Scripted attacker");
  expect(opponentLabel(null, false).name).toBe("Awaiting first move");
  const response = await POST(new Request("http://localhost/api/attacker", {
    method: "POST", body: JSON.stringify({ scenarioId: "first-breach", commands: [] }),
  }));
  expect(await response.json()).toMatchObject({ source: "scripted", fallback: "disabled" });
});

it("labels the actual move even if the configuration changed", () => {
  const wait = { moveId: "wait", reasoning: "Fixture" };
  expect(opponentLabel({ ...wait, source: "none" }).name).toBe("No move available");
  expect(opponentLabel({ ...wait, source: "model" }, true).name).toBe("Claude Haiku 5.5");
  expect(opponentLabel({ ...wait, source: "scripted", fallback: "timeout" }))
    .toEqual({ name: "Scripted attacker", detail: "Reply timed out" });
});

it("distinguishes Haiku configuration from a confirmed decision and a forced pass", () => {
  expect(opponentLabel(null, null, true).detail).toBe("Live status unknown");
  expect(opponentLabel(null, true, true).detail).toBe("Live mode is off");
  expect(opponentLabel(null, false, true)).toEqual({ name: "Awaiting first move", detail: "Live mode configured" });
  const wait = { moveId: "wait", reasoning: "Fixture" };
  expect(opponentLabel({ ...wait, source: "model" }, false, true).detail).toBe("Live AI move");
  expect(opponentLabel({ ...wait, source: "none" }, false, true).name).toBe("No move available");
});

it("uses safe categories for rate limits and invalid replies without forwarding error text", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response("internal detail", { status: 429 }))
    .mockResolvedValueOnce(Response.json({ moveId: "wait", reasoning: "internal detail", source: "none" })));
  await useStore.getState().endRound();
  await useStore.getState().endRound();
  const { attacks } = useStore.getState();
  expect(attacks.map(a => a.fallback)).toEqual(["busy", "invalid"]);
  expect(JSON.stringify(attacks)).not.toContain("internal detail");
});
