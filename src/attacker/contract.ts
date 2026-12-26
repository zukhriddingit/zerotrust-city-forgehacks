import { z } from "zod";
import { CommandSchema, type AttackerMove } from "@/engine/types";

export const haikuModel = "claude-haiku-5-5";

/**
 * The browser sends the game's history, not a description of it. The server replays
 * that history itself, so no text typed in the browser can reach the model.
 */
export const AttackerRequestSchema = z.object({
  scenarioId: z.string().max(60),
  commands: z.array(CommandSchema).max(200),
});

export const AttackerResponseSchema = z.object({
  moveId: z.string(),
  reasoning: z.string(),
  source: z.enum(["model", "scripted", "none"]),
  // Only these public categories cross the wire. Never return a provider error.
  fallback: z.enum(["disabled", "timeout", "busy", "unavailable", "connection", "invalid"]).optional(),
});

export const HaikuResponseSchema = AttackerResponseSchema.extend({
  source: z.literal("model"),
  model: z.literal(haikuModel),
  fallback: z.never().optional(),
});

export type AttackerRequest = z.infer<typeof AttackerRequestSchema>;
export type AttackerResponse = z.infer<typeof AttackerResponseSchema>;

// A voluntary wait is still a decision. Only a forced pass has no source.
export function forcedPass(moves: AttackerMove[]): AttackerResponse | null {
  return moves.length === 1 && moves[0]?.kind === "wait"
    ? { moveId: "wait", source: "none", reasoning: "No move available" }
    : null;
}
