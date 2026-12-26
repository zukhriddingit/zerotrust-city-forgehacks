# Balance and live play

## Scripted results

First Breach gives you 10 rounds. Shared Keys gives you 12. Run `npm test` on Node 24 to replay the eight standard plans on both levels and the First Breach tutorial in [the balance tests](../../tests/balance.test.ts).

| Strategy | First Breach | Shared Keys |
|---|---:|---:|
| Do nothing | 43 | 42 |
| Isolate all | 46 | 31 |
| Revoke all | 47 | 56 |
| Checkpoint all | 64 | 70 |
| One checkpoint | 70 | 45 |
| Decoy first | 77 | 72 |
| Guard then repair | 79 | 88 |
| Targeted repair | 82 | 90 |

Only the last three plans contained the attack on each map. All three isolate the bot that opens the poisoned ticket, then clean and reconnect it. Every win beat every timeout. Three plans scored above 75 on First Breach and two did on Shared Keys. The tests also tried every legal opening action followed by passes. None won.

### Winning after the tutorial

Guard g2 and end the round with one point left. The scripted attacker takes g3. Isolate Billing Bot in round two. The poisoned ticket hits Deploy Bot. Isolate it in round three, then clean and reconnect it in round four. Isolate Ticket Desk and Support Bot in the next two rounds. Clean and reconnect Ticket Desk in round seven, Support Bot in round eight and Billing Bot in round nine.

This contains the attack in round 9 of 10. Safety is 100% and uptime is 50%, for a score of 80. The eight-round version ran out of time before the last repair.

### What the ticket changes

With nothing left to steal and no open road to use, the attacker can send one more poisoned ticket per game. This works even if every breached site is offline. The target must be an online, clean Support Bot, Billing Bot or Deploy Bot. A guard can refuse the attacker once per road. That road stays off the move list until its status changes.

- **First Breach** · Isolating Ticket Desk cuts data in reach to 0%. The script sends the ticket to Deploy Bot and opens a route to Secrets Vault. Passing from there leaves five sites breached and scores 54.
- **First Breach, one checkpoint** · Guarding g2 and passing lets the script steal from Payments API, then reach Deploy Bot by ticket. It steals from Secrets Vault and Build Server. Seven sites are breached. Safety is 65% and uptime is 85%. The timeout cap lowers the score from 73 to 70.
- **Shared Keys, one checkpoint** · Guarding s3 leaves the shared key open. After taking data from Secrets Vault and Build Server, the script sends a ticket to Billing Bot. It reaches Customer Vault through Payments API. The score is 45.

With no defence, the script still reaches Customer Vault first and then Secrets Vault on both maps. First Breach scores 43 after 10 rounds. Shared Keys scores 42 after 12.

## Live tests on the 10-round build

We ran `claude-haiku-5-5` on `dbcfd24` with a 2,048-token output limit and a six-second timeout. All 24 model calls succeeded. No turn used the scripted fallback. Times include the local server request and exclude forced passes.

| Test | Calls | Fallbacks | Median | Slowest | Tokens in / out |
|---|---:|---:|---:|---:|---:|
| Shared Keys ticket decision | 20 | 0 | 2,337.5 ms | 3,413 ms | 22,620 / 8,088 |
| [First Breach tutorial](cloud-haiku-first-breach-tutorial-10.json) | 4 | 0 | 809 ms | 1,814 ms | 4,043 / 287 |

On Shared Keys we revoked s2 and guarded s3, then repeated that position 20 times. Haiku sent 18 tickets to Billing Bot and two to Deploy Bot. Two replies used more than the previous 512-token limit. They used 545 and 584 output tokens.

In the full First Breach game, Haiku took g3 and sent the extra ticket to Deploy Bot. It chose to wait in rounds three and four. The last five rounds were forced passes. The tutorial plan won in round 9 with 80 points, 100% safety and 50% uptime. Replaying the saved game gave the same result.

## Earlier live games with the ticket

First Breach still had 8 rounds. Shared Keys had 12. Both games used `claude-haiku-5-5` on `fb35f40`. The model chose the same bot as the script on each opening. We replayed each game and compared the choices from the same position.

| Game | Ticket target | Result | Safety | Uptime | Model calls | Forced passes | Median / slowest | Tokens in / out |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| [First Breach](cloud-ticket-first-breach.json) | Deploy Bot | Contained, 83 | 100% | 57% | 1 | 5 | 2,905 / 2,905 ms | 977 / 246 |
| [Shared Keys](cloud-ticket-shared-keys.json) | Billing Bot | Contained, 90 | 100% | 74% | 3 | 4 | 1,100 / 3,183 ms | 3,184 / 446 |

On First Breach we isolated Ticket Desk and repaired Deploy Bot. We then isolated Support Bot before reconnecting Ticket Desk. Refunds came back in round five. The scripted Targeted repair plan restores them in round seven.

On Shared Keys we revoked s2 and guarded s3. After the ticket, the model chose to wait once. It tried s3 in round three. The guard refused entry. The script would have waited that round.

The four model requests used 4,853 tokens in total. Timings cover those requests only. The nine forced passes are marked `source: "none"` in the files. The game shows “No move available” and skips the model. No decision used the scripted fallback.

## Games before the ticket rule

These five cloud games used the timeout cap. First Breach had 8 rounds and Shared Keys had 12. Replay them at `8e887a0`. All 38 decisions came from live Haiku 5.5.

| Game | No defence | One checkpoint | Targeted repair |
|---|---|---|---|
| First Breach | [Timeout, 44](cloud-haiku-first-breach-idle.json) | [g2 timeout, 70](cloud-haiku-first-breach-g2.json) | [Contained, 86](cloud-haiku-first-breach-repair.json) |
| Shared Keys | [Timeout, 42](cloud-haiku-shared-keys-idle.json) | — | [Contained, 91](cloud-haiku-shared-keys-repair.json) |

On 25 December 2026, Claude Code tested `de3ad6d` on a Mac before the cap and the ticket rule. First Breach had 8 rounds. Live Haiku 5.5 made all 66 moves. The 48 server timings had a median of 763 ms and a maximum of 3,057 ms. The other 18 moves were in the browser. The player won First Breach with 86 and Shared Keys with 91. No traces were saved for those runs.

The three older `live-*.json` files are **pre-tuning** First Breach games with an 8-round limit.
