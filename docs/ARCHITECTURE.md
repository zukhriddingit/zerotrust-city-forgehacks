# Architecture

The game runs in the browser. The local Next.js app and the [hosted Vite build](../hosted/README.md) share the same rules. Each uses a server route to ask the AI attacker for its move.

```
 Player                Browser                                   Server
 ──────   click   ┌──────────────┐   commands so far    ┌─────────────────────┐
         ───────► │ store.ts     │ ───────────────────► │ /api/attacker       │
                  │  commands[]  │                      │  1. replay commands │
                  │  game state  │                      │  2. list legal moves│
                  └──┬────────┬──┘ ◄─────────────────── │  3. model picks one │
                     │        │     move id + radio text └──────────┬──────────┘
              ┌──────▼──┐  ┌──▼───┐                                │
              │ 3D city │  │ HUD  │          both sides run the    │
              └─────────┘  └──────┘          same src/engine ◄─────┘
```

## Why it is built this way

**No separate Python backend.** The graph has about ten nodes, so blast radius takes well under a millisecond in the browser. Keeping it there makes hover previews instant, means one language and one deploy, and leaves no socket to drop during judging.

**Rounds instead of real time.** A model answer takes a few seconds. In a round-based game that pause is the attacker thinking. In a real-time game it would be lag.

**A command list instead of saved state.** A game is a scenario plus a list of commands. The same list always gives the same result. That gives us replays, simple tests, and a server that cannot be lied to about the state of the game.

**The model picks from a list.** The server works out every legal move and the model returns one id. A confused or manipulated model can play badly, but it cannot cheat or break the game.

**A turn can be retried.** In Haiku-only mode, a failed request leaves the turn unchanged. The player can retry or switch to the scripted opponent. Standard mode can fall back to a labelled scripted move.

## The permission graph

- **Node:** an agent, a service or a vault. `value` is what it costs to lose its data.
- **Grant:** a one-way road. `from` may act on `to`. It is open, behind a checkpoint, or revoked.
- **Workflow:** a legitimate job that needs a set of roads. This is what makes over-reacting expensive.

**Blast radius** is a breadth-first search from every compromised node along open roads. It stops at checkpoints, isolated buildings and decoys. The percentage is the value in reach divided by the value of everything.

### When the attacker is trapped

Data in reach measures open roads. The attacker has one other way in. If no theft or open road is available, `legalAttackerMoves()` lists a `phish` ID for each clean, online bot in the scenario’s `phishTargets`. Even a fully isolated attacker can send this ticket once. It breaches the chosen bot immediately. Cleaning the last breach removes the attacker.

Replay records the spent ticket and each guard refusal. A refused road is unavailable until its grant changes. The store and the server both skip the model if only `wait` remains. That pass has source `none` and the label “No move available”. A voluntary wait keeps its actual source.

## Actions and their price

| Action | Cost | Effect | Downside |
|---|---|---|---|
| Revoke access | 1 | Cuts the road | Jobs on that road stop |
| Add a checkpoint | 1 | A human refuses the attacker | Jobs on that road earn half |
| Restore access | 1 | Reopens the road | Opens it for the attacker too |
| Isolate | 2 | Cuts every road to a building | Every job through it stops |
| Clean | 1 | Removes the attacker from an isolated building | It has to be isolated first |
| Reconnect | 1 | Brings it back online | Risky if it was not cleaned |
| Swap for a decoy | 2 | Catches and isolates whoever enters | Real work cannot pass through it |

## Real security ideas behind the game

| In the game | In real life |
|---|---|
| Roads an agent never needed | Excessive permissions |
| One agent opening the way to another | Cascading failure across agents |
| Checkpoint | Human approval for risky actions |
| Decoy | Honeypot |
| Isolate, clean, reconnect | Contain, eradicate, recover |

## Files

| Path | Job |
|---|---|
| `src/engine/types.ts` | Shared contract, checked with zod |
| `src/engine/graph.ts` | Blast radius, legal moves, service health |
| `src/engine/game.ts` | Rules, scoring, replay, action preview |
| `src/scenarios/*.json` | Levels. Data only |
| `src/attacker/` | Request format and the scripted attacker |
| `src/app/api/attacker/route.ts`, `hosted/route.ts` | Validate history and handle attacker turns |
| `src/server/llm.ts`, `hosted/llm.ts` | Make model requests on the server |
| `src/store.ts` | Connects the engine to the screen |
| `src/components/` | 3D city and interface |

## Known limits

- Next.js counts requests in memory per instance. The hosted Worker shares a limit of 30 requests per IP per rolling minute using Cloudflare D1. Set a separate provider spend limit for live play.
- Claude Haiku 5.5 picks one legal move ID. The game writes the radio line. The duty log labels each move.
- Claude Code tested both tuned levels on a Mac at `de3ad6d`. The live model made all 66 moves. First Breach had 8 rounds in those runs, before the cap and the extra ticket. Both levels have since been played live with the ticket. The older `live-*.json` files predate tuning. First Breach now has 10 rounds and Shared Keys has 12. See [playtest results](evidence/balance.md).
- Two levels share the harbour and keyboard controls. The interface targets desktop WebGL. [Browser checks](evidence/interface.md) list outstanding human verification.
