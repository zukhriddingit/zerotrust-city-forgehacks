import { ACTION_COST, score, whyNot } from "@/engine/game";
import { blastRadius } from "@/engine/graph";
import type { PlayerAction } from "@/engine/types";
import { useStore } from "@/store";
import { useEffect, useRef, useState } from "react";
import { scenarios } from "@/scenarios";
import { Incident } from "@/components/hud/Incident";
import { QuickCheck } from "@/components/hud/QuickCheck";
import type { Choice } from "@/components/hud/cases";
import { SoundControls } from "@/components/hud/SoundControls";
import { Briefing, Recovery } from "./Briefing";
import { nextRepair } from "@/components/hud/guide";
import { jobImpact, previewImpact } from "@/components/hud/impact";
import { Opponent } from "@/components/hud/Opponent";
import { DutyLog } from "@/components/hud/DutyLog";
import { Review } from "@/components/review/Review";
import { LocalOpponent, TurnOptions } from "@/components/review/LocalOpponent";

const LABEL: Record<PlayerAction["type"], string> = {
  revoke: "Revoke access",
  require_approval: "Add a checkpoint",
  restore_grant: "Restore access",
  isolate: "Isolate",
  clean: "Clean",
  reconnect: "Reconnect",
  deploy_decoy: "Swap for a decoy",
};

const effects = {
  revoke: "Remove permission. Jobs that need it stop.",
  require_approval: "A guard blocks entry. Jobs run at half speed.",
  restore_grant: "Reopen access, including for the attacker.",
  isolate: "Take this building offline. All its bridges close.",
  clean: "Remove the attacker. The site stays offline.",
  reconnect: "Bring the site online. Clean it first for safety.",
  deploy_decoy: "A fake site traps the attacker. Real work stops.",
};

type Props = {
  step: number;
  setSkipped: (value: boolean) => void;
  fly: () => void;
  home: () => void;
};

export default function Hud({ step, setSkipped, fly, home }: Props) {
  const { game, commands, attacks, selection, select, preview, thinking, retryHaiku, localOpponent, act, setPreview, endRound, start } = useStore();
  const { scenario, events } = game;
  const skipWarning = useRef<HTMLDialogElement>(null);
  const warned = useRef(false);
  const picker = useRef<HTMLSelectElement>(null);
  const checkpoint = useRef<HTMLButtonElement>(null);
  const roundButton = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  // Local to this playthrough. Answers never become game commands.
  const [before, setBefore] = useState<Choice>();
  const [after, setAfter] = useState<Choice>();

  useEffect(() => {
    if (game.status !== "playing") result.current?.focus();
  }, [game.status]);
  const now = blastRadius(game);
  const next = previewImpact(game, preview);
  const points = score(game);
  const report = game.status !== "playing";
  const first = scenario.id === "first-breach";
  const node = scenario.nodes.find(n => n.id === selection?.id);
  const road = scenario.grants.find(g => g.id === selection?.id);
  const name = (id: string) => scenario.nodes.find(n => n.id === id)?.name;
  const actions: PlayerAction[] = node
    ? (["isolate", "clean", "reconnect", "deploy_decoy"] as const).map(type => ({ type, nodeId: node.id }))
    : road ? (["require_approval", "revoke", "restore_grant"] as const).map(type => ({ type, grantId: road.id })) : [];
  const repair = node && nextRepair(game, node.id);
  const unsafeReconnect = node && game.isolated.includes(node.id) && !repair;
  const recommended = first && (road && game.grants[road.id] === "open" ? "require_approval" : repair?.type);
  const pointLeft = first && game.round === 1 && game.grants.g2 === "approval" && game.actionPoints === 1;
  const reset = (level = scenario) => {
    setBefore(undefined);
    setAfter(undefined);
    setSkipped(false);
    warned.current = false;
    start(level);
    if (report) requestAnimationFrame(() => picker.current?.focus());
  };
  const apply = (action: PlayerAction) => {
    if (thinking || whyNot(game, action)) return;
    act(action);
    const end = game.actionPoints === ACTION_COST[action.type] ||
      (step === 2 && action.type === "require_approval");
    (end ? roundButton : picker).current?.focus();
  };

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "c" || e.altKey || e.ctrlKey || e.metaKey || e.repeat ||
        (e.target instanceof Element && e.target.closest("input,select,textarea,dialog,[contenteditable]"))) return;
      if (!checkpoint.current || checkpoint.current.disabled) return;
      e.preventDefault();
      checkpoint.current.click();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const finishTurn = async (choice?: "continue-scripted") => {
    if (thinking) return;
    const previous = game;
    await endRound(choice);
    const updated = useStore.getState();
    // Restart or a different selection during the request belongs to the player.
    if (updated.game.scenario !== previous.scenario || updated.commands.length !== commands.length + 1 ||
        updated.selection !== selection) return;
    const event = updated.game.events[previous.events.length];
    const last = commands.at(-1);
    const repaired = last?.type === "player" && last.action.type === "reconnect" &&
      last.action.nodeId === node?.id && !previous.compromised.includes(node.id);
    if (event?.kind === "spread" || event?.kind === "phish" || repaired || updated.game.status !== "playing") {
      home();
      if (updated.game.status === "playing") select(null);
    }
  };
  const requestEnd = () => {
    if (thinking) return;
    if (!warned.current && game.actionPoints === scenario.actionPoints && game.compromised.length) {
      warned.current = true;
      skipWarning.current?.showModal();
    } else void finishTurn();
  };
  const breached = game.compromised.length;
  const offline = game.isolated.length;
  return <>
    <header>
      <h1>ZeroTrust City</h1>
      <select aria-label="Level" value={scenario.id} onChange={e => reset(scenarios.find(s => s.id === e.target.value)!)}>
        {scenarios.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button onClick={() => reset()}>Restart</button>
      <div className="metric" data-testid="blast" aria-live="polite"><span>Data in reach<small>At risk of theft</small></span>
        <strong>{now.percent}%{next && ' → '+next.percent+'%'}</strong></div>
      <div>Safety <b>{points.safety}%</b></div>
      <div>Uptime <b>{points.uptime}%</b></div>
      <SoundControls />
      {localOpponent ? <LocalOpponent /> : <Opponent />}
    </header>
    {(step === 1 || (!first && !selection && !events.length)) && (
      <div className="opening">
        <h2>{first ? "Protect 10,000 shoppers" : "One sign-in, two bots"}</h2>
        <p>{first ?
          "You run security for an online shop. A fake request hijacked its AI Support Bot and Ticket Desk. Protect private records while keeping replies and refunds moving." :
          "You run security for an online shop. Its hijacked Support Bot shares a sign-in with the bot that ships software. Protect customer records and company secrets."}</p>
        <div>Red means taken over. Each bridge gives one app access to another.</div>
        {step === 1 && <button className="primary mission" onClick={fly}>Fly to the marked bridge</button>}
      </div>
    )}
    <footer aria-live="polite">
      <div className="objective">
        <b>{breached} breached · {offline} offline</b>
        {game.status === "contained" ? "Attack contained · Every site is back online." :
          game.status === "finished" ? "Time is up · The city still needs repairs." :
          breached || offline ? "Isolate, clean and reconnect each breach to win." : "All clear · End the round to win"}
      </div>
      {scenario.workflows.map(w => {
        const job = jobImpact(game, w, next?.after);
        return <div key={w.id} className="service">{w.name}
          <b className={job.warning ? "warn" : ""}>{job.status}</b>
          {job.affected && <span>{job.detail}</span>}
        </div>;
      })}
    </footer>
    <aside>
      <section>
        <div className="row stamp">Round {game.round} / {scenario.rounds}<span>{report ? "Final report" : game.actionPoints === 1 ? "1 action point" : game.actionPoints+" action points"}</span></div>
        {report ? <div role="status">
          <h2 ref={result} tabIndex={-1}>{game.status === "contained" ? "Attack contained" : "Time is up"}</h2>
          <p><b>City score {points.total}/100</b> · {breached} breached · {offline} offline</p>
          {points.capped && (
            <p>Score capped at {points.total}. {breached ? "The attacker is still in the city." : "Some sites are still offline."}</p>
          )}
          <Incident game={game} commands={commands}>
            <QuickCheck phase="after" before={before} answer={after} remember={setAfter} />
          </Incident>
          <Review scenario={scenario} commands={commands} attacks={attacks} finished />
          <div className="row"><button onClick={() => reset()}>Play again</button>
          <button className="primary" onClick={() => reset(scenarios[first ? 1 : 0])}>{first ? "Next level" : "First Breach"}</button></div>
        </div> : <>
          {step > 0 ? <Briefing game={game} preview={next?.after} step={step} fly={fly} skip={() => {
            setSkipped(true);
            picker.current?.focus();
          }} /> : !selection && <Recovery game={game} fly={id => select({type:"node",id})} />}
          <select ref={picker} aria-label="Building or bridge" value={selection?.id ?? ""} onChange={e=>{
            const id = e.target.value;
            select(id ? {type: scenario.nodes.some(n=>n.id===id) ? "node" : "grant", id} : null);
          }}>
            <option value="">Choose a building or bridge</option>
            <optgroup label="Buildings">{scenario.nodes.map(n=><option value={n.id} key={n.id}>{n.name}{game.compromised.includes(n.id) ? " · breach" : ""}</option>)}</optgroup>
            <optgroup label="Bridges">{scenario.grants.map(g=><option key={g.id} value={g.id}>{name(g.from)} → {name(g.to)}</option>)}</optgroup>
          </select>
          {road && !step && <p className="location-info">{road.scope} access · {game.grants[road.id]} · {scenario.workflows.filter(w=>w.grants.includes(road.id)).map(w=>w.name).join(", ") || "No jobs"}</p>}
          {node && <p className="location-info">
            {node.kind} · value {node.value} · {game.isolated.includes(node.id) ? "offline" : "online"}
            {game.decoys.includes(node.id) && " · decoy"}
            {game.stolen.includes(node.id) && " · data stolen"}
          </p>}
          <div className="actions">{actions.map(a=>{
            const reason = whyNot(game,a);
            const show = () => setPreview(reason || thinking ? null : a);
            const isGate = a.type === "require_approval";
            return <button ref={isGate ? checkpoint : undefined}
              className={"row action" + (!reason && recommended === a.type ? " primary" : "")} key={a.type}
              aria-keyshortcuts={isGate ? "C" : undefined}
              disabled={!!reason || thinking} title={reason ?? effects[a.type]}
              onMouseEnter={show} onMouseLeave={()=>setPreview(null)} onFocus={show} onBlur={()=>setPreview(null)}
              onClick={()=>apply(a)}>{LABEL[a.type]} <span>{isGate && !reason && <kbd>C</kbd>}{ACTION_COST[a.type]} pt</span></button>
          })}</div>
          {selection && (!pointLeft || (!step && preview)) && <p className="note" aria-live="polite">
            {unsafeReconnect && (!preview || preview.type === "reconnect") ? "Keep offline. A breached site has an open bridge here." :
              step === 2 ? "Press C to place a checkpoint." : preview ? effects[preview.type] :
              node ? "Isolate → clean → reconnect." : "Hover or focus to preview costs."}
          </p>}
          {pointLeft && <p role="status" className="note">You still have 1 point to spend this round.</p>}
          {breached > 0 && !events.some(e => e.kind === "phish") && (
            <p className="ticket-warning">Even cut off, the attacker can trick another bot with one more fake ticket.</p>
          )}
          <TurnOptions failed={retryHaiku} onContinue={() => {
            roundButton.current?.focus();
            void finishTurn("continue-scripted");
          }}>
            {retryHaiku && <p role="alert" className="ticket-warning">Haiku unavailable. Round unchanged.</p>}
            <button ref={roundButton} className={"row end" + (game.actionPoints === 0 || pointLeft || !breached ? " primary" : "")}
              aria-disabled={thinking} onClick={requestEnd}>
              {thinking ? "Attacker is thinking…" : retryHaiku ? "Retry Haiku" :
                <>End round <span>{!breached && !offline ? "Finish game" : "Attacker moves"}</span></>}
            </button>
          </TurnOptions>
        </>}
      </section>
      <DutyLog game={game} attacks={attacks}>
        {!events.length && <QuickCheck phase="before" answer={before} remember={setBefore} />}
        {!report && <Review scenario={scenario} commands={commands} attacks={attacks} />}
      </DutyLog>
    </aside>
    <dialog ref={skipWarning} aria-labelledby="skip-title">
      <h2 id="skip-title">Pass without defending?</h2>
      <p>You still have {game.actionPoints} points. Unused points expire and the attacker gets a move.</p>
      <div className="row">
        <button className="primary" onClick={() => skipWarning.current?.close()}>Keep playing</button>
        <button onClick={() => { skipWarning.current?.close(); void finishTurn(); }}>Pass this round</button>
      </div>
    </dialog>
  </>;
}
