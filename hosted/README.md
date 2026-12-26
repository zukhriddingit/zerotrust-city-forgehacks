# ZeroTrust City on ChatGPT Sites

Site version 5 (Sites source `2297fcd`) matches the hosted code at GitHub commit `b4fb781`. It updates the Vite build of `dfdaa5b` with safer repair advice and a shared request limit. It imports the engine, scenarios, repair guide, store, 3D scene and public assets from the parent project. The Site has its own responsive layout, client entry point and Cloudflare Worker. The Worker serves the bundled game and handles the attacker route using server bindings. Live games start in Haiku-only mode.

From the repository root on Node 24, run `npm ci`, `node hosted/build.mjs` and `node hosted/verify.mjs`. Vite comes with the locked Vitest toolchain. Run `node hosted/preview.mjs` for a scripted preview. No model access is needed. The Site identity and runtime settings stay outside this repository.

## Attacker requests

The Site binds Cloudflare D1 as `DB`. The build copies the SQL and migration journal into `dist/drizzle`. The published archive includes both files under `drizzle/` and `dist/drizzle/`, alongside `.openai/hosting.json` and `dist/server/index.js`. All Worker instances share a rolling limit of 30 POSTs to `/api/attacker` per 60 seconds per Cloudflare client IP. Invalid requests use the same slots. D1 stores a hash and expiry for each slot. The next POST clears expired slots.

The Worker ignores `X-Forwarded-For`. If Sites omits `CF-Connecting-IP`, those requests share one limit. A database failure returns 503 before the model runs. The Next.js development server has its own in-memory limit.

Run `npm test -- tests/hosted.test.ts` to exercise the Worker offline with a stubbed model and the same SQL in Node’s built-in SQLite.
