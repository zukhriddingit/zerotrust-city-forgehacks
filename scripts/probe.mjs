// Start the app first. Forced passes never make a model request.
import { mkdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";

const base = process.env.PROBE_URL ?? "http://localhost:3000";
const scenarioId = process.argv[2] ?? "first-breach";
const commands = [];
const turns = [];
const date = new Date().toISOString();
const input = process.argv.includes("--play")
  ? createInterface({ input: process.stdin, output: process.stdout })
  : null;
const saving = process.argv.includes("--save");

for (;;) {
  const previous = commands.length;
  if (input) {
    const line = await input.question("Actions (type id, comma separated, Enter to pass): ");
    for (const item of line.split(",").filter((x) => x.trim())) {
      const [type, id] = item.trim().split(/\s+/);
      const key = ["revoke", "require_approval", "restore_grant"].includes(type) ? "grantId" : "nodeId";
      commands.push({ type: "player", action: { type, [key]: id } });
    }
  }
  const start = performance.now();
  const response = await fetch(`${base}/api/attacker`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scenarioId, commands }),
  });
  if (response.status === 409) break;
  if (!response.ok) {
    console.error(`HTTP ${response.status}`);
    if (input && response.status === 400) {
      commands.length = previous;
      continue;
    }
    process.exit(1);
  }
  const { moveId, reasoning, source, model, inputTokens, outputTokens } = await response.json();
  const ms = Math.round(performance.now() - start);
  console.log(`${turns.length + 1}. ${moveId}  [${source}]  ${reasoning}  ${ms}ms`);
  if (saving && source !== "model" && !(source === "none" && moveId === "wait")) {
    throw new Error("Non-model decision. Stopping without saving live evidence.");
  }
  turns.push({ moveId, reasoning, source, model, ms, inputTokens, outputTokens });
  commands.push({ type: "end_round", attackerMoveId: moveId });
}
input?.close();
const times = turns.filter((t) => t.source !== "none").map((t) => t.ms).sort((a, b) => a - b);
if (times.length) {
  const middle = Math.floor(times.length / 2);
  const median = times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
  console.log(`Median ${median}ms, slowest ${times.at(-1)}ms, over 6s ${times.filter((t) => t > 6000).length}/${times.length}`);
}
if (saving && turns.some((t) => t.source === "model")) {
  const file = process.argv[process.argv.indexOf("--save") + 1] ?? "live-game";
  if (!/^[a-z0-9-]+$/.test(file)) throw new Error("Use a simple evidence name");
  await mkdir("docs/evidence", { recursive: true });
  await writeFile(
    `docs/evidence/${file}.json`,
    JSON.stringify({ date, scenarioId, commands, turns }, null, 2) + "\n",
    { flag: "wx" },
  );
}
