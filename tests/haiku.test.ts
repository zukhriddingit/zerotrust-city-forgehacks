import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/attacker/route";
import { scriptedMove } from "@/attacker/scripted";
import { scenarios } from "@/scenarios";
import { askModel, isLive } from "@/server/llm";
import { useStore } from "@/store";

vi.mock("@/server/llm", () => ({
  isLive: vi.fn(() => false), askModel: vi.fn(), ModelStopError: class extends Error {},
}));
vi.mock("@/attacker/scripted", () => ({ scriptedMove: vi.fn() }));

const state = useStore.getState;
const url = "/api/attacker?opponent=haiku";
const live = { source: "model", model: "claude-haiku-5-5", moveId: "spread:g3", reasoning: "Fixture" };
const launch = () => vi.stubGlobal("window", { location: { search: "?opponent=haiku" } });
const post = () => POST(new Request("http://localhost" + url, {
  method: "POST", body: JSON.stringify({ scenarioId: "first-breach", commands: [] }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  state().start(scenarios[0]!);
  expect(scriptedMove).not.toHaveBeenCalled();
  vi.resetAllMocks();
});

it("refuses an unavailable or mismatched provider before the server can pick a scripted move", async () => {
  expect((await post()).status).toBe(503);
  expect(askModel).not.toHaveBeenCalled();
  vi.mocked(isLive).mockReturnValue(true);
  const answer = { choice: { moveId: "wait" }, inputTokens: 2, outputTokens: 1 };
  vi.mocked(askModel)
    .mockResolvedValueOnce({ ...answer, model: "different" })
    .mockResolvedValueOnce({ ...answer, model: live.model });
  expect((await post()).status).toBe(503);
  expect(await (await post()).json()).toMatchObject({ source: "model", model: live.model, moveId: "wait" });
});

it.each([
  ["offline", () => Promise.reject(new TypeError("Offline"))],
  ["HTTP error", () => new Response(null, { status: 503 })],
  ["scripted", () => Response.json({ ...live, source: "scripted" })],
  ["missing model", () => Response.json({ ...live, model: undefined })],
  ["wrong model", () => Response.json({ ...live, model: "other" })],
  ["illegal move", () => Response.json({ ...live, moveId: "steal:customer-vault" })],
  ["forced pass from server", () => Response.json({ ...live, moveId: "wait", source: "none" })],
])("keeps the defended round on %s and retries the same history", async (_, fail) => {
  launch();
  const request = vi.fn().mockImplementationOnce(fail).mockResolvedValueOnce(Response.json(live));
  vi.stubGlobal("fetch", request);
  state().act({ type: "require_approval", grantId: "g2" });
  const { game, commands } = state();
  await state().endRound();
  expect(state().game).toBe(game);
  expect(state().commands).toBe(commands);
  expect(state()).toMatchObject({ retryHaiku: true, thinking: false, attacks: [], lastAttack: null });
  await state().endRound();
  expect(request.mock.calls.map(([path, init]) => [path, JSON.parse(init.body)])).toEqual(
    Array(2).fill([url, { scenarioId: "first-breach", commands }]),
  );
  expect(state()).toMatchObject({ retryHaiku: false, game: { round: 2 }, attacks: [live] });
});

it("preserves a real forced pass without a second request", async () => {
  launch();
  const request = vi.fn().mockResolvedValueOnce(Response.json({ ...live, moveId: "phish:billing-bot" }));
  vi.stubGlobal("fetch", request);
  state().act({ type: "isolate", nodeId: "ticket-desk" });
  await state().endRound();
  state().act({ type: "isolate", nodeId: "billing-bot" });
  await state().endRound();
  expect(request).toHaveBeenCalledTimes(1);
  expect(state().lastAttack).toMatchObject({ source: "none", moveId: "wait" });
});

it("ignores a failed request after a restart", async () => {
  launch();
  const pending = Promise.withResolvers<Response>();
  vi.stubGlobal("fetch", () => pending.promise);
  const round = state().endRound();
  state().start(scenarios[1]!);
  pending.reject(new TypeError("Offline"));
  await round;
  expect(state()).toMatchObject({ retryHaiku: false, thinking: false, attacks: [], game: { round: 1 } });
});
