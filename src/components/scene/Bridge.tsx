import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { MathUtils, type Group, type Mesh } from "three";
import type { CityNode, GameState, Grant } from "@/engine/types";
import { useStore } from "@/store";
import { signal } from "./landmarks";

type Props = {
  game: GameState;
  road: Grant;
  from: CityNode;
  to: CityNode;
  danger: boolean;
  speed: number;
  crossing: boolean;
  still: boolean;
};

function Barrier({ still, preview }: { still: boolean; preview: boolean }) {
  const arm = useRef<Group>(null);
  useFrame((_, dt) => {
    const gate = arm.current!;
    gate.rotation.x = still || preview ? 0 : MathUtils.damp(gate.rotation.x, 0, 6, dt);
  });
  return (
    <group ref={arm} position={[0, 0.46, -0.17]} rotation={[still || preview ? 0 : -1.5, 0, 0]}>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[0, 0, 0.063 + 0.126*i]}>
          <boxGeometry args={[0.15, 0.19, 0.126]} />
          <meshStandardMaterial color={i % 2 ? "#fff6d9" : "#d72031"} transparent={preview} opacity={preview ? 0.5 : 1} />
        </mesh>
      ))}
    </group>
  );
}

export function Bridge({ game, road, from, to, danger, speed, crossing, still }: Props) {
  const actual = useStore(s => s.game.grants[road.id]);
  const selection = useStore((state) => state.selection);
  const select = useStore((state) => state.select);
  const [over, hover] = useState(false);
  const [x, z] = from.position;
  const dx = to.position[0] - x,
    dz = to.position[1] - z;
  const length = Math.hypot(dx, dz);
  const status = game.grants[road.id];
  const lifted = game.isolated.includes(from.id) || game.isolated.includes(to.id);
  const gap = status === "revoked";
  const selected = selection?.type === "grant" && selection.id === road.id;
  const sealed = gap || lifted;
  const mark = useMemo(() => signal(sealed ? "cut" : "checkpoint"), [sealed]);
  const parcel = useMemo(() => signal("courier"), []);
  const courier = useRef<Mesh>(null),
    ink = useRef<Mesh>(null),
    pulse = useRef<Group>(null);
  const arrows = Math.max(1, Math.floor((length - 1.8) / 1.4));
  const elapsed = useRef(0);
  const distance = useRef(length * 0.5);
  const flow = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    elapsed.current = crossing ? elapsed.current + dt : 0;
    if (courier.current && !still) {
      distance.current += dt * speed * 0.96;
      courier.current.position.x = distance.current % (length - 1.96) + 0.98;
    }
    if (flow.current && !still) flow.current.position.x = (clock.elapsedTime * 0.91 % 1) * (length - 2.4) + 1.2;
    const span = danger ? length - 1 : 0;
    if (ink.current) {
      const width = still ? span : MathUtils.damp(ink.current.scale.x, span, 4, dt);
      ink.current.scale.x = width;
      ink.current.position.x = width / 2 + 0.42;
    }
    if (pulse.current) {
      const progress = elapsed.current / 1.36;
      pulse.current.visible = !still && crossing && progress < 1;
      pulse.current.position.x = progress * length;
    }
  });
  return (
    <group
      position={[x, 0, z]}
      rotation={[0, -Math.atan2(dz, dx), 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        hover(true);
      }}
      onPointerOut={() => hover(false)}
      onClick={(e) => {
        if (e.delta >= 6) return;
        e.stopPropagation();
        select({ type: "grant", id: road.id });
      }}
    >
      <mesh position={[length / 2, -0.005, 0]} visible={false}>
        <boxGeometry args={[length - 1.46, 0.38, 1.06]} />
      </mesh>
      {[-1, 1].map((side) => {
        const size = (length - (sealed ? 1.15 : 0)) / 2;
        return (
          <group
            key={side}
            position={[side === 1 ? 0 : length, 0, 0]}
            rotation={[0, 0, lifted ? 0.34 * side : 0]}
          >
            <mesh position={[(side * size) / 2, -0.071, 0]} castShadow>
              <boxGeometry args={[size, 0.22, over || selected ? 0.79 : 0.55]} />
              <meshStandardMaterial color={over || selected ? "#ffe28a" : "#ba813b"} />
            </mesh>
            <mesh position={[(side * size) / 2, 0.044, 0]}>
              <boxGeometry args={[size, 0.04, 0.39]} />
              <meshStandardMaterial color={over || selected ? "#fff4da" : "#ffe5a3"} />
            </mesh>
          </group>
        );
      })}
      {!sealed && (
        <mesh ref={ink} position={[0.5, 0.08, 0]} scale={[0, 1, 1]}>
          <boxGeometry args={[1, 0.042, 0.285]} />
          <meshBasicMaterial color="#a70e28" />
        </mesh>
      )}
      {!sealed &&
        status === "open" &&
        Array.from({ length: arrows }, (_, i) => (
          <group
            key={i}
            position={[length / 2 + (i - (arrows - 1) / 2) * 1.22, 0.118, 0]}
            rotation={[0, Math.PI / 2, 0]}
          >
            {(danger ? [-0.18, 0.18] : [0]).map((offset) => (
              <mesh key={offset} position={[0, 0, offset]}>
                <cylinderGeometry args={[0.172, 0.172, 0.043, 3]} />
                <meshBasicMaterial color={danger ? "#ffce9f" : "#805221"} />
              </mesh>
            ))}
          </group>
        ))}
      {danger && !still && (
        <group ref={flow} position={[1.2, 0.185, 0]}>
          {[0, 1, 2].map(i => (
            <mesh key={i} position={[-0.18*i, 0, 0]}>
              <sphereGeometry args={[0.145 - 0.037*i, 8, 6]} />
              <meshBasicMaterial color={i ? "#ff503a" : "#ffb659"} />
            </mesh>
          ))}
        </group>
      )}
      {!sealed && status === "approval" && (
        <group position={[length / 2, 0.1, 0]}>
          <Barrier key={actual} still={still} preview={actual !== "approval"} />
        </group>
      )}
      {(sealed || status === "approval") && (
        <mesh geometry={mark} position={[length / 2, 0.1, 0]} castShadow>
          <meshStandardMaterial vertexColors />
        </mesh>
      )}
      {speed > 0 && (
        <mesh ref={courier} geometry={parcel} position={[length * 0.65, 0.13, -0.084]} castShadow>
          <meshStandardMaterial vertexColors />
        </mesh>
      )}
      <group ref={pulse} visible={false} position={[0, 0.32, 0]}>
        <mesh>
          <sphereGeometry args={[0.26, 12, 8]} />
          <meshStandardMaterial color="#a00023" />
        </mesh>
        <mesh position={[-0.46, -0.08, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.16, 0.83, 8]} />
          <meshBasicMaterial color="#e22031" />
        </mesh>
      </group>
    </group>
  );
}
