import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "@/store";
import { clamp, flightStops, nextStop, overview } from "./flight";

const directions: Record<string, [number, number]> = {
  w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0],
  arrowup: [0, -1], arrowleft: [-1, 0], arrowdown: [0, 1], arrowright: [1, 0],
};

export function useFlight() {
  const [element, root] = useState<HTMLDivElement | null>(null);
  const [view, setView] = useState(overview);
  const scenario = useStore(s => s.game.scenario);
  const selection = useStore(s => s.selection);
  const stops = useMemo(() => flightStops(scenario), [scenario]);
  const target = stops.find(s => s.id === selection?.id) ?? stops[0]!;
  const home = useCallback(() => setView(overview), []);
  const follow = () => setView({ ...overview, pitch: 0.31, yaw: -0.42, follow: true });
  const zoom = (step: number) => setView(v => ({
    ...v, zoom: clamp(v.zoom * Math.exp(step), v.follow ? 0.55 : 0.78, v.follow ? 1.34 : 2.45),
  }));

  useEffect(() => useStore.subscribe((s, prev) => {
    if (s.commands !== prev.commands && !s.commands.length) home();
  }), [home]);

  useEffect(() => {
    function keyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
          (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable],article,dialog"))) return;
      const key = e.key.toLowerCase();
      const direction = directions[key];
      if (direction) {
        const stop = nextStop(stops, target, view.yaw, ...direction);
        if (stop) useStore.getState().select({ type: stop.type, id: stop.id });
      } else if (key === "f") view.follow ? home() : follow();
      else if (key === "escape" || key === "home") home();
      else if (key === "+" || key === "=" || key === "-") zoom(key === "-" ? -0.16 : 0.16);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [stops, target, view.follow, view.yaw, home]);

  useEffect(() => {
    if (!element) return;
    const el = element;
    let drag: { id: number; x: number; y: number } | null = null;
    let moved = false;
    function down(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      moved = false;
      if ((e.target as Element).closest("button")) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (!moved) {
        moved = true;
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = "true";
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      setView(v => ({
        ...v, yaw: clamp(v.yaw - dx * 0.006, -Math.PI, Math.PI),
        pitch: clamp(v.pitch + dy * 0.005, v.follow ? 0.19 : 0.36, 1.32),
      }));
    }
    function up(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      drag = null;
      delete el.dataset.dragging;
    }
    function click(e: MouseEvent) {
      if (moved && e.detail) e.stopPropagation();
      moved = false;
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      zoom(clamp(-e.deltaY * (e.deltaMode === 1 ? 0.045 : 0.0018), -0.24, 0.24));
    }
    el.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
    };
  }, [element]);
  return { root, view, target, stops, home, follow, zoom };
}
