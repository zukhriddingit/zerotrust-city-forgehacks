import { z } from "zod";
import { AttackerRequestSchema, forcedPass, haikuModel, type AttackerResponse } from "@/attacker/contract";
import { attackerPrompt, radioLine } from "@/attacker/prompt";
import { scriptedMove } from "@/attacker/scripted";
import { replay } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import { getScenario } from "@/scenarios";
import { askModel, isLive, ModelStopError } from "@/server/llm";
import { allowRequest } from "@/server/rateLimit";

// Before the first turn we can identify scripted-only games. A configured
// provider is never proof that a move actually came from the model.
export function GET() {
  return Response.json({ scriptedOnly: !isLive() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!allowRequest(request)) return Response.json({ error: "Too many requests" }, { status: 429 });
  const parsed = AttackerRequestSchema.safeParse(await request.json().catch(() => null));
  const scenario = parsed.success ? getScenario(parsed.data.scenarioId) : undefined;
  if (!parsed.success || !scenario) return Response.json({ error: "Bad request" }, { status: 400 });

  let state: ReturnType<typeof replay>;
  try {
    state = replay(scenario, parsed.data.commands);
  } catch {
    return Response.json({ error: "That history is not a legal game" }, { status: 400 });
  }
  if (state.status !== "playing") return Response.json({ error: "The game is over" }, { status: 409 });

  const moves = legalAttackerMoves(state);
  const pass = forcedPass(moves);
  if (pass) return Response.json(pass);
  const haikuOnly = new URL(request.url).searchParams.get("opponent") === "haiku";

  function result(moveId: string, source: "model" | "scripted"): AttackerResponse {
    const move = moves.find((m) => m.id === moveId)!;
    return { moveId, source, reasoning: radioLine(state, move) };
  }
  const fallback = (why: AttackerResponse["fallback"]) => haikuOnly
    ? Response.json({ error: "Haiku unavailable" }, { status: 503 })
    : Response.json({ ...result(scriptedMove(state, moves).id, "scripted"), fallback: why });
  if (!isLive()) return fallback("disabled");

  try {
    const { system, text, ids } = attackerPrompt(state);
    const { choice, ...usage } = await askModel({
      system,
      schema: z.object({ moveId: z.enum(ids) }),
      content: [{ type: "text", text }],
    });
    if (haikuOnly && usage.model !== haikuModel) return fallback("invalid");
    return Response.json({ ...result(choice.moveId, "model"), ...usage });
  } catch (error) {
    // SDK messages can include request content. Log only the reason or the error type.
    const reason = error instanceof ModelStopError ? error.reason : error instanceof Error ? error.name : "unknown";
    console.warn("Game AI unavailable", reason ?? "unknown");
    if (error instanceof ModelStopError) return fallback("invalid");
    return fallback(reason === "APIConnectionTimeoutError" ? "timeout" : "unavailable");
  }
}
