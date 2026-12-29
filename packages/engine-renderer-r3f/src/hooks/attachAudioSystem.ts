import {
  useSceneStore,
  type AudioDefaultsConfig,
  type AudioRulesContext,
  type AudioPort,
  type AudioSettingsStore,
  type GameEvent,
  type GameScene,
  type GameScope,
  type ItemDefinition,
  type GameSceneTransition,
  type SceneMusicConfig,
} from "@pointclick-engine/engine-core";
import {
  activeMusicTrack,
  getConditionContext,
  resolveAudioEvents,
  sceneMusicEvent,
} from "@pointclick-engine/engine-core/advanced";

export interface MinimalRuntime {
  /** The game it belongs to (those of `createGameRuntime` bring it). */
  readonly scope?: GameScope;
  on(type: GameEvent["type"], handler: (e: GameEvent) => void): () => void;
}

export interface AttachAudioSystemOpts {
  runtime: MinimalRuntime;
  port: AudioPort;
  defaults: AudioDefaultsConfig;
  scenes: Record<string, GameScene>;
  items: Record<string, ItemDefinition>;
  transitions: Record<string, GameSceneTransition>;
  settingsStore: AudioSettingsStore;
}

/** What can change a condition without changing scene. */
const MUSIC_STATE_EVENTS = ["state:flagChanged", "item:pickedUp", "item:dropped", "item:removed", "game:loaded"] as const;

/**
 * Subscribes the audio port to the events of the runtime and passes the settings on to it. Returns the clean-up function. It does not depend on
 * React: it can be tested as a plain function.
 */
export function attachAudioSystem(opts: AttachAudioSystemOpts): () => void {
  const { runtime, port, defaults, items, transitions, settingsStore } = opts;

  let previousMusic: SceneMusicConfig | undefined = undefined;

  const ctxFor = (): AudioRulesContext => ({
    defaults,
    currentScene: undefined,
    previousMusic,
    items,
    transitions,
    conditions: getConditionContext(),
  });

  /** With variants, the track depends on the state: another one is only asked for when the one for now changes. */
  let trackUrl: string | null = null;
  const refreshMusic = () => {
    const music = useSceneStore.getState().scene?.music;
    if (!music?.variants) return;
    const conditions = getConditionContext();
    if (activeMusicTrack(music, conditions).trackUrl !== trackUrl) dispatchAudio([sceneMusicEvent(music, conditions)]);
  };

  const dispatchAudio = (events: GameEvent[]) => {
    for (const e of events) {
      if (e.type === "audio:sfxRequested") {
        port.playSound({
          id: e.soundUrl,
          url: e.soundUrl,
          category: e.category,
          volume: e.volume,
        });
      } else if (e.type === "audio:musicRequested") {
        trackUrl = e.trackUrl;
        port.playMusic(
          {
            id: e.trackUrl,
            url: e.trackUrl,
            category: "music",
            loop: e.loop ?? true,
            volume: e.volume,
          },
          { fadeMs: e.fadeMs },
        );
      } else if (e.type === "audio:musicStopped") {
        trackUrl = null;
        port.stopMusic({ fadeMs: e.fadeMs });
      }
    }
  };

  const handle = (event: GameEvent) => {
    const out = resolveAudioEvents(event, ctxFor());
    dispatchAudio(out);

    // Update previousMusic when the scene changes
    if (event.type === "scene:changed") {
      previousMusic = event.scene.music;
    }
  };

  const subs = [
    runtime.on("scene:changed", handle),
    runtime.on("item:pickedUp", handle),
    runtime.on("item:dropped", handle),
    runtime.on("transition:triggered", handle),
    runtime.on("dialog:triggered", handle),
    runtime.on("audio:sfxRequested", (event) => dispatchAudio([event])),
    runtime.on("audio:musicRequested", (event) => dispatchAudio([event])),
    runtime.on("audio:musicStopped", (event) => dispatchAudio([event])),
    runtime.on("game:paused", () => port.setPaused?.(true)),
    runtime.on("game:resumed", () => port.setPaused?.(false)),
    ...MUSIC_STATE_EVENTS.map((type) => runtime.on(type, refreshMusic)),
  ];

  // The scene that was there before the audio was connected (the first one, set when the viewport mounts) emits no other `scene:changed`: without
  // this, the first room had no music until the player changed room.
  const { sceneId, scene } = useSceneStore.getState();
  if (sceneId && scene) handle({ type: "scene:changed", sceneId, scene });

  // First sync of the settings to the port
  const applySettings = () => {
    const s = settingsStore.getState();
    port.setMuted("master", s.masterMuted);
    port.setMuted("music", s.musicMuted);
    port.setMuted("sfx", s.sfxMuted);
    port.setVolume("master", s.masterVolume);
    port.setVolume("music", s.musicVolume);
    port.setVolume("sfx", s.sfxVolume);
    port.setMuted("voice", s.voiceMuted ?? false);
    port.setVolume("voice", s.voiceVolume ?? 1);
  };
  applySettings();
  const unsubSettings = settingsStore.subscribe(applySettings);

  return () => {
    subs.forEach((u) => u());
    unsubSettings();
  };
}
