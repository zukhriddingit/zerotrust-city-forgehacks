import { useStore } from "@/store";
import { opponentLabel } from "../hud/opponentLabel";
import styles from "./review.module.css";

export function LocalOpponent() {
  const { lastAttack, attacks } = useStore();
  const { name, detail } = opponentLabel(lastAttack, true);
  return <div className="opponent" role="status" aria-live="polite" data-source={lastAttack?.source}>
    <span className="stamp">Local play · R{attacks.length}</span>
    <b>{name}</b>
    <span>{detail}</span>
  </div>;
}

type Options = { failed: boolean; onContinue: () => void; children: React.ReactNode };

export function TurnOptions({ failed, onContinue, children }: Options) {
  return <div className={failed ? styles.recovery : styles.normal}>
    {children}
    {failed && <button className={styles.local} onClick={onContinue}
      title="Use the script for this turn and the rest of this game">Continue with scripted opponent</button>}
  </div>;
}
