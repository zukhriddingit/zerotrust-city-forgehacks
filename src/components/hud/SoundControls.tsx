import { useEffect, useRef, useState } from "react";
import { startAudio, type Layer, type Mix } from "./sound";

export function SoundControls() {
  const session = useRef<ReturnType<typeof startAudio> | null>(null);
  const controls = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [mix, setMix] = useState<Mix>({ watch: true, harbour: true });

  useEffect(() => () => {
    session.current?.mute();
    session.current = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!controls.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function mute() {
    session.current?.mute();
    session.current = null;
    setOpen(false);
    setOn(false);
  }

  function enable() {
    if (session.current) return;
    // Browsers require both creation and resume inside the button gesture.
    try {
      session.current = startAudio(new AudioContext(), mix, mute);
      setOn(true);
    } catch {
      mute();
    }
  }

  function change(layer: Layer, checked: boolean) {
    session.current?.setLayer(layer, checked);
    setMix(current => ({ ...current, [layer]: checked }));
  }

  return (
    <div ref={controls} className="sound-controls" role="group" aria-label="Sound"
      onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={e => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button className="sound-toggle" onClick={on ? mute : enable}>{on ? "Mute" : "Enable sound"}</button>
      {on && <button ref={trigger} aria-expanded={open} aria-controls="sound-mix"
        title="Music and harbour sounds" onClick={() => setOpen(!open)}>
        Mix <span aria-hidden="true">▾</span>
      </button>}
      <div id="sound-mix" hidden={!open}>
        <label><input type="checkbox" checked={mix.watch} onChange={e => change("watch", e.target.checked)} />Music</label>
        <label><input type="checkbox" checked={mix.harbour} onChange={e => change("harbour", e.target.checked)} />Harbour</label>
      </div>
    </div>
  );
}
