# ZeroTrust City

A hijacked support bot can reach both vaults. Which road would you close to protect the data and keep the city working?

A single-player 3D strategy game for ForgeHacks December 2026 · AI + Cybersecurity.

**[Play ZeroTrust City on ChatGPT Sites](https://zerotrust-city.zukhriddinfakhriddinov.chatgpt.site)**

**[Watch the demo video](https://youtu.be/1k31SPp3qtQ)** (2:23). Claude Haiku 5.5 chose every attacker move in it. Read the [transcript](docs/demo/transcript.md).

Start with **First Breach** to protect an online shop’s customer records while keeping replies and refunds moving. **Shared Keys** asks you to spot a permission nobody needs. The incident report shows what was stolen and which jobs slowed down or stopped.

## ForgeHacks December 2026

This is a public source snapshot for the **AI + Cybersecurity** track. We kept the development history in a separate private repository. Short revision IDs in the test reports refer to those development builds.

During the event we built the 3D city, two levels, the AI opponent, the repair guide and the review tools. The game lets students practise a decision they face when connecting an AI assistant to real tools. Which permissions does it need to do its job, and what could happen if it gets more?

The [hosted game](hosted/README.md) and the local Next.js app share the same rules, scenarios and 3D scene. You can test both builds without a model account.

## Review your decisions

- After a turn, open **Inspect moves** in the duty log. Pick a round to see what the attacker could do, the choice it made, the permission involved and the effect on exposure and theft. For live turns, expand the comparison with the scripted opponent.
- After a win or timeout, open the run review. **What if?** compares another legal defence at the same point in the game. It shows the immediate costs and stops before the next attack. Your score stays unchanged.
- In **AI practice**, choose what a fictional university scheduling assistant can access. Check for missing or unnecessary permissions, try the safer setup and adjust your choices. Practice stays in your browser.

![A poisoned ticket hits Deploy Bot after the player isolates Billing Bot in First Breach. The duty log shows the scripted move.](docs/evidence/first-breach-poisoned-ticket.png)

## Play locally

Use Node.js 24 and npm from the project root. Installation needs registry access. The tests run offline.

```sh
npm ci --no-audit
npm run check
npm start -- -H 127.0.0.1
```

Open http://127.0.0.1:3000 on a computer with WebGL. No account or key is needed. For development use `npm run dev` in place of the last command.

1. Pick a building or road on the map or use the list. Tab to a defence or hover to preview the change in **data in reach**. Red roads with paired arrows show where the attacker can go.
2. Spend up to two points. A checkpoint blocks the attacker and halves work on that road. Revoking access stops the work. End the round to let the attacker move.
3. Isolate breached sites, clean them and reconnect them. Keep an eye on the other infected buildings as you reopen roads. Win by ending a round with no breached or offline sites. Your city score is 60% data safety and 40% uptime. If time runs out before you contain the attack, the most you can score is 70.

Watch for one more poisoned ticket. A trapped attacker can send it once, even if every breached site is offline. The ticket immediately compromises a clean, online bot. Isolate that bot before it can spread. Then clean and reconnect it.

You have 10 rounds on **First Breach**. The tutorial checkpoint leaves one point to spend in round one. On **Shared Keys** you have 12 rounds. Two exits are exposed, but one road carries no legitimate work.

## How the attacker works

Local play defaults to a scripted opponent. In live mode the server replays the commands, computes legal moves and asks Claude Haiku 5.5 to choose one ID. The server hides decoys and validates the result. The game writes the radio lines and calculates the score.

On the hosted Site, the **Haiku 5.5 only** label means a failed model call leaves the round unchanged. Choose **Retry Haiku** or **Continue with scripted opponent**. The latter plays the pending turn and the rest of this game locally, preserving earlier move labels. Restarting or changing levels resets the choice. Standard live mode can fall back to a labeled scripted move.

The attacker can send a ticket only when it has nothing to steal and no open road to use. It can target Support Bot, Billing Bot or Deploy Bot. After a guard refuses entry, the attacker cannot try that road again until its status changes. If waiting is the only option, the duty log says “No move available” and the game skips the model.

## Playtest results

The [offline AI evaluation](docs/evidence/ai-evaluation.md) compares each recorded decision with the script using the same game state. In one saved game Haiku matched the script on all four decisions. Five forced passes involved no model. A separate historical experiment recorded two different ticket targets from one position. The evidence shows variation, and the stronger opponent remains an open question.

Run the saved replay, both ticket outcomes and the two maps’ defence plans without calling a model.

```sh
npm test -- tests/evaluation.test.ts tests/balance.test.ts --no-file-parallelism
```

Isolating Ticket Desk and passing scores 54 against the script. The scripted Targeted repair plan scores 82 on First Breach and 90 on Shared Keys.

The [tutorial game](docs/evidence/cloud-haiku-first-breach-tutorial-10.json) ended in round 9 with 80 points against live Haiku 5.5. The same plan also scored 80 against the script.

**Earlier games with the ticket** · First Breach had 8 rounds. [First Breach, 83](docs/evidence/cloud-ticket-first-breach.json) shows the ticket hitting Deploy Bot. [Shared Keys, 90](docs/evidence/cloud-ticket-shared-keys.json) shows it hitting Billing Bot.

**Before the ticket rule** · First Breach (8 rounds) [no defence, 44](docs/evidence/cloud-haiku-first-breach-idle.json), [g2, 70](docs/evidence/cloud-haiku-first-breach-g2.json) and [repair, 86](docs/evidence/cloud-haiku-first-breach-repair.json). Shared Keys [no defence, 42](docs/evidence/cloud-haiku-shared-keys-idle.json) and [repair, 91](docs/evidence/cloud-haiku-shared-keys-repair.json).

[Architecture](docs/ARCHITECTURE.md) · [Balance results](docs/evidence/balance.md)

## Credits

Built with Next.js, React, Three.js, React Three Fiber, Zustand and Zod. [Harbour art, music, ambience and sound effect credits](public/CREDITS.md).

Claude Opus 5.6, Claude Sonnet 5.6, GPT-6.3 Astra and Gemini Neon voted on which idea to build. Claude Code built the starter game and wrote the architecture, plan and numbered prompts. OpenAI Codex did most of the later development. Claude Code then reviewed and tested the build.

Released under the [MIT License](LICENSE).
