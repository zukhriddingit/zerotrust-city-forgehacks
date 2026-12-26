import type { CityNode } from "@/engine/types";
import { card, copper, dark, gold, lamp, Model, red, stone, teal } from "./model";

function robot(m: Model, job: string) {
  const paint = job.includes("deploy") ? teal : job.includes("billing") ? gold : "#e47638";
  for (const i of [-1, 1]) {
    m.box(dark, i * 0.28, 0.16, 0, 0.38, 0.32, 0.6);
    m.box(card, i * 0.63, 0.68, 0.14, 0.25, 0.55, 0.34, 0, -0.28);
    m.drum(gold, i * 0.63, 0.45, 0.29, 0.15, 0.18);
    m.box(paint, i * 0.69, 1.35, 0, 0.16, 0.43, 0.42);
  }
  m.box(paint, 0, 0.62, 0, 1, 0.76, 0.74);
  m.box(gold, 0, 0.74, 0.38, 0.44, 0.32, 0.07);
  m.box(dark, 0, 0.78, 0.43, 0.28, 0.04, 0.04);
  m.box(card, 0, 1.38, 0, 1.3, 0.84, 0.91);
  m.box(dark, 0, 1.36, 0.464, 1.13, 0.49, 0.09);
  for (const x of [-0.25, 0.25]) m.box(lamp, x, 1.36, 0.52, 0.12, 0.23, 0.05);
  m.box(paint, 0, 1.8, 0, 1.4, 0.14, 1);
  m.drum(dark, 0.35, 2, 0, 0.037, 0.35);
  m.drum(lamp, 0.35, 2.19, 0, 0.11, 0.16, 8);
  if (job.includes("billing")) {
    for (let i = 0; i < 4; i++) m.drum(i % 2 ? gold : lamp, 0.5, 0.2 + i * 0.1, 0.6, 0.26, 0.1);
  } else if (job.includes("deploy")) {
    m.box(teal, 0.55, 0.35, 0.56, 0.65, 0.42, 0.3);
    m.box(gold, 0.55, 0.52, 0.56, 0.74, 0.09, 0.32);
  } else {
    m.box(stone, 0, 0.58, 0.62, 0.91, 0.52, 0.44);
    m.box(card, 0, 0.58, 0.63, 0.13, 0.54, 0.47);
    m.box(copper, 0, 0.6, 0.85, 0.91, 0.06, 0.04);
  }
}

function vault(m: Model, id: string) {
  const h = id.includes("customer") ? 2.13 : 1.84;
  m.box(stone, 0, h / 2, 0, 1.94, h, 1.78);
  for (const x of [-0.86, 0.86]) for (const z of [-0.8, 0.8]) m.box(card, x, h / 2, z, 0.34, h, 0.35);
  for (const y of [0.13, h - 0.22, h]) m.box(y === h - 0.22 ? gold : card, 0, y, 0, 2.2, 0.19, 2.04);
  m.box(teal, 0, h + 0.12, 0, 1.97, 0.16, 1.81);
  m.box(dark, 0, h * 0.46, 0.91, 1.34, 1.45, 0.16);
  m.drum(gold, 0, h * 0.46, 1.03, 0.636, 0.21, 24, 0.636, Math.PI / 2);
  m.drum(teal, 0, h * 0.46, 1.17, 0.515, 0.085, 24, 0.515, Math.PI / 2);
  for (let i = 0; i < 3; i++) m.box(stone, 0, h * 0.46, 1.24, 0.8, 0.076, 0.08, 0, 0, (i * Math.PI) / 3);
  m.drum(lamp, 0, h * 0.46, 1.31, 0.2, 0.12, 8, 0.2, Math.PI / 2);
  for (let i = 0; i < 3; i++) m.box(gold, 0.995, h * 0.48, (i - 1) * 0.44, 0.1, h * 0.7, 0.21);
  m.drum(gold, 0, h + 0.23, 0, 0.62, 0.1, 8);
  m.drum(dark, 0, h + 0.31, 0, 0.46, 0.1, 8);
  m.box(card, 0, h + 0.38, 0, 0.52, 0.08, 0.19);
  m.box(card, 0, h + 0.38, 0, 0.19, 0.08, 0.52);
}

function service(m: Model, id: string) {
  const tower = id.includes("hub") || id.includes("relay");
  const factory = id.includes("build") || id.includes("press");
  const h = tower ? 2.14 : 1.35;
  const width = tower ? 1.38 : 1.83;
  m.box(card, 0, h / 2, 0, width, h, 1.42);
  for (const y of [0.12, h - 0.08]) m.box(stone, 0, y, 0, width + 0.16, 0.18, 1.56);
  for (let floor = 0; floor < (tower ? 3 : 2); floor++) {
    const y = 0.42 + floor * 0.55;
    for (const i of [-1, 0, 1]) {
      const x = i * width * 0.29;
      m.box(dark, x, y, 0.724, width * 0.2, 0.39, 0.04);
      m.box(i === floor - 1 ? lamp : gold, x, y, 0.75, width * 0.14, 0.26, 0.03);
      m.box(teal, width / 2, y, i * 0.4, 0.04, 0.36, 0.25);
      m.box(lamp, width / 2 + 0.02, y, i * 0.4, 0.04, 0.24, 0.147);
    }
  }
  m.box(dark, 0, h + 0.04, 0, width + 0.24, 0.13, 1.64);
  if (tower) {
    m.drum(teal, 0, h + 0.36, 0, 1.11, 0.62, 4, 0.43, 0, Math.PI / 4);
    m.drum(gold, 0, h + 0.72, 0, 0.32, 0.24, 8);
    m.drum(dark, 0, h + 1, 0, 0.037, 0.46);
    m.box(copper, 0.22, h + 1.15, 0, 0.41, 0.28, 0.065);
    m.drum(gold, 0, h - 0.25, 0.796, 0.32, 0.08, 16, 0.32, Math.PI / 2);
    m.drum(card, 0, h - 0.25, 0.86, 0.25, 0.07, 16, 0.25, Math.PI / 2);
    m.box(dark, 0, h - 0.16, 0.916, 0.05, 0.17, 0.04);
    m.box(dark, 0.07, h - 0.25, 0.916, 0.16, 0.05, 0.04);
  } else if (factory) {
    for (const i of [-1, 0, 1]) m.box(teal, i * 0.6, h + 0.24, 0, 0.64, 0.17, 1.55, 0, 0, 0.43);
    for (const x of [-0.56, 0.08]) {
      m.drum(copper, x, h + 0.6, -0.5, 0.23, 1.2, 12, 0.18);
      for (const y of [0.81, 1.12]) m.drum(card, x, h + y, -0.5, 0.21, 0.13, 12);
    }
  } else {
    const roof = id.includes("ticket") ? copper : teal;
    for (const i of [-1, 1]) m.box(roof, 0, h + 0.35, i * 0.41, 2.1, 0.15, 1.08, 0, i * 0.62);
    m.box(gold, 0, h + 0.68, 0, 2.14, 0.1, 0.13);
    for (let i = 0; i < 9; i++)
      m.box(i % 2 ? card : roof, (i - 4) * 0.214, 0.8, 0.91, 0.215, 0.11, 0.51, 0, 0.27);
    m.box(teal, 0, 0.31, 0.79, 0.39, 0.61, 0.16);
  }
}

export function landmark(node: CityNode, decoy: boolean) {
  const m = new Model();
  if (decoy) {
    m.box(card, 0, 1, 0, 2.03, 2, 0.13);
    for (const x of [-0.75, 0, 0.75]) {
      m.box(copper, x, 1.36, 0.085, 0.44, 0.6, 0.06);
      m.box(gold, x, 0.9, -0.47, 0.14, 2, 0.15, 0, 0.45);
    }
    for (const sign of [-1, 1]) m.box(teal, 0, 0.62, 0.1, 1.97, 0.12, 0.1, 0, 0, sign * 0.43);
    m.box(copper, 0, 2, 0, 2.17, 0.17, 0.22);
  } else if (node.kind === "agent") robot(m, node.id);
  else if (node.kind === "vault") vault(m, node.id);
  else service(m, node.id);
  return m.finish();
}

export function island(node: CityNode) {
  const m = new Model();
  const r = node.kind === "vault" ? 1.78 : node.kind === "agent" ? 1.25 : 1.52;
  m.drum(dark, 0, -0.27, 0, r + 0.11, 0.41, 8);
  m.drum(gold, 0, -0.117, 0, r + 0.14, 0.058, 8);
  m.drum(stone, 0, -0.053, 0, r + 0.07, 0.103, 8);
  m.drum(card, 0, 0.012, 0, r, 0.059, 8);
  m.drum(stone, 0, 0.053, 0, r * 0.85, 0.05, 8);
  // Quayside bollards and a little tree on each island.
  for (const x of [-0.35, 0.35]) m.drum(copper, x, 0.13, r * 0.83, 0.06, 0.17, 8);
  const x = -r * 0.78;
  m.drum(copper, x, 0.25, -0.22, 0.06, 0.43, 6);
  m.drum(teal, x, 0.62, -0.22, 0.31, 0.8, 7, 0.03);
  m.drum("#538376", x, 0.84, -0.22, 0.24, 0.66, 7, 0.01);
  return m.finish();
}

export function signal(kind: "checkpoint" | "cut" | "courier") {
  const m = new Model();
  if (kind === "courier") {
    m.box(dark, 0, 0.09, 0, 0.34, 0.17, 0.26);
    m.box(card, 0.072, 0.24, 0, 0.2, 0.21, 0.22);
    m.box(teal, 0.174, 0.27, 0, 0.043, 0.083, 0.2);
    m.box(gold, -0.117, 0.25, 0, 0.19, 0.24, 0.24);
    m.box(card, -0.115, 0.25, 0, 0.05, 0.26, 0.26);
  } else if (kind === "checkpoint") {
    m.box(card, 0, 0.35, -0.38, 0.44, 0.69, 0.43);
    m.box(teal, 0, 0.71, -0.38, 0.56, 0.1, 0.55);
    m.box(dark, 0, 0.48, -0.155, 0.33, 0.25, 0.03);
    m.box(lamp, 0, 0.49, -0.13, 0.2, 0.18, 0.03);
    m.box(gold, 0, 0.36, -0.13, 0.19, 0.19, 0.17);
  } else {
    for (const side of [-1, 1]) m.box(red, 0, 0.3, 0, 0.84, 0.15, 0.16, 0, 0, side * 0.79);
  }
  return m.finish();
}
