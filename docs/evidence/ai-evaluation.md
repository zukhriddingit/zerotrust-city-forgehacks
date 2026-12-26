# How did the AI play?

**One saved game, four model decisions, four matches with the script.** A separate test found two different ticket targets from one position. Neither result shows which opponent is stronger.

## Reproduce offline

From the project root with dependencies installed, run

```sh
npm test -- tests/evaluation.test.ts tests/balance.test.ts --no-file-parallelism
```

The [evaluation](../../tests/evaluation.test.ts) replays saved commands and prints the legal choices, accepted moves, timings and script comparisons. [Balance tests](../../tests/balance.test.ts) print eight defence plans for First Breach, then the same eight for Shared Keys. No server or model is needed.

## First Breach · saved game

In the [10-round tutorial game](cloud-haiku-first-breach-tutorial-10.json), the player won in round 9 with 80 points. Each row starts immediately after the player's actions. The script sees the exact position and legal list for that decision. Its answer never changes the recorded history.

| Round | Legal choices | Haiku 5.5 and script both chose | Recorded time |
|---|---:|---|---:|
| 1 | 3 | Enter Billing Bot via g3 | 859 ms |
| 2 | 3 | Send a fake ticket to Deploy Bot | 1,814 ms |
| 3 | 2 | Wait | 759 ms |
| 4 | 2 | Wait | 611 ms |

All 4 accepted decisions were legal (100%). There were 3 distinct move IDs across 4 different positions and 0 fallbacks. Median response time was 809 ms. The slowest was 1,814 ms. Times include the local server. Rounds 5–9 had only a forced pass. They contribute no choices or timings to these figures.

The game enforces legality before accepting a move. This log cannot tell us how often an unrestricted model would make an illegal choice.

## Shared Keys · historical variation

[The earlier test on dbcfd24](balance.md#live-tests-on-the-10-round-build) reports 20 trials with s2 revoked and s3 guarded. Haiku chose Billing Bot 18 times and Deploy Bot twice. It had 0 fallbacks, a median of 2,337.5 ms and a maximum of 3,413 ms. Those are historical totals. The repository has no individual trace for the 20 trials.

The offline command reconstructs the position. The script chooses Billing Bot. The engine also allows a ticket to Deploy Bot, a guarded crossing at s3 or a wait. The two ticket outcomes expose different data.

| Ticket | Newly reachable path | Data in reach |
|---|---|---:|
| Billing Bot | Payments API → Customer Vault | 0% → 44% |
| Deploy Bot | Build Server → Secrets Vault | 0% → 35% |

Neither ticket steals data immediately. A player protecting customer records may need to change course to protect company secrets.

## Scripted defence results

Doing nothing timed out with 43 on First Breach and 42 on Shared Keys. Targeted repair contained both attacks with 82 and 90. Three of the eight plans won on each map. See [all scores](balance.md#scripted-results). These compare player strategies against the same script.
