import { create } from "zustand";
import { AttackerResponseSchema, forcedPass, HaikuResponseSchema, type AttackerResponse } from "@/attacker/contract";
import { radioLine } from "@/attacker/prompt";
import { scriptedMove } from "@/attacker/scripted";
import { applyCommand, createGame, whyNot } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import type { Command, GameState, PlayerAction, Scenario } from "@/engine/types";
import { scenarios } from "@/scenarios";

export type Selection = { type: "node" | "grant"; id: string } | null;

// Read the launch URL at the decision boundary, even before the status check returns.
export function haikuOnly() {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("opponent") === "haiku";
}

type Store = {
  game: GameState;
  commands: Command[];
  selection: Selection;
  preview: PlayerAction | null;
  thinking: boolean;
  retryHaiku: boolean;
  localOpponent: boolean;
  lastAttack: AttackerResponse | null;
  attacks: AttackerResponse[];
  select: (selection: Selection) => void;
  setPreview: (action: PlayerAction | null) => void;
  act: (action: PlayerAction) => void;
  endRound: (choice?: "continue-scripted") => Promise<void>;
  start: (scenario: Scenario) => void;
};

const fresh = (scenario: Scenario) => ({
  game: createGame(scenario),
  commands: [] as Command[],
  selection: null,
  preview: null,
  thinking: false,
  retryHaiku: false,
  localOpponent: false,
  lastAttack: null,
  attacks: [] as AttackerResponse[],
});

export const useStore = create<Store>((set, get) => ({
  ...fresh(scenarios[0]!),
  select: (selection) => set({ selection, preview: null }),
  setPreview: (preview) => set({ preview }),
  start: (scenario) => set(fresh(scenario)),
  act: (action) => {
    const { game, commands, thinking } = get();
    if (thinking || whyNot(game, action)) return;
    const command: Command = { type: "player", action };
    set({ game: applyCommand(game, command), commands: [...commands, command], preview: null, retryHaiku: false });
  },
  endRound: async (choice) => {
    const { game, commands, thinking, retryHaiku, localOpponent } = get();
    if (thinking || game.status !== "playing") return;
    // Consume this explicit choice only once, on the failed turn.
    if (choice === "continue-scripted" && !retryHaiku) return;
    const local = localOpponent || choice === "continue-scripted";
    const moves = legalAttackerMoves(game);
    const pass = forcedPass(moves);
    let attack: AttackerResponse;
    if (pass) {
      attack = pass;
    } else if (local) {
      const move = scriptedMove(game, moves);
      attack = { moveId: move.id, reasoning: radioLine(game, move), source: "scripted" };
    } else {
      const strict = haikuOnly();
      set({ thinking: true, preview: null, retryHaiku: false });
      let fallback: AttackerResponse["fallback"] = "connection";
      try {
        const response = await fetch(strict ? "/api/attacker?opponent=haiku" : "/api/attacker", {
          method: "POST",
          signal: AbortSignal.timeout(9000),
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scenarioId: game.scenario.id, commands }),
        });
        if (!response.ok) {
          fallback = response.status === 429 ? "busy" : "unavailable";
          throw new Error("Unavailable");
        }
        fallback = "invalid";
        attack = (strict ? HaikuResponseSchema : AttackerResponseSchema).parse(await response.json());
        if (attack.source === "none" || !moves.some((m) => m.id === attack.moveId)) throw new Error("Illegal move");
      } catch (error) {
        if (strict) {
          if (get().commands === commands) set({ thinking: false, retryHaiku: true });
          return;
        }
        if (error instanceof Error && error.name === "TimeoutError") fallback = "timeout";
        const move = scriptedMove(game, moves);
        attack = { moveId: move.id, reasoning: radioLine(game, move), source: "scripted", fallback };
      }
    }
    // The player may have restarted while the attacker was thinking.
    if (get().commands !== commands) return;
    const command: Command = { type: "end_round", attackerMoveId: attack.moveId };
    set({
      game: applyCommand(game, command),
      commands: [...commands, command],
      lastAttack: attack,
      attacks: [...get().attacks, attack],
      localOpponent: local,
      retryHaiku: false,
      preview: null,
      thinking: false,
    });
  },
}));
