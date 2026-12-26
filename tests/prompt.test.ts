import { expect, it } from "vitest";
import { attackerPrompt } from "@/attacker/prompt";
import { createGame, replay } from "@/engine/game";
import { scenarios } from "@/scenarios";

const level = scenarios[0]!;
it("sends exactly the same choices and words with or without a hidden decoy", () => {
  for (const node of level.nodes.filter((n) => n.kind === "service" && !level.compromised.includes(n.id))) {
    const trapped = replay(level, [{ type: "player", action: { type: "deploy_decoy", nodeId: node.id } }]);
    expect(attackerPrompt(trapped)).toEqual(attackerPrompt(createGame(level)));
    const end = { type: "end_round", attackerMoveId: "wait" } as const;
    expect(
      attackerPrompt(
        replay(level, [{ type: "player", action: { type: "deploy_decoy", nodeId: node.id } }, end]),
      ),
    ).toEqual(attackerPrompt(replay(level, [end])));
  }
});

it("omits trap and service reports even after a catch", () => {
  const state = replay(level, [
    { type: "player", action: { type: "deploy_decoy", nodeId: "identity-hub" } },
    { type: "end_round", attackerMoveId: "spread:g2" },
  ]);
  expect(attackerPrompt(state).text).not.toMatch(/decoy|caught|is down/i);
});

it("reacts to a public closure and removes that option", () => {
  const prompt = attackerPrompt(
    replay(level, [{ type: "player", action: { type: "revoke", grantId: "g2" } }]),
  );
  expect(prompt.text).toContain("They cut the road to Identity Hub");
  expect(prompt.ids).not.toContain("spread:g2");
});

it.each(scenarios)("keeps private placements out of $id regardless of log wording", (scenario) => {
  for (const site of scenario.nodes) {
    if (site.kind !== "service" || scenario.compromised.includes(site.id)) continue;
    const trapped = replay(scenario, [
      { type: "player", action: { type: "deploy_decoy", nodeId: site.id } },
    ]);
    trapped.events[0]!.text = `Secret trap at ${site.name}`;
    expect(attackerPrompt(trapped)).toEqual(attackerPrompt(createGame(scenario)));
  }
});
