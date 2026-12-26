import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { disableConsoleIntercept: true, env: { LLM_MODE: "scripted" }, include: ["tests/**/*.test.ts"] },
});
