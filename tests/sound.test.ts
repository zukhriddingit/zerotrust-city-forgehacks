import { afterEach, expect, it, vi } from "vitest";
import { scriptedMove } from "@/attacker/scripted";
import { listenForSounds, startAudio } from "@/components/hud/sound";
import { applyCommand } from "@/engine/game";
import { legalAttackerMoves } from "@/engine/graph";
import { scenarios } from "@/scenarios";
import { useStore } from "@/store";

const state = useStore.getState;
const restart = () => state().start(scenarios[0]!);
const gate = () => state().act({ type: "require_approval", grantId: "g2" });
function endRound() {
  const { game, commands } = state();
  const move = scriptedMove(game, legalAttackerMoves(game));
  const command = { type: "end_round", attackerMoveId: move.id } as const;
  useStore.setState({ game: applyCommand(game, command), commands: [...commands, command] });
}

// Fake Web Audio records scheduling only. No files, audio data or network.
function mockAudio(load: "ready" | "missing" | "offline" = "ready") {
  const sources = [] as ReturnType<typeof makeSource>[];
  const param = () => ({
    setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
  });
  function makeSource() {
    return {
      loop: false,
      buffer: null as { path: string; duration: number } | null,
      frequency: param(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(),
      connect: vi.fn((node: { gain: ReturnType<typeof param> }) => node),
    };
  }
  const make = () => {
    const source = makeSource();
    sources.push(source);
    return source;
  };
  const ctx = {
    currentTime: 1, state: "running", close: vi.fn(async () => {}),
    resume: vi.fn(async () => { ctx.state = "running"; }),
    suspend: vi.fn(async () => { ctx.state = "suspended"; }),
    createGain: () => ({ gain: param(), connect: vi.fn() }),
    createOscillator: make, createBufferSource: make,
    decodeAudioData: vi.fn(async (path: string) => ({ path, duration: .5 })),
  };
  const fetch = vi.fn(async (path: string) => {
    if (load === "offline") throw new TypeError("Offline");
    return { ok: load === "ready", arrayBuffer: async () => path };
  });
  vi.stubGlobal("fetch", fetch);
  return { ctx, sources, paths: () => sources.map(s => s.buffer?.path) };
}

function listen(load?: "ready" | "missing" | "offline") {
  const { ctx, sources, paths } = mockAudio(load);
  const { mute } = listenForSounds(ctx as unknown as AudioContext);
  cleanup = mute;
  return { ctx, sources, mute, paths };
}

let cleanup: () => void;
const loaded = () => new Promise<void>(resolve => setImmediate(resolve));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  restart();
});

it("plays only closures, breaches, poisoned tickets and successful catches during play", async () => {
  const { paths } = listen();
  await loaded();
  gate();
  state().act({ type: "restore_grant", grantId: "g2" });
  endRound();
  restart();
  state().act({ type: "revoke", grantId: "g2" });
  restart();
  state().act({ type: "isolate", nodeId: "ticket-desk" });
  expect(paths().slice(3)).toEqual(["/sounds/gate.mp3"]);
  endRound();
  restart();
  state().act({ type: "deploy_decoy", nodeId: "identity-hub" });
  expect(paths()).toEqual([
    "/sounds/gate.mp3", "/sounds/breach.mp3", "/sounds/gate.mp3", "/sounds/gate.mp3", "/sounds/breach.mp3",
  ]);
  endRound();
  expect(paths().at(-1)).toBe("/sounds/decoy.mp3");
});

it("queues the ending after the last breach and cancels both on restart", async () => {
  const { sources } = listen();
  await loaded();
  while (state().game.status === "playing") endRound();
  const breach = sources.at(-2)!, end = sources.at(-1)!;
  expect(breach.buffer?.path).toBe("/sounds/breach.mp3");
  expect(end.buffer?.path).toBe("/sounds/end.mp3");
  expect(end.start.mock.calls[0]![0]).toBeGreaterThanOrEqual(breach.start.mock.calls[0]![0] + breach.buffer!.duration);
  restart();
  for (const source of [breach, end]) {
    expect(source.stop).toHaveBeenCalledWith();
    expect(source.disconnect).toHaveBeenCalledOnce();
  }
});

it("uses the original sweeps for pending and undecodable audio without late playback", async () => {
  const { ctx, sources } = listen();
  ctx.decodeAudioData.mockRejectedValueOnce(new Error("Unsupported format"));
  gate();
  await loaded();
  expect(sources).toHaveLength(1);
  restart();
  gate();
  expect(sources[1]!.frequency.setValueAtTime).toHaveBeenCalledWith(130, 1);
  endRound();
  expect(sources[2]!.buffer?.path).toBe("/sounds/breach.mp3");
});

it.each(["missing", "offline"] as const)("falls back when the effects are %s", async load => {
  const { sources, ctx } = listen(load);
  await loaded();
  gate();
  endRound();
  expect(ctx.decodeAudioData).not.toHaveBeenCalled();
  expect(sources[0]!.frequency.setValueAtTime).toHaveBeenCalledWith(130, 1);
  expect(sources[1]!.frequency.setValueAtTime).toHaveBeenCalledWith(290, 1);
});

it("stops immediately on mute and never replays events from before unmuting", async () => {
  const first = listen();
  await loaded();
  gate();
  first.mute();
  expect(first.sources[0]!.stop).toHaveBeenCalledWith();
  expect(first.ctx.close).toHaveBeenCalledOnce();
  endRound();
  expect(first.sources).toHaveLength(1);
  const second = listen();
  await loaded();
  expect(second.sources).toHaveLength(0);
});

function enable(load?: "ready" | "missing" | "offline") {
  const audio = mockAudio(load);
  const page = Object.assign(new EventTarget(), { hidden: false });
  const failed = vi.fn();
  const session = startAudio(audio.ctx as unknown as AudioContext,
    { watch: true, harbour: true }, failed, page as unknown as Document);
  cleanup = session.mute;
  function hide(hidden: boolean) {
    page.hidden = hidden;
    page.dispatchEvent(new Event("visibilitychange"));
  }
  return { ...audio, ...session, hide, failed, loops: () => audio.sources.filter(s => s.loop) };
}

it("confirms immediately and fades in both quiet loops once, even across restarts", async () => {
  const { ctx, sources, loops, setLayer } = enable();
  expect(ctx.resume).toHaveBeenCalledOnce();
  expect(sources).toHaveLength(1);
  expect(sources[0]!.stop).toHaveBeenCalledWith(1.09);
  await loaded();
  restart();
  restart();
  expect(loops().map(s => s.buffer?.path)).toEqual(["/sounds/watch.mp3", "/sounds/harbour.mp3"]);
  const [music, harbour] = loops();
  for (const [i, layer] of loops().entries()) {
    const gain = layer.connect.mock.calls[0]![0].gain;
    expect(gain.setValueAtTime).toHaveBeenCalledWith(0, 1);
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith([.22, .17][i], 1.3);
    expect(layer.stop).not.toHaveBeenCalled();
  }
  setLayer("watch", false);
  expect(music!.stop).toHaveBeenCalledOnce();
  expect(harbour!.stop).not.toHaveBeenCalled();
  setLayer("watch", true);
  setLayer("watch", true);
  expect(loops()).toHaveLength(3);
  setLayer("harbour", false);
  expect(harbour!.stop).toHaveBeenCalledOnce();
  expect(loops().at(-1)!.stop).not.toHaveBeenCalled();
});

it("silences a hidden game and resumes enabled layers at their previous positions", async () => {
  const { hide, ctx, loops, sources, setLayer, mute } = enable();
  await loaded();
  ctx.currentTime = 2.125;
  hide(true);
  for (const layer of loops()) expect(layer.stop).toHaveBeenCalledOnce();
  expect(ctx.suspend).toHaveBeenCalledOnce();
  setLayer("watch", false);
  gate();
  expect(sources).toHaveLength(3);
  hide(false);
  await loaded();
  expect(loops()).toHaveLength(3);
  const resumed = loops().at(-1)!;
  expect(resumed.buffer?.path).toBe("/sounds/harbour.mp3");
  expect(resumed.start).toHaveBeenCalledWith(2.125, .125);
  mute();
  cleanup = () => {};
  expect(resumed.disconnect).toHaveBeenCalledOnce();
  expect(resumed.stop).toHaveBeenCalledOnce();
  hide(true);
  hide(false);
  await loaded();
  expect(ctx.resume).toHaveBeenCalledTimes(2);
  expect(loops()).toHaveLength(3);
});

it("checks visibility and preferences again when the files finish loading", async () => {
  const { hide, setLayer, loops } = enable();
  setLayer("harbour", false);
  hide(true);
  await loaded();
  expect(loops()).toHaveLength(0);
  hide(false);
  await loaded();
  expect(loops().map(s => s.buffer?.path)).toEqual(["/sounds/watch.mp3"]);
});

it("ignores decodes that finish after mute", async () => {
  const { ctx, mute, loops } = enable();
  const deferred = Promise.withResolvers<void>();
  ctx.decodeAudioData.mockImplementation(async path => {
    await deferred.promise;
    return { path, duration: .5 };
  });
  await loaded();
  expect(ctx.decodeAudioData).toHaveBeenCalledTimes(6);
  mute();
  cleanup = () => {};
  deferred.resolve();
  await loaded();
  expect(loops()).toHaveLength(0);
});

it("keeps the gate feedback when both background tracks are missing", async () => {
  const { sources, loops, failed } = enable("missing");
  await loaded();
  state().act({ type: "isolate", nodeId: "ticket-desk" });
  expect(loops()).toHaveLength(0);
  expect(sources.at(-1)!.frequency.setValueAtTime).toHaveBeenCalledWith(130, 1);
  expect(failed).not.toHaveBeenCalled();
});
