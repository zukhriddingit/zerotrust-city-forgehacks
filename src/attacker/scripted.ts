import { isConnected } from "@/engine/graph";
import type { AttackerMove, GameState } from "@/engine/types";

/** Compare immediate loot with visible routes up to two steps ahead.
 * Never use blastRadius, workflow health or hidden decoys here. */
export function scriptedMove(state: GameState, moves: AttackerMove[]): AttackerMove {
  const worth = (id: string) => state.scenario.nodes.find((n) => n.id === id)?.value ?? 0;
  function opportunity(id: string, depth: number): number {
    if (!depth) return worth(id);
    const onward = state.scenario.grants.filter(
      (g) =>
        g.from === id &&
        isConnected(state, g) &&
        state.grants[g.id] === "open" &&
        !state.compromised.includes(g.to),
    );
    return worth(id) + Math.max(0, ...onward.map((g) => opportunity(g.to, depth - 1) * 0.5));
  }
  const rank = (m: AttackerMove) => {
    if (m.kind === "steal") return 5 + worth(m.from!);
    if (m.kind === "wait") return -1;
    if (m.kind === "spread" && state.grants[m.grantId!] === "approval") return -2;
    // Rank ticket targets by the same visible roads as a normal entry.
    return opportunity(m.to!, Math.min(2, state.scenario.rounds - state.round));
  };
  return [...moves].sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))[0]!;
}
