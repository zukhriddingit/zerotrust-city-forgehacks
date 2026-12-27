import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { MathUtils, PerspectiveCamera, Vector3, type Group } from "three";
import { Drone } from "./Drone";
import { clamp, type Stop, type View } from "./flight";

type RigProps = {
  view: View;
  stops: Stop[];
  target: Stop;
  still: boolean;
  markRoute: boolean;
  labels: RefObject<HTMLDivElement | null>;
};

// Project against the same camera that Three uses for picking. Keep the selected
// target and the newest breach readable when orbiting stacks sites on screen.
function placeLabels(layer: HTMLDivElement, camera: PerspectiveCamera, stops: Stop[], drone: Vector3, width: number, height: number, radius: number) {
  const projected = new Vector3();
  const tags = Array.from(layer.children) as HTMLElement[];
  const points = tags.map(tag => {
    const stop = stops.find(s => s.id === tag.dataset.anchor);
    const isSite = stop?.type === "node";
    if (stop) projected.set(stop.x, 0.1, stop.z);
    else projected.copy(drone);
    const distance = projected.distanceTo(camera.position);
    projected.project(camera);
    const px = height / (2 * distance * Math.tan(camera.fov * Math.PI / 360));
    const x = Math.round((1 + projected.x) * width / 2);
    const y = Math.round((1 - projected.y) * height / 2 +
      (isSite ? Math.min(74, px * 1.02) : !stop ? -px * 0.74 : 0));
    const priority = !stop ? 0 : tag.dataset.ticket ? 6 : !isSite ? 5 : tag.dataset.route ? 4 :
      tag.ariaPressed === "true" ? 3 : tag.dataset.active === "true" ? 2 : 1;
    const distant = isSite && radius < 13 && distance > radius + 2.7;
    // Match the label transforms in harbour.css. The flight pin sits above
    // the bridge, leaving the space below it free for the Ticket Desk tag.
    const h = tag.offsetHeight;
    const top = y - (isSite ? h * 0.1 : stop ? h + 21 : h);
    return { tag, x, y, top, w: tag.offsetWidth, h, priority, depth: distant ? 2 : projected.z };
  });
  const placed: typeof points = [];
  for (const point of points.sort((a, b) => b.priority - a.priority || a.depth - b.depth)) {
    const { tag, y, top, w, h, depth } = point;
    // A nearby drone can share the skyline with a building. Slide its
    // badge to one side so the player can still click the building. On a
    // narrow map, nudge site tags sideways before giving up on them.
    const offsets = point.priority === 0 ? [0, -48, 48] :
      width < 620 && point.priority < 5 ? [0, -10, 10, -20, 20, -30, 30] : [0];
    const offset = offsets.find(dx => {
      const x = point.x + dx;
      return x >= w/2 && x <= width-w/2 && !placed.some(p =>
        Math.abs(x-p.x) < (w+p.w)/2+4 && top < p.top+p.h+4 && top+h+4 > p.top);
    });
    const visible = depth > -1 && depth < 1 && offset !== undefined && top >= 4 && top <= height-h-4;
    const visibility = visible ? "visible" : "hidden";
    if (tag.style.visibility !== visibility) tag.style.visibility = visibility;
    if (visible) {
      point.x += offset;
      const translate = `${point.x}px ${y}px`;
      if (tag.style.translate !== translate) tag.style.translate = translate;
      placed.push(point);
    }
  }
}

export function FlightRig({ view, stops, target, still, labels, markRoute }: RigProps) {
  const drone = useRef<Group>(null);
  const invalidate = useThree(s => s.invalidate);
  // A camera-only change doesn't otherwise schedule a frame in reduced motion.
  useLayoutEffect(() => invalidate(), [view, target, still, markRoute, invalidate]);
  const motion = useMemo(() => ({
    focus: new Vector3(), destination: new Vector3(), start: new Vector3(), position: new Vector3(),
    target, progress: 1, radius: 0, pitch: view.pitch, yaw: view.yaw, center: new Vector3(),
  }), [stops]);
  useFrame(({ camera, size }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const m = motion;
    const instant = still || m.radius === 0;
    const dt = Math.min(delta, 0.24);
    const lerp = (a: number, b: number) => instant ? b : MathUtils.damp(a, b, 10, dt);
    if (m.target !== target) {
      m.start.copy(m.position);
      m.target = target;
      m.progress = 0;
    }
    m.yaw = lerp(m.yaw, view.yaw);
    m.pitch = lerp(m.pitch, view.pitch);
    const sin = Math.sin(m.yaw), cos = Math.cos(m.yaw);
    const bridge = target.type === "grant";
    const side = bridge ? 0 : target.x < -6 ? 1.56 : -1.54;
    const forward = bridge || target.x < -6 ? -1.12 : 0.95;
    m.destination.set(target.x + cos*side + sin*forward, 1.25, target.z - sin*side + cos*forward);
    m.progress = instant ? 1 : Math.min(1, m.progress + dt / 0.85);
    const t = MathUtils.smootherstep(m.progress, 0, 1);
    m.position.lerpVectors(m.start, m.destination, t);
    const lift = Math.sin(t * Math.PI);
    drone.current!.position.copy(m.position);
    drone.current!.position.y += lift * 2.8;
    drone.current!.rotation.set(0, m.yaw + 0.15, -lift * 0.18);

    const span = Math.max(15.9, 23.9 * size.height / size.width);
    const overviewRadius = span / (2 * Math.tan(camera.fov * Math.PI / 360));
    const radius = (view.follow ? 7.4 : overviewRadius) / view.zoom;
    const weight = view.follow ? 1 : clamp((view.zoom - 1) / 1.15, 0, 1);
    m.radius = lerp(m.radius, radius);
    m.focus.set(target.x * weight, 0.14 + 0.75 * weight, 0.35 + (target.z - 0.35) * weight);
    m.center.lerp(m.focus, instant ? 1 : 1 - Math.exp(-7 * dt));
    const planar = Math.cos(m.pitch) * m.radius;
    camera.position.set(planar * sin, m.radius * Math.sin(m.pitch), planar * cos).add(m.center);
    camera.lookAt(m.center);
    camera.updateMatrixWorld();
    if (labels.current) placeLabels(labels.current, camera, stops, drone.current!.position, size.width, size.height, m.radius);
  }, -1);
  return <group ref={drone}><Drone still={still} /></group>;
}
