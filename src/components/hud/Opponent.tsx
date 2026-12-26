import { useEffect, useState } from "react";
import { haikuOnly, useStore } from "@/store";
import { opponentLabel } from "./opponentLabel";

export function Opponent() {
  const { lastAttack, attacks } = useStore();
  const [strict, setStrict] = useState(false);
  const [scriptedOnly, setScriptedOnly] = useState<boolean | null>(null);
  useEffect(() => {
    setStrict(haikuOnly());
    const controller = new AbortController();
    fetch("/api/attacker", { signal: controller.signal, cache: "no-store" })
      .then(async r => {
        if (!r.ok) return;
        const status = await r.json();
        if (typeof status?.scriptedOnly === "boolean") setScriptedOnly(status.scriptedOnly);
      })
      .catch(() => { /* Until a move arrives its source is unknown. */ });
    return () => controller.abort();
  }, []);
  const { name, detail } = opponentLabel(lastAttack, scriptedOnly, strict);
  const title = strict ? "Haiku 5.5 only" : lastAttack ? "Last move" : "Opponent";
  return (
    <div className="opponent" role="status" aria-live="polite" data-source={lastAttack?.source}>
      <span className="stamp">{title}{lastAttack && ` · R${attacks.length}`}</span>
      <b>{name}</b>
      <span>{detail}</span>
    </div>
  );
}
