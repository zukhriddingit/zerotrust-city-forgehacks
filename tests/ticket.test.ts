import { expect, it } from "vitest";
import { attackerPrompt, radioLine } from "@/attacker/prompt";
import { scriptedMove } from "@/attacker/scripted";
import { debrief } from "@/engine/debrief";
import { applyCommand, createGame, replay } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import type { Command, GameState, PlayerAction } from "@/engine/types";
import { scenarios } from "@/scenarios";

const level = scenarios[0]!;
const act = (action: PlayerAction): Command => ({ type: "player", action });
const isolate = (nodeId: string) => act({ type: "isolate", nodeId });
const guard = (grantId: string) => act({ type: "require_approval", grantId });
const end = (attackerMoveId: string): Command => ({ type: "end_round", attackerMoveId });
const trap = isolate("ticket-desk");
const targets = (game: GameState) => legalAttackerMoves(game).filter(m => m.kind === "phish").map(m => m.to);

it("isolating Ticket Desk first gives the attacker a real choice of bots", () => {
  const game = replay(level, [trap]);
  const moves = legalAttackerMoves(game);
  expect(attackerPrompt(game).ids).toEqual(["phish:billing-bot", "phish:deploy-bot", "wait"]);
  expect(scriptedMove(game, moves).id).toBe("phish:deploy-bot");
  expect(radioLine(game, moves[0]!)).toBe("They isolated Ticket Desk. I’ll send a poisoned ticket to Billing Bot.");
  expect(radioLine(game, moves.at(-1)!)).toBe("They isolated Ticket Desk. I’ll wait for an opening.");
  for (const bot of ["billing-bot", "deploy-bot"]) {
    const commands = [trap, end(`phish:${bot}`)];
    const result = replay(level, commands);
    expect(result.compromised).toEqual([...level.compromised, bot]);
    const event = result.events.find(e => e.kind === "phish")!;
    expect(event).toMatchObject({ round: 1, nodeId: bot });
    expect(debrief(commands).turningPoint).toBe(`Round 1 · ${event.text}.`);
  }
});

it.each(scenarios)("$id allows only listed, online, clean bots even if every breach is isolated", (scenario) => {
  expect(scenario.phishTargets).toEqual(["support-bot", "billing-bot", "deploy-bot"]);
  const game = replay(scenario, [isolate(scenario.compromised[1]!), end("wait"), isolate("support-bot")]);
  expect(targets(game)).toEqual(expect.arrayContaining(["billing-bot", "deploy-bot"]));
  expect(targets(game)).toHaveLength(2);
  const limited = { ...scenario, phishTargets: ["billing-bot", "customer-vault"] };
  expect(targets({ ...game, scenario: limited })).toEqual(["billing-bot"]);
  expect(targets({ ...game, compromised: [] })).toEqual([]);
  const offline = applyCommand(applyCommand(game, end("wait")), isolate("billing-bot"));
  expect(targets(offline)).toEqual(["deploy-bot"]);
  expect(() => applyCommand(offline, end("phish:billing-bot"))).toThrow("Illegal attacker move");
  const repaired = replay(scenario, [isolate(scenario.compromised[1]!), end("wait"),
    isolate("support-bot"), end("wait"), act({ type: "clean", nodeId: "support-bot" }),
    act({ type: "reconnect", nodeId: "support-bot" })]);
  expect(targets(repaired)).toContain("support-bot");
});

it("does not offer a ticket while an open road or unclaimed data is available", () => {
  expect(targets(createGame(level))).toEqual([]);
  expect(() => replay(level, [end("phish:deploy-bot")])).toThrow("Illegal attacker move");
  const loot = replay(level, [end("spread:g3"), end("spread:g4"), trap]);
  expect(attackerPrompt(loot).ids).toEqual(["steal:payments-api", "wait"]);
  expect(targets(applyCommand(loot, end("steal:payments-api")))).toEqual(["deploy-bot"]);
});

it("spends the ticket once, even after its target is cleaned and reconnected", () => {
  const game = replay(level, [trap, end("phish:deploy-bot"), isolate("deploy-bot"), end("wait"),
    act({ type: "clean", nodeId: "deploy-bot" }), act({ type: "reconnect", nodeId: "deploy-bot" })]);
  expect(attackerPrompt(game).ids).toEqual(["wait"]);
  expect(() => applyCommand(game, end("phish:billing-bot"))).toThrow("Illegal attacker move");
});

it("remembers a refusal until that road changes, without blocking a ticket", () => {
  const guarded = replay(level, [guard("g2"), guard("g3")]);
  expect(targets(guarded)).toEqual(["billing-bot", "deploy-bot"]);
  const refused = applyCommand(guarded, end("spread:g2"));
  const later = applyCommand(refused, act({ type: "restore_grant", grantId: "g3" }));
  expect(attackerPrompt(later).ids).toEqual(["spread:g3", "wait"]);
  expect(() => applyCommand(later, end("spread:g2"))).toThrow("Illegal attacker move");
  const opened = applyCommand(refused, act({ type: "restore_grant", grantId: "g2" }));
  expect(attackerPrompt(opened).ids).toContain("spread:g2");
  expect(attackerPrompt(applyCommand(opened, guard("g2"))).ids).toContain("spread:g2");
});

it("keeps ticket options, radio and script identical with a hidden decoy", () => {
  const normal = replay(level, [end("wait"), trap]);
  const hidden = replay(level, [act({ type: "deploy_decoy", nodeId: "build-server" }), end("wait"), trap]);
  expect(attackerPrompt(hidden)).toEqual(attackerPrompt(normal));
  const afterTicket = applyCommand(hidden, end("phish:deploy-bot"));
  const outages = afterTicket.events.filter(e => e.kind === "workflow_down");
  expect(outages.length).toBeGreaterThan(0);
  for (const outage of outages) expect(attackerPrompt(afterTicket).text).not.toContain(outage.text);
  expect(scriptedMove(hidden, legalAttackerMoves(hidden))).toEqual(scriptedMove(normal, legalAttackerMoves(normal)));
});
