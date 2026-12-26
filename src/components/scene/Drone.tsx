import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { card, dark, gold, Model, teal } from "./model";

function airframe() {
  const m = new Model();
  const orange = "#eb671c", mint = "#79ffed";
  m.drum(dark, 0, -0.09, 0, 0.35, 0.23, 8, 0.43);
  m.drum(card, 0, 0.04, 0, 0.46, 0.18, 8, 0.37);
  m.drum(orange, 0, 0.155, 0, 0.34, 0.12, 8, 0.25);
  m.box(card, 0, 0.22, 0, 0.35, 0.025, 0.1);
  m.box(card, 0, 0.22, 0, 0.1, 0.026, 0.35);
  m.box(dark, 0, -0.018, 0.365, 0.57, 0.23, 0.15);
  m.drum(mint, 0, -0.23, 0, 0.15, 0.12);
  for (const side of [-1, 1]) {
    m.box(mint, side * 0.135, 0, 0.45, 0.083, 0.105, 0.034);
    m.box(teal, side * 0.31, -0.24, 0, 0.059, 0.27, 0.065);
    m.box(gold, side * 0.31, -0.355, 0, 0.084, 0.06, 0.49);
    for (const dir of [-1, 1]) {
      const x = side * 0.54, z = dir * 0.405;
      m.box(dark, x * 0.72, 0, z * 0.72, 0.6, 0.1, 0.1, -side * dir * 0.64);
      m.drum(orange, x, 0.036, z, 0.253, 0.13, 14, 0.3);
      m.drum(dark, x, 0.11, z, 0.263, 0.044);
      m.drum(mint, x, 0.137, z, 0.22, 0.025);
      m.drum(teal, x, 0.15, z, 0.174, 0.025);
    }
  }
  return m.finish();
}

export function Drone({ still }: { still: boolean }) {
  const frame = useMemo(airframe, []);
  const body = useRef<Group>(null);
  const props = useRef<Group>(null);
  useFrame(({ clock }, delta) => {
    body.current!.position.y = still ? 0 : 0.078 * Math.sin(clock.elapsedTime * 3);
    if (!still) props.current!.children.forEach((blade, i) => {
      blade.rotation.y += delta * (i % 2 ? 17 : -17);
    });
  });
  return (
    <group ref={body}>
      <mesh geometry={frame} castShadow><meshStandardMaterial vertexColors /></mesh>
      <group ref={props}>
        {[-1, 1].flatMap(x => [-1, 1].map(z => (
          <mesh key={x + ":" + z} position={[x * 0.54, 0.18, z * 0.405]} rotation={[0, x * z * 0.5, 0]}>
            <boxGeometry args={[0.42, 0.028, 0.052]} />
            <meshBasicMaterial color="#fdf6d6" />
          </mesh>
        )))}
      </group>
      <mesh position={[0, -0.67, 0]}>
        <cylinderGeometry args={[0.09, 0.39, 0.86, 20, 1, true]} />
        <meshBasicMaterial color="#91fff0" transparent opacity={0.24} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.1, 0]}>
        <ringGeometry args={[0.34, 0.4, 24]} />
        <meshBasicMaterial color="#a8fff2" />
      </mesh>
    </group>
  );
}
