import { ScenarioSchema } from "@/engine/types";
import firstBreach from "./first-breach.json";
import sharedKeys from "./shared-keys.json";

export const scenarios = [firstBreach, sharedKeys].map((raw) => ScenarioSchema.parse(raw));
export const getScenario = (id: string) => scenarios.find((s) => s.id === id);
