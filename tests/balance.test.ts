import { describe, expect, it } from "vitest";
import { scriptedMove } from "@/attacker/scripted";
import { applyCommand, createGame, score, whyNot } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import type { Command, GameState, PlayerAction, Scenario } from "@/engine/types";
import { scenarios } from "@/scenarios";

type Round = PlayerAction[] | ((game: GameState) => PlayerAction[]);

function play(level: Scenario, plan: Round[]) {
  let game = createGame(level);
  const commands: Command[] = [];
  const step = (c: Command) => {
    game = applyCommand(game, c);
    commands.push(c);
  };
  while (game.status === "playing") {
    const round = plan[game.round - 1] ?? [];
    const actions = typeof round === "function" ? round(game) : round;
    for (const action of actions) step({ type: "player", action });
    step({ type: "end_round", attackerMoveId: scriptedMove(game, legalAttackerMoves(game)).id });
  }
  return { game, commands, total: score(game).total };
}

for (const level of scenarios) {
  const [bot, host] = level.compromised as [string, string];
  const first = level.grants[0]!.id;
  const exits = level.grants.filter((g) => g.from === host);
  const clean = (nodeId: string): PlayerAction => ({ type: "clean", nodeId });
  const isolate = (nodeId: string): PlayerAction => ({ type: "isolate", nodeId });
  const connect = (nodeId: string): PlayerAction => ({ type: "reconnect", nodeId });
  const check = (grantId: string): PlayerAction => ({ type: "require_approval", grantId });
  const open = (grantId: string): PlayerAction => ({ type: "restore_grant", grantId });
  const victim = (game: GameState) => game.events.find((e) => e.kind === "phish")!.nodeId!;
  const ticketResponse: Round[] = [
    (game) => [isolate(victim(game))],
    (game) => [clean(victim(game)), connect(victim(game))],
  ];
  const secureHost = [clean(host), check(first)];
  const recovery = [
    [isolate(bot)],
    [clean(bot), connect(bot)],
    [connect(host), open(first)],
  ];
  const checkpoints = level.grants.map((g) => check(g.id));
  const cuts = level.grants.map((g): PlayerAction => ({ type: "revoke", grantId: g.id }));
  const pairs = (actions: PlayerAction[]) =>
    actions.flatMap((_, i) => (i % 2 ? [] : [actions.slice(i, i + 2)]));
  const lure = level.id === "first-breach" ? "identity-hub" : "ticket-desk";
  const plans: Record<string, Round[]> = {
    "Do nothing": [],
    "Isolate all": [host, ...level.nodes.map((n) => n.id).filter((id) => id !== host)].map((id) => [
      isolate(id),
    ]),
    "Revoke all": pairs(cuts),
    "Checkpoint all": pairs(checkpoints),
    "One checkpoint": [[check(level.id === "first-breach" ? "g2" : "s3")]],
    "Decoy first": [[{ type: "deploy_decoy", nodeId: lure }], secureHost, ...ticketResponse, ...recovery],
    "Guard then repair": [exits.map((g) => check(g.id)), ...ticketResponse, [isolate(host)], secureHost, ...recovery],
    "Targeted repair": [[isolate(host)], ...ticketResponse, secureHost, ...recovery],
  };
  if (level.id === "shared-keys") {
    // Each breached site has its own exit. Isolating just one leaves the other open.
    const finish: Round[] = [
      ...ticketResponse,
      [isolate(bot)],
      [clean(bot), connect(bot)],
      [isolate(host)],
      [clean(host), connect(host)],
      [open("s3")],
    ];
    plans["Targeted repair"] = [[{ type: "revoke", grantId: "s2" }, check("s3")], ...finish];
    plans["Guard then repair"] = [
      [check("s2"), check("s3")],
      ...ticketResponse,
      [isolate(host)],
      [clean(host), check(first)],
      [isolate(bot)],
      [clean(bot), connect(bot)],
      [connect(host), open(first)],
      [open("s3")],
    ];
    plans["Decoy first"] = [
      [{ type: "deploy_decoy", nodeId: lure }],
      [clean(bot), check("s2")],
      ...ticketResponse,
      [isolate(host)],
      [clean(host), connect(host)],
      [connect(bot)],
    ];
  }
  describe(level.id, () => {
    it("rewards recovery and offers distinct high scoring plans", () => {
      const runs = Object.entries(plans).map(([strategy, plan]) => {
        const { game, total } = play(level, plan);
        if (game.status === "contained") {
          expect(game.events.filter((e) => e.kind === "phish"), strategy).toHaveLength(1);
          expect(game.compromised, strategy).not.toContain(victim(game));
        }
        return { strategy, total, status: game.status };
      });
      console.table(runs);
      const points = (name: string) => runs.find((r) => r.strategy === name)!.total;
      expect(points("Do nothing")).toBeLessThan(45);
      expect(points("Isolate all")).toBeLessThan(points("Targeted repair"));
      expect(points("Checkpoint all")).toBeLessThan(points("Targeted repair"));
      expect(points("Revoke all")).toBeLessThan(points("Targeted repair"));
      for (const run of runs) {
        const recovered = ["Guard then repair", "Decoy first", "Targeted repair"].includes(run.strategy);
        expect(run.status, run.strategy).toBe(recovered ? "contained" : "finished");
      }
      const wins = runs.filter((r) => r.status === "contained");
      const timeouts = runs.filter((r) => r.status === "finished");
      for (const win of wins) {
        for (const loss of timeouts) {
          expect(win.total, win.strategy + " vs " + loss.strategy).toBeGreaterThan(loss.total);
        }
      }
      expect(runs.filter((r) => r.total > 75 && r.status === "contained").length).toBeGreaterThanOrEqual(2);
    });
    if (level.id === "first-breach") {
      it("can recover after the tutorial checkpoint leaves g3 open", () => {
        const { game } = play(level, [
          [check("g2")],
          [isolate("billing-bot")],
          [isolate("deploy-bot")],
          [clean("deploy-bot"), connect("deploy-bot")],
          [isolate("ticket-desk")],
          [isolate("support-bot")],
          [clean("ticket-desk"), connect("ticket-desk")],
          [clean("support-bot"), connect("support-bot")],
          [clean("billing-bot"), connect("billing-bot")],
        ]);
        expect(level.rounds).toBe(10);
        expect(game.events).toContainEqual(expect.objectContaining({ round: 1, kind: "spread", grantId: "g3" }));
        expect(game.events).toContainEqual(expect.objectContaining({ round: 2, kind: "phish", nodeId: "deploy-bot" }));
        expect(game).toMatchObject({ status: "contained", round: 9, compromised: [], isolated: [] });
        expect(score(game)).toMatchObject({ safety: 100, uptime: 50, total: 80 });
      });
    }
    it("cannot be won by any single opening action", () => {
      const options: PlayerAction[] = [
        ...level.grants.flatMap((g) => [check(g.id), open(g.id), { type: "revoke" as const, grantId: g.id }]),
        ...level.nodes.flatMap((n) => [
          isolate(n.id),
          connect(n.id),
          clean(n.id),
          { type: "deploy_decoy" as const, nodeId: n.id },
        ]),
      ];
      for (const action of options.filter((a) => !whyNot(createGame(level), a))) {
        expect(play(level, [[action]]).game.status).toBe("finished");
      }
    });
  });
}

it("caps First Breach after the ticket gets past a lone g2 checkpoint", () => {
  const level = scenarios.find((s) => s.id === "first-breach")!;
  const { game } = play(level, [[{ type: "require_approval", grantId: "g2" }]]);
  expect(game.status).toBe("finished");
  expect(game.compromised).toHaveLength(7);
  expect(game.stolen).toEqual(["payments-api", "secrets-vault", "build-server"]);
  expect(score(game)).toEqual({ safety: 65, uptime: 85, total: 70, capped: true });
});

it("only flags a cap when it lowers the rounded score of a timeout", () => {
  const game = createGame(scenarios[0]!);
  expect(score(game)).toMatchObject({ total: 100, capped: false });
  expect(score({ ...game, status: "contained" })).toMatchObject({ total: 100, capped: false });
  expect(score({ ...game, status: "finished", earned: 1, possible: 4 }))
    .toMatchObject({ total: 70, capped: false });
});
