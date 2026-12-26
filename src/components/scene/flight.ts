import type { Scenario } from "@/engine/types";
import type { Selection } from "@/store";

export type Stop = NonNullable<Selection> & { x: number; z: number };
export const overview = { yaw: 0.14, pitch: 0.82, zoom: 1, follow: false };
export type View = typeof overview;
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

export function flightStops(scenario: Scenario): Stop[] {
  const sites = scenario.nodes.map(({ id, position: [x, z] }) => ({ type: "node" as const, id, x, z }));
  const byId = new Map(sites.map((s) => [s.id, s]));
  const bridges = scenario.grants.map(({ id, from, to }) => {
    const a = byId.get(from)!, b = byId.get(to)!;
    return { type: "grant" as const, id, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  });
  return [...sites, ...bridges];
}

// Short, camera-relative hops. Prefer stops near the requested heading.
export function nextStop(stops: Stop[], from: Stop, yaw: number, right: number, down: number) {
  const x = right * Math.cos(yaw) + down * Math.sin(yaw);
  const z = down * Math.cos(yaw) - right * Math.sin(yaw);
  let best = Infinity;
  let next: Stop | undefined;
  for (const stop of stops) {
    const dx = stop.x - from.x, dz = stop.z - from.z;
    const forward = dx * x + dz * z;
    const lateral = Math.abs(dx * z - dz * x);
    if (forward <= 0 || lateral > forward * 1.5) continue;
    const cost = forward + lateral * 2.2;
    if (cost < best) {
      best = cost;
      next = stop;
    }
  }
  return next;
}
