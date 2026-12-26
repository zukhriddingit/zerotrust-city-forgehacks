"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import Hud from "@/components/Hud";
import { bridge, guideStep } from "@/components/hud/guide";
import { useFlight } from "@/components/scene/useFlight";
import { useStore } from "@/store";

const CityScene = dynamic(() => import("@/components/CityScene"), { ssr: false });

export default function Page() {
  const [ready, setReady] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const flight = useFlight();
  const step = useStore(s => guideStep(s.game, s.selection, skipped));
  const fly = () => {
    useStore.getState().select(bridge);
    flight.follow();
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
