import { applyCommand, whyNot } from "@/engine/game";
import { blastRadius, workflowHealth } from "@/engine/graph";
import type { GameState, PlayerAction, Workflow } from "@/engine/types";

export function previewImpact(game: GameState, action: PlayerAction | null) {
  if (!action || whyNot(game, action)) return null;
  const after = applyCommand(game, { type: "player", action });
  return { after, percent: blastRadius(after).percent };
}

const consequences: Record<string, [string, string, string]> = {
  w1: ["No replies", "Slower replies", "Replies resume"],
  w2: ["Refunds on hold", "Slower refunds", "Refunds resume"],
  w3: ["Updates on hold", "Slower updates", "Updates resume"],
};

export function jobImpact(game: GameState, job: Workflow, after?: GameState) {
  const current = workflowHealth(game, job);
  const projected = after ? workflowHealth(after, job) : current;
  const change = projected !== current;
  const status = projected === 1 ? "Running" : projected ? "Slowed" : "Down";
  return {
    status: change ? current * 100 + "% → " + projected * 100 + "%" : status,
    affected: change || projected < 1,
    warning: projected < 1,
    detail: consequences[job.id]?.[projected * 2],
  };
}
