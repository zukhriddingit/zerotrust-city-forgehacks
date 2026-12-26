import { useMemo } from "react";
import { card, copper, dark, gold, lamp, Model, red, stone, teal } from "./model";

function port() {
  const m = new Model();
  // The same little harbour surrounds both puzzles.
  let seed = 2026;
  const pick = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pier = (x: number, z: number, length: number) => {
    for (let i = 0; i < length; i++) {
      m.box(i % 3 ? "#ac734c" : "#c98a56", x, -0.18, z + i * 0.21, 1, 0.22, 0.2);
      if (i % 4 === 0)
        for (const side of [-1, 1]) {
          m.drum(dark, x + 0.47 * side, -0.15, z + i * 0.21, 0.084, 0.47, 8);
          m.drum(stone, x + 0.47 * side, 0.1, z + i * 0.21, 0.084, 0.05, 8);
        }
    }
  };
  function quay(x: number, z: number, w: number, depth: number) {
    m.box("#65412f", x, -0.23, z, w, 0.48, depth);
    m.box(stone, x, 0.009, z, w, 0.13, depth);
    for (let i = 0; i < w - 0.6; i += 0.7) {
      const a = x + i - w / 2 + 0.3;
      m.box(card, a, 0.12, z + depth / 2, 0.65, 0.14, 0.24);
      m.box(card, a, 0.12, z - depth / 2, 0.65, 0.14, 0.24);
    }
  }
  // Terraced houses, lamp posts and firs along the edge of the model.
  for (const [x, z, w, d] of [
    [-10, -9, 10, 6],
    [8, -11.8, 19, 6],
    [-11, 10.3, 11, 6],
    [12, 11.8, 12, 6],
  ] as const) {
    quay(x, z, w, d);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < w - 1; i += 1.04) {
        const a = x - w / 2 + 0.73 + i,
          b = z + Math.sign(z) * (j * 1.42 - 1.7);
        if (pick() < 0.26) {
          for (let k = 0; k < 2; k++) {
            m.drum(copper, a + 0.4 * k, 0.38, b - 0.3 * k, 0.045, 0.62, 6);
            m.drum(k ? teal : "#4d7860", a + 0.4 * k, 0.79, b - 0.3 * k, 0.31, 0.99, 7, 0);
          }
          continue;
        }
        const h = 0.48 + pick() * 0.86;
        m.box(pick() < 0.5 ? stone : card, a, h / 2 + 0.08, b, 0.93, h, 1.07);
        const roof = pick() < 0.36 ? copper : teal;
        for (const side of [-1, 1]) {
          m.box(roof, a + side * 0.25, h + 0.25, b, 0.69, 0.11, 1.18, 0, 0, -side * 0.62);
          m.box(dark, a + side * 0.22, h * 0.62, b + 0.548, 0.2, 0.3, 0.04);
          m.box(lamp, a + side * 0.22, h * 0.62, b + 0.577, 0.14, 0.22, 0.025);
        }
        m.box(copper, a + 0.21, h + 0.45, b - 0.29, 0.14, 0.39, 0.2);
      }
  }
  pier(-7.2, -6.1, 14);
  pier(4.7, -9, 12);
  pier(9.7, 6, 15);
  pier(-8, 4.6, 15);
  // Lantern tower on a detached breakwater.
  const x = -8.9,
    z = -4.95;
  m.drum(stone, x, -0.13, z, 1.18, 0.62, 9);
  m.drum(card, x, 1.23, z, 0.61, 2.16, 14, 0.38);
  m.drum(red, x, 1.29, z, 0.54, 0.48, 14, 0.476);
  m.drum(dark, x, 2.32, z, 0.6, 0.17);
  m.drum(lamp, x, 2.67, z, 0.36, 0.6, 12);
  for (let i = 0; i < 6; i++)
    m.drum(
      dark,
      x + 0.37 * Math.cos((i * Math.PI) / 3),
      2.67,
      z + 0.37 * Math.sin((i * Math.PI) / 3),
      0.032,
      0.68,
      6,
    );
  m.drum(copper, x, 3.11, z, 0.56, 0.4, 12, 0.09);
  m.drum(gold, x, 3.37, z, 0.07, 0.23);
  function tug(x: number, z: number, yaw: number) {
    m.box(dark, x, -0.23, z, 1.16, 0.24, 0.48, yaw);
    m.box(copper, x, -0.096, z, 1.2, 0.1, 0.52, yaw);
    m.box(card, x, 0.087, z, 0.49, 0.36, 0.41, yaw);
    m.box(teal, x, 0.16, z, 0.52, 0.12, 0.43, yaw);
    m.box(stone, x, 0.28, z, 0.56, 0.08, 0.47, yaw);
    m.drum(copper, x - 0.13, 0.41, z, 0.09, 0.28, 8);
    m.drum(dark, x - 0.13, 0.57, z, 0.095, 0.07, 8);
  }
  tug(-6.15, -3.7, 0.2);
  tug(8.1, 6.96, -0.24);
  tug(-8.94, 4.9, 0.94);
  tug(1.24, -8.51, -0.41);
  for (let i = 0; i < 800; i++) {
    const a = pick() * 34 - 17,
      b = pick() * 28 - 14;
    m.box(
      pick() < 0.22 ? "#548581" : "#32686c",
      a,
      -0.347,
      b,
      0.053 + pick() * 0.47,
      0.008,
      0.015 + pick() * 0.021,
      0.17,
    );
  }
  for (const [a, b] of [
    [-8.85, -4.1],
    [6.5, -8.8],
    [-6.85, 4.5],
    [9.7, 5.6],
  ] as const) {
    for (let i = 0; i < 28; i++)
      m.box(
        i % 3 ? "#af9157" : "#f5bc60",
        a + pick() * 0.74 - 0.37,
        -0.332,
        b + pick() * 2.6,
        0.072 + pick() * 0.25,
        0.016,
        0.037,
        0.17,
      );
  }
  return m.finish();
}

export default function Harbour() {
  const geometry = useMemo(port, []);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]} receiveShadow>
        <planeGeometry args={[120, 100]} />
        <meshStandardMaterial
          color="#1e5063"
          roughness={0.81}
          onBeforeCompile={(shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <color_fragment>",
              `
          #include <color_fragment>
          vec2 p = gl_FragCoord.xy;
          float grain = fract(sin(dot(floor(p*vec2(.14,.62)),vec2(39.17,58.13))) * 4391.3);
          float swell = sin(p.y*.12+sin(p.x*.016)+sin(p.y*.027));
          diffuseColor.rgb *= .9 + grain*.18 + swell*.035;
          diffuseColor.rgb += vec3(.054,.035,.015) * smoothstep(.68,1.,grain) * smoothstep(.1,1.,swell);
        `,
            );
          }}
        />
      </mesh>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors />
      </mesh>
    </>
  );
}
