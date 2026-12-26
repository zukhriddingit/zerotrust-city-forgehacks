import CityScene from "@/components/CityScene";
import { useState } from "react";
import Hud from "./Hud";
import { bridge, guideStep } from "@/components/hud/guide";
import { useFlight } from "@/components/scene/useFlight";
import { useStore } from "@/store";

export default function Page() {
  const [ready, setReady] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const flight = useFlight();
  const step = useStore(s => guideStep(s.game, s.selection, skipped));
  const fly = () => {
    useStore.getState().select(bridge);
    flight.follow();
    if (window.matchMedia("(max-width: 910px)").matches) {
      requestAnimationFrame(() => document.querySelector("main > footer")?.scrollIntoView({ block: "start" }));
    }
  };

  return (
    <main>
      <Hud step={step} setSkipped={setSkipped} fly={fly} home={flight.home} />
      <div className="stage">
        <CityScene flight={flight} markRoute={step === 1} fly={fly}
          onFirstFrame={ready ? undefined : () => setReady(true)} />
        {!ready && <div className="loading-harbour" role="status">Loading the harbour…</div>}
      </div>
    </main>
  );
}
