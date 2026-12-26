import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { MathUtils, type MeshStandardMaterial } from "three";
import type { CityNode } from "@/engine/types";
import { useStore } from "@/store";
import { island, landmark } from "./landmarks";

export function Site({ node, falling, still }: { node: CityNode; falling: boolean; still: boolean }) {
  const { game, select, selection } = useStore();
  const [over, hover] = useState(false);
  const [x, z] = node.position;
  const isolated = game.isolated.includes(node.id);
  const compromised = game.compromised.includes(node.id);
  const trap = game.decoys.includes(node.id);
  const selected = selection?.type === "node" && selection.id === node.id;
  const base = useMemo(() => island(node), [node]);
  const building = useMemo(() => landmark(node, trap), [node, trap]);

  const level = useMemo(() => ({ value: -1 }), []);
  const elapsed = useRef(0);
  const finish = useRef<MeshStandardMaterial>(null);
  const previous = useRef({ compromised, isolated });
  const relight = useRef(0);
  useFrame((_, dt) => {
    const cleaned = previous.current.compromised && !compromised;
    const restored = previous.current.isolated && !isolated && !compromised;
    if ((cleaned || restored) && game.events.length) relight.current = 1;
    previous.current.compromised = compromised;
    previous.current.isolated = isolated;
    relight.current = still || !game.events.length ? 0 : Math.max(0, relight.current - dt);
    finish.current!.emissiveIntensity = relight.current * 0.86;
    if (!falling) elapsed.current = 0;
    else elapsed.current += dt;
    const infected = compromised && !isolated;
    const target = infected ? 4 : -0.5;
    if (!still && falling && infected) level.value = Math.min(4, (elapsed.current - 1) * 6.6);
    else level.value = still ? target : MathUtils.damp(level.value, target, 6, dt);
  });
  const radius = node.kind === "vault" ? 1.88 : node.kind === "agent" ? 1.36 : 1.64;
  return (
    <group
      position={[x, 0, z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        hover(true);
      }}
      onPointerOut={() => hover(false)}
      onClick={(e) => {
        if (e.delta >= 6) return;
        e.stopPropagation();
        select({ type: "node", id: node.id });
      }}
    >
      <mesh geometry={base} castShadow receiveShadow>
        <meshStandardMaterial vertexColors />
      </mesh>
      <mesh position={[0, 0.09, 0]} geometry={building} castShadow receiveShadow>
        <meshStandardMaterial
          ref={finish}
          emissive="#ffc86b"
          emissiveIntensity={0}
          vertexColors
          color={isolated ? compromised ? "#73838a" : "#c1daca" : "white"}
          onBeforeCompile={(shader) => {
            shader.uniforms.ink = level;
            shader.vertexShader =
              "uniform float ink;\n" +
              shader.vertexShader.replace(
                "#include <color_vertex>",
                `
            #include <color_vertex>
            float edge = position.y + .16*sin(8.*position.x+position.z) + .08*sin(13.*position.z);
            float wet = 1.-smoothstep(ink-.16, ink+.13, edge);
            vec3 dye = mix(vec3(.105,.002,.011), vec3(.61,.009,.026), vColor.r);
            vColor.rgb = mix(vColor.rgb, dye, wet*.95);
          `,
              );
          }}
        />
      </mesh>
      {(selected || over || compromised || isolated) && (
        <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius - 0.14, radius + 0.025, 8]} />
          <meshBasicMaterial color={over || selected ? "#ffdb70" : isolated ? "#7c979f" : "#b91930"} />
        </mesh>
      )}
      {isolated &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[0, 1.15, 0.98]} rotation={[0, 0, side * 0.76]}>
            <boxGeometry args={[2, 0.14, 0.12]} />
            <meshStandardMaterial color="#ffc959" />
          </mesh>
        ))}
    </group>
  );
}
