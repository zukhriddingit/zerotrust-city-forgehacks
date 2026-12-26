import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { localDb } from "../hosted/localDb.mjs";
import { askModel } from "../hosted/llm";
import worker from "../hosted/worker";

vi.mock("../hosted/llm", () => ({
  isLive: () => true,
  askModel: vi.fn(async () => ({
    choice: { moveId: "wait" }, model: "claude-haiku-5-5", inputTokens: 1, outputTokens: 1,
  })),
  ModelStopError: class extends Error {},
}));

let DB: ReturnType<typeof localDb>;
beforeEach(() => {
  DB = localDb();
  vi.spyOn(Date, "now").mockReturnValue(100_000);
});
afterEach(() => {
  DB.close();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const valid = JSON.stringify({ scenarioId: "first-breach", commands: [] });
function post(ip: string, body = valid, headers: Record<string, string> = {}, query = "") {
  const request = new Request("https://city.invalid/api/attacker" + query, {
    method: "POST", body, headers: {
      "content-type": "application/json", ...(ip && { "cf-connecting-ip": ip }), ...headers,
    },
  });
  return worker.fetch(request, { DB });
}

it("admits 30 valid turns per IP in a rolling minute, including concurrent requests", async () => {
  const ip = "192.0.2.1";
  const first = await post(ip);
  expect(await first.json()).toMatchObject({ source: "model", moveId: "wait" });
  vi.mocked(Date.now).mockReturnValue(130_000);
  const replies = await Promise.all(Array.from({ length: 30 }, (_, i) =>
    post(ip, valid, { "x-forwarded-for": "198.51.100." + i }, i % 2 ? "?opponent=haiku" : ""),
  ));
  expect(replies.filter(r => r.status === 200)).toHaveLength(29);
  expect(replies.filter(r => r.status === 429)).toHaveLength(1);
  expect(askModel).toHaveBeenCalledTimes(30);
  expect((await post("192.0.2.2")).status).toBe(200);
  vi.mocked(Date.now).mockReturnValue(159_999);
  expect((await post(ip)).status).toBe(429);
  vi.mocked(Date.now).mockReturnValue(160_000);
  expect((await post(ip)).status).toBe(200);
  expect((await post(ip)).status).toBe(429);
  expect(askModel).toHaveBeenCalledTimes(32);
});

it("charges invalid POSTs to the same limit before parsing or calling the model", async () => {
  const ip = "2001:db8::1";
  expect((await post(ip, valid, { "content-type": "text/plain" })).status).toBe(415);
  expect((await post(ip, valid, { "content-length": "65537" })).status).toBe(413);
  expect((await post(ip, "{")).status).toBe(400);
  expect((await post(ip, JSON.stringify({
    scenarioId: "first-breach", commands: [{ type: "end_round", attackerMoveId: "steal:customer-vault" }],
  }))).status).toBe(400);
  for (let i = 0; i < 25; i++) expect((await post(ip, "{}")).status).toBe(400);
  expect(askModel).not.toHaveBeenCalled();
  expect((await post(ip)).status).toBe(200);
  expect((await post(ip)).status).toBe(429);
  expect((await post(ip, "bad", { "content-type": "text/plain" })).status).toBe(429);
  expect(askModel).toHaveBeenCalledTimes(1);
});

it("shares a bucket without a trusted address and refuses unmetered calls on a database error", async () => {
  for (let i = 0; i < 30; i++) expect((await post("", "{}")).status).toBe(400);
  expect((await post("", valid, { "x-forwarded-for": "192.0.2.9" })).status).toBe(429);
  vi.spyOn(DB, "batch").mockRejectedValueOnce(new Error("Database offline"));
  expect((await post("192.0.2.9")).status).toBe(503);
  expect(askModel).not.toHaveBeenCalled();
});
