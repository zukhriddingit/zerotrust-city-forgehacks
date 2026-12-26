import { z } from "zod";

/** Shared contract. Engine, API, scene and HUD all import from here. */

export const NodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** agent = an AI worker, service = API or server, vault = sensitive data */
  kind: z.enum(["agent", "service", "vault"]),
  position: z.tuple([z.number(), z.number()]),
  /** What it costs if the data here is stolen. Zero for most agents. */
  value: z.number().min(0),
});

/** A road. `from` is allowed to act on `to`. */
export const GrantSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  scope: z.enum(["read", "write", "admin"]),
});

/** A legitimate job. It earns full value on open roads, half through a checkpoint, nothing when cut. */
export const WorkflowSchema = z.object({
  id: z.string(),
  name: z.string(),
  grants: z.array(z.string()).min(1),
  value: z.number().positive(),
});

export const ScenarioSchema = z.object({
  id: z.string(),
  name: z.string(),
  briefing: z.string(),
  rounds: z.number().int().positive(),
  actionPoints: z.number().int().positive(),
  /** Nodes the attacker already controls when the game starts. */
  compromised: z.array(z.string()).min(1),
  phishTargets: z.array(z.string()),
  nodes: z.array(NodeSchema),
  grants: z.array(GrantSchema),
  workflows: z.array(WorkflowSchema),
});

export const PlayerActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("revoke"), grantId: z.string() }),
  z.object({ type: z.literal("require_approval"), grantId: z.string() }),
  z.object({ type: z.literal("restore_grant"), grantId: z.string() }),
  z.object({ type: z.literal("isolate"), nodeId: z.string() }),
  z.object({ type: z.literal("clean"), nodeId: z.string() }),
  z.object({ type: z.literal("reconnect"), nodeId: z.string() }),
  z.object({ type: z.literal("deploy_decoy"), nodeId: z.string() }),
]);

/** Everything that can change the game. A list of these is a full replay. */
export const CommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("player"), action: PlayerActionSchema }),
  z.object({ type: z.literal("end_round"), attackerMoveId: z.string() }),
]);

export type CityNode = z.infer<typeof NodeSchema>;
export type Grant = z.infer<typeof GrantSchema>;
export type Workflow = z.infer<typeof WorkflowSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type PlayerAction = z.infer<typeof PlayerActionSchema>;
export type Command = z.infer<typeof CommandSchema>;

export type GrantStatus = "open" | "approval" | "revoked";

export type AttackerMove = {
  id: string;
  kind: "spread" | "phish" | "steal" | "wait";
  from?: string;
  to?: string;
  grantId?: string;
  /** Plain description shown to the model and in the log. Never reveals decoys. */
  label: string;
};

export type GameEvent = {
  round: number;
  kind: "player" | "decoy_placed" | "phish" | "spread" | "blocked" | "decoy" | "steal" | "wait" | "workflow_down" | "end";
  text: string;
  nodeId?: string;
  grantId?: string;
};

export type GameState = {
  scenario: Scenario;
  round: number;
  actionPoints: number;
  status: "playing" | "contained" | "finished";
  grants: Record<string, GrantStatus>;
  compromised: string[];
  isolated: string[];
  decoys: string[];
  stolen: string[];
  earned: number;
  possible: number;
  events: GameEvent[];
};
