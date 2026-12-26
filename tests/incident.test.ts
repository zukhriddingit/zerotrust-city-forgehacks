import { expect, it } from "vitest";
import { replay, score } from "@/engine/game";
import { debrief } from "@/engine/debrief";
import { getScenario } from "@/scenarios";
import type { Command, PlayerAction } from "@/engine/types";
import { dataOutcome, riskyPermission, serviceHistory } from "@/components/hud/history";
import { checkpoint } from "@/components/hud/guide";

const first = getScenario("first-breach")!;
const player = (action: PlayerAction): Command => ({ type: "player", action });
const turn = (attackerMoveId = "wait"): Command => ({ type: "end_round", attackerMoveId });
const isolate = (nodeId: string) => player({ type: "isolate", nodeId });
const repair = (nodeId: string) => [
  player({ type: "clean", nodeId }), player({ type: "reconnect", nodeId }),
];

it("counts played rounds only, including overlapping outages and repairs", () => {
  const commands = [player(checkpoint), turn(), isolate("ticket-desk"), turn(), isolate("support-bot"), turn(),
    ...repair("ticket-desk"), turn(), ...repair("support-bot"), turn()];
  const game = replay(first, commands);
  expect(game.status).toBe("contained");
  expect(game.possible).toBe(100);
  expect(serviceHistory(first, commands, debrief(commands, first).mostExpensive).effects)
    .toEqual(["Customer support stopped", "Refunds stopped"]);
  expect(serviceHistory(first, commands)).toMatchObject({ rounds: 5, jobs: [
    { down: 3, slow: 2 }, { down: 2, slow: 0 }, { down: 0, slow: 0 },
  ] });
  expect(dataOutcome(game)).toMatchObject({ stolen: [], records: "kept", secrets: "kept" });
  expect(riskyPermission(game)).toContain("never crossed");
});

it("separates exposure and entry from theft on a timeout", () => {
  const crossed = [turn("spread:g2"), turn("spread:g6")];
  expect(dataOutcome(replay(first, crossed)).records).toBe("kept");
  const commands = [...crossed, turn("steal:customer-vault"), ...Array<Command>(7).fill(turn())];
  const game = replay(first, commands);
  expect(game.status).toBe("finished");
  expect(score(game)).toEqual({ safety: 45, uptime: 100, total: 67, capped: false });
  expect(dataOutcome(game)).toMatchObject({ records: "stolen", secrets: "kept", stolen: ["Customer Vault"] });
  expect(riskyPermission(game)).toContain("Ticket Desk → Identity Hub");
  expect(serviceHistory(first, commands).jobs.every(j => j.down === 0 && j.slow === 0)).toBe(true);
});

it("describes a guard refusal and a decoy without claiming entry", () => {
  expect(riskyPermission(replay(first, [player(checkpoint), turn("spread:g2")]))).toContain("blocked entry");
  const trap = player({ type: "deploy_decoy", nodeId: "identity-hub" });
  const commands = [trap, turn("spread:g2")];
  expect(riskyPermission(replay(first, commands))).toContain("decoy caught");
  expect(serviceHistory(first, commands).jobs[1]!.down).toBe(1);
});
