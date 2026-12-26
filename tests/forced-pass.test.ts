import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/attacker/route";
import { askModel } from "@/server/llm";

vi.mock("@/server/llm", () => ({ isLive: () => true, askModel: vi.fn() }));

it("skips the live model when replay leaves only a forced wait", async () => {
  const commands = [
    { type: "player", action: { type: "isolate", nodeId: "ticket-desk" } },
    { type: "end_round", attackerMoveId: "phish:billing-bot" },
    { type: "player", action: { type: "isolate", nodeId: "billing-bot" } },
  ];
  const response = await POST(new Request("http://localhost/api/attacker", {
    method: "POST",
    body: JSON.stringify({ scenarioId: "first-breach", commands }),
  }));
  expect(await response.json()).toEqual({ source: "none", moveId: "wait", reasoning: "No move available" });
  expect(askModel).not.toHaveBeenCalled();
});
