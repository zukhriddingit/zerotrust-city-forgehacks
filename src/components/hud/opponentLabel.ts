import type { AttackerResponse } from "@/attacker/contract";

const fallbackText = {
  disabled: "Claude is off",
  timeout: "Reply timed out",
  unavailable: "Service unavailable",
  busy: "Request limit reached",
  connection: "Server unreachable",
  invalid: "No valid reply",
};

export function opponentLabel(attack: AttackerResponse | null, scriptedOnly: boolean | null = null, strict = false) {
  if (!attack && strict) return {
    name: "Awaiting first move",
    detail: scriptedOnly === null ? "Live status unknown" : scriptedOnly ? "Live mode is off" : "Live mode configured",
  };
  if (!attack) return scriptedOnly
    ? { name: "Scripted attacker", detail: "Claude is off" }
    : { name: "Awaiting first move", detail: "No move yet" };
  if (attack.source === "none") return { name: "No move available", detail: "Forced pass" };
  if (attack.source === "model") return { name: "Claude Haiku 5.5", detail: "Live AI move" };
  return { name: "Scripted attacker", detail: attack.fallback ? fallbackText[attack.fallback] : "Scripted move" };
}
