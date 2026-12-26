import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/attacker/route";

const call = (body: unknown) =>
  POST(new Request("http://localhost/api/attacker", { method: "POST", body: JSON.stringify(body) }));

describe("attacker route, offline", () => {
  it("returns a legal scripted move", async () => {
    const response = await call({ scenarioId: "first-breach", commands: [] });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ source: "scripted", moveId: "spread:g2" });
  });

  it("refuses a made-up history", async () => {
    const cheat = [{ type: "end_round", attackerMoveId: "steal:customer-vault" }];
    expect((await call({ scenarioId: "first-breach", commands: cheat })).status).toBe(400);
    expect((await call({ scenarioId: "nope", commands: [] })).status).toBe(400);
  });
});
