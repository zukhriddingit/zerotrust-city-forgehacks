"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { memo, useEffect, useRef, useState } from "react";
import { PCFShadowMap } from "three";
import { applyCommand, whyNot } from "@/engine/game";
import { blastRadius, isConnected, workflowHealth } from "@/engine/graph";
import { useStore } from "@/store";
import { Bridge } from "./scene/Bridge";
import Harbour from "./scene/Harbour";
import { Site } from "./scene/Site";
import { FlightRig } from "./scene/FlightRig";
import type { useFlight } from "./scene/useFlight";
import { bridge, route } from "./hud/guide";
import "./scene/harbour.css";

const Board = memo(function Board({ still }: { still: boolean }) {
  const { game, preview } = useStore();
  const projected =
    preview && !whyNot(game, preview) ? applyCommand(game, { type: "player", action: preview }) : game;
  const reach = blastRadius(projected);
  const { nodes, grants, workflows } = game.scenario;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const traffic = new Map<string, number>();
  for (const workflow of workflows) {
    const speed = workflowHealth(projected, workflow);
    for (const id of workflow.grants) traffic.set(id, Math.max(speed, traffic.get(id) ?? 0));
  }
  const event = game.events.findLast((e) => e.kind !== "workflow_down" && e.kind !== "end");
  return (
    <>
      <color attach="background" args={["#ffdcaa"]} />
      <fog attach="fog" args={["#f9d5a0", 30, 54]} />
      <hemisphereLight args={["#fff5ef", "#cedcff", 1.67]} />
      <directionalLight
        position={[-8, 14, 5]}
        color="#ffdfb9"
        intensity={2.22}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-normalBias={0.022}
        shadow-bias={-0.00025}
      />
      <Harbour />
      {grants.map((g) => (
        <Bridge
          key={g.id}
          game={projected}
          road={g}
          from={byId.get(g.from)!}
          to={byId.get(g.to)!}
          still={still}
          danger={
            reach.nodes.includes(g.from) &&
            reach.nodes.includes(g.to) &&
            !projected.decoys.includes(g.from) &&
            isConnected(projected, g) &&
            projected.grants[g.id] === "open"
          }
          speed={traffic.get(g.id) ?? 0}
          crossing={event?.grantId === g.id && event.kind === "spread"}
        />
      ))}
      {nodes.map((n) => (
        <Site key={n.id} node={n} still={still} falling={event?.nodeId === n.id && (event.kind === "spread" || event.kind === "phish")} />
      ))}
    </>
  );
});

function PoisonedTicket() {
  return (
    <span className="poison-ticket" aria-hidden="true">
      <svg viewBox="0 0 80 58" width="74" height="54" fill="none" strokeLinejoin="round">
        <g stroke="#55251e" strokeWidth="2.5">
          <rect x="6" y="7" width="68" height="45" rx="5" fill="#ffc86e" />
          <path d="M8 50 40 23 72 50" fill="#ffe5a7" />
          <path d="M7 10 40 35 73 10" fill="#fff2d1" />
          <circle cx="40" cy="32" r="17" fill="#ab2030" stroke="#ffb55a" />
        </g>
        <path fill="#fff3d2" d="M34 38a10.5 10.5 0 1 1 12 0v5h-3v-3h-2v3h-2v-3h-2v3h-3z" />
        <g fill="#711425"><circle cx="36" cy="30" r="3"/><circle cx="44" cy="30" r="3"/><path d="m40 33 2 4h-4z"/></g>
      </svg>
      <span>Poisoned ticket</span>
    </span>
  );
}

function Labels({ markRoute }: { markRoute: boolean }) {
  const { game, select, selection } = useStore();
  const event = game.events.findLast((e) => e.kind !== "workflow_down" && e.kind !== "end");
  return game.scenario.nodes.map((node) => {
    const offline = game.isolated.includes(node.id);
    const breached = game.compromised.includes(node.id);
    const flag = [
      offline && "Offline",
      game.decoys.includes(node.id) && "Decoy",
      breached && "Breach",
      !offline && game.stolen.includes(node.id) && "Stolen",
    ].filter(Boolean).join(" · ");
    const chosen = selection?.type === "node" && selection.id === node.id;
    return (
      <button
        type="button"
        key={node.id}
        className="map-tag"
        data-site={node.id}
        data-anchor={node.id}
        data-route={markRoute ? route.indexOf(node.id) + 1 || undefined : undefined}
        data-ticket={event?.kind === "phish" && event.nodeId === node.id || undefined}
        data-status={flag}
        data-active={breached && !offline}
        aria-pressed={chosen}
        onClick={() => select({ type: "node", id: node.id })}
      >
        {event?.kind === "phish" && event.nodeId === node.id && <PoisonedTicket />}
        {flag && <b>{flag}</b>}
        {node.name}
      </button>
    );
  });
}

function FirstFrame({ onReady }: { onReady: () => void }) {
  const pending = useRef<number | null>(null);
  // useFrame runs just before the draw. Wait until that frame has been presented.
  useFrame(() => {
    pending.current ??= requestAnimationFrame(onReady);
  });
  useEffect(() => () => {
    if (pending.current !== null) cancelAnimationFrame(pending.current);
    pending.current = null;
  }, []);
  return null;
}

type SceneProps = {
  flight: ReturnType<typeof useFlight>;
  onFirstFrame?: () => void;
  markRoute: boolean;
  fly: () => void;
};

export default function CityScene({ flight, onFirstFrame, markRoute, fly }: SceneProps) {
  const { game, select } = useStore();
  const { root, view, target, stops, zoom, home, follow } = flight;
  const labels = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return (
    <div className="harbour" ref={root} data-view={view.follow ? "follow" : "overview"} role="region" aria-label="Harbour map">
      <Canvas
        frameloop={still ? "demand" : "always"}
        camera={{ fov: 40, near: 0.1, far: 100 }}
        shadows={{ type: PCFShadowMap }}
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
        onPointerMissed={() => select(null)}
        fallback={<p>Choose a building or bridge from the list to play.</p>}
      >
        <FlightRig {...{ view, stops, target, still, labels, markRoute }} />
        <Board key={game.scenario.id} still={still} />
        {onFirstFrame && <FirstFrame onReady={onFirstFrame} />}
      </Canvas>
      <div ref={labels} className="flight-labels">
        <Labels markRoute={markRoute} />
        {markRoute && (
          <button className="fly-pin" data-anchor={bridge.id} onClick={fly} aria-label="Fly here, Ticket Desk to Identity Hub">
            Fly here
          </button>
        )}
        <span className="pilot-tag" aria-hidden="true">You</span>
      </div>
      <div className="flight-controls" role="group" aria-label="Drone camera">
        <button onClick={home} title="Reset camera (Home)" aria-pressed={!view.follow}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m2 6 8-4 8 4-8 4zM2 10l8 4 8-4M2 14l8 4 8-4" /></svg>
          Overview
        </button>
        <button onClick={follow} title="Follow the repair drone (F)" aria-pressed={view.follow}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14v12H3zM10 1v6m0 6v6M1 10h5m8 0h5" /></svg>
          Follow drone
        </button>
        <button aria-label="Zoom out" onClick={() => zoom(-0.19)}>−</button>
        <button aria-label="Zoom in" onClick={() => zoom(0.19)}>+</button>
      </div>
      <div className="flight-keys">WASD to fly · Drag to orbit · Scroll to zoom</div>
    </div>
  );
}
