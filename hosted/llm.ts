import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { haikuModel } from "@/attacker/contract";

/** The only file that talks to a model. Import it from route handlers only. */

export type Runtime = { LLM_MODE?: string; ANTHROPIC_API_KEY?: string };
export const isLive = (runtime?: Runtime) => runtime?.LLM_MODE === "live" && !!runtime.ANTHROPIC_API_KEY?.trim();
export const modelName = haikuModel;

export class ModelStopError extends Error {
  constructor(readonly reason: Anthropic.Message["stop_reason"]) {
    super("No usable model choice");
  }
}



export async function askModel<T extends z.ZodType>(opts: {
  system: string;
  content: Anthropic.ContentBlockParam[];
  schema: T;
  runtime?: Runtime;
}) {
  if (!isLive(opts.runtime)) throw new Error("Live mode unavailable");
  const client = new Anthropic({ apiKey: opts.runtime!.ANTHROPIC_API_KEY, timeout: 6_000, maxRetries: 0, logLevel: "off" });
  const response = await client.messages.parse({
    model: modelName,
    max_tokens: 2048,
    system: opts.system,
    messages: [{ role: "user", content: opts.content }],
    output_config: { effort: "low", format: zodOutputFormat(opts.schema) },
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new ModelStopError(response.stop_reason);
  }
  return {
    choice: opts.schema.parse(response.parsed_output),
    model: response.model,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}
