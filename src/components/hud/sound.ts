import type { Command, GameEvent } from "@/engine/types";
import { useStore } from "@/store";

const sweeps = {
  gate: [130, 75],
  breach: [290, 55],
  decoy: [420, 950],
  end: [650, 330],
} as const;
type Cue = keyof typeof sweeps;

function cueFor(event: GameEvent, command: Command): Cue | undefined {
  if (event.kind === "spread" || event.kind === "phish") return "breach";
  if (event.kind === "decoy" || event.kind === "end") return event.kind;
  if (event.kind === "player" && command.type === "player" &&
      (command.action.type === "isolate" || command.action.type === "revoke" ||
        command.action.type === "require_approval")) return "gate";
}

async function load(ctx: AudioContext, name: Cue | Layer, signal: AbortSignal) {
  try {
    const response = await fetch(`/sounds/${name}.mp3`, { signal });
    if (!response.ok || signal.aborted) return;
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    if (!signal.aborted) return buffer;
  } catch {
    // A missing track stays silent. Effects still have their original sweeps.
  }
}

export function listenForSounds(ctx: AudioContext, page = globalThis.document) {
  const controller = new AbortController();
  const samples = new Map<Cue, AudioBuffer>();
  const active = new Set<AudioScheduledSourceNode>();

  // Loading never triggers playback. If a cue isn't ready, play its original
  // sweep immediately so a late download can't replay a previous turn.
  for (const cue of Object.keys(sweeps) as Cue[]) {
    void load(ctx, cue, controller.signal).then(buffer => {
      if (buffer) samples.set(cue, buffer);
    });
  }

  function silence() {
    for (const source of active) {
      source.disconnect();
      source.stop();
    }
    active.clear();
  }

  function play(cue: Cue, time: number, preview = false) {
    // A short, quiet version of the gate sweep acknowledges the enable gesture.
    const buffer = preview ? undefined : samples.get(cue);
    const duration = preview ? .09 : .31;
    const gain = ctx.createGain();
    let source: AudioScheduledSourceNode;
    if (buffer) {
      const sample = ctx.createBufferSource();
      sample.buffer = buffer;
      gain.gain.value = .55;
      source = sample;
    } else {
      const [start, end] = sweeps[cue];
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(start, time);
      osc.frequency.exponentialRampToValueAtTime(end, time + (preview ? .06 : .22));
      gain.gain.setValueAtTime(preview ? .08 : .18, time);
      gain.gain.exponentialRampToValueAtTime(.001, time + duration - .01);
      source = osc;
    }
    source.connect(gain).connect(ctx.destination);
    source.onended = () => active.delete(source);
    active.add(source);
    source.start(time);
    if (!buffer) source.stop(time + duration);
    return time + (buffer?.duration ?? duration) + .01;
  }

  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.commands === previous.commands) return;
    const command = state.commands.at(-1);
    if (!command) return silence();
    if (page?.hidden || ctx.state !== "running") return;
    // A breach and the final report can arrive in the same turn.
    let time = ctx.currentTime;
    for (const event of state.game.events.slice(previous.game.events.length)) {
      const cue = cueFor(event, command);
      if (cue) time = play(cue, time);
    }
  });

  return {
    confirm: () => play("gate", ctx.currentTime, true),
    silence,
    mute() {
      unsubscribe();
      controller.abort();
      silence();
      void ctx.close().catch(() => {});
    },
  };
}

const levels = { watch: .22, harbour: .17 };
export type Layer = keyof typeof levels;
export type Mix = Record<Layer, boolean>;

export function startAudio(ctx: AudioContext, initial: Mix, onError: () => void, page = document) {
  const controller = new AbortController();
  const { signal } = controller;
  const effects = listenForSounds(ctx, page);
  const enabled = { ...initial };
  const tracks = new Map<Layer, AudioBuffer>();
  const playing = new Map<Layer, { source: AudioBufferSourceNode; origin: number }>();
  const offsets = { watch: 0, harbour: 0 };

  function sync(layer: Layer) {
    const buffer = tracks.get(layer);
    if (!buffer || signal.aborted) return;
    const current = playing.get(layer);
    const now = ctx.currentTime;
    if (page.hidden || !enabled[layer]) {
      if (current) {
        offsets[layer] = (now - current.origin) % buffer.duration;
        current.source.disconnect();
        current.source.stop();
        playing.delete(layer);
      }
      return;
    }
    if (current || ctx.state !== "running") return;
    const loop = ctx.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(levels[layer], now + .3);
    loop.connect(gain).connect(ctx.destination);
    loop.start(now, offsets[layer]);
    playing.set(layer, { source: loop, origin: now - offsets[layer] });
  }

  const layers = Object.keys(levels) as Layer[];
  function resume() {
    void ctx.resume().then(() => {
      if (!signal.aborted && !page.hidden) layers.forEach(sync);
    }).catch(() => {
      if (!signal.aborted && !page.hidden) onError();
    });
  }

  if (!page.hidden) {
    resume();
    effects.confirm();
  }
  for (const layer of layers) {
    void load(ctx, layer, signal).then(buffer => {
      if (!buffer || signal.aborted) return;
      tracks.set(layer, buffer);
      sync(layer);
    });
  }

  page.addEventListener("visibilitychange", () => {
    if (page.hidden) {
      effects.silence();
      layers.forEach(sync);
      void ctx.suspend().catch(() => {});
    } else resume();
  }, { signal });

  return {
    setLayer(layer: Layer, value: boolean) {
      enabled[layer] = value;
      sync(layer);
    },
    mute() {
      controller.abort();
      for (const { source } of playing.values()) {
        source.disconnect();
        source.stop();
      }
      playing.clear();
      effects.mute();
    },
  };
}
