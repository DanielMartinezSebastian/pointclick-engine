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
  /** El juego del que es (los de `createGameRuntime` lo traen). */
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

/** Lo que puede cambiar una condición sin cambiar de escena. */
const MUSIC_STATE_EVENTS = ["state:flagChanged", "item:pickedUp", "item:dropped", "item:removed", "game:loaded"] as const;

/**
 * Suscribe el puerto de audio a los eventos del runtime y sincroniza los
 * settings hacia el puerto. Devuelve la función de limpieza.
 * Sin dependencias de React: testeable como función normal.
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

  /** Con variantes, la pista depende del estado: solo se pide otra cuando cambia la que toca. */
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

    // Actualizar previousMusic cuando la escena cambia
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

  // La escena ya puesta antes de conectar el audio (la inicial, que se fija al montar el visor) no emite otro
  // `scene:changed`: sin esto, la primera sala se quedaba sin su música hasta cambiar de sala.
  const { sceneId, scene } = useSceneStore.getState();
  if (sceneId && scene) handle({ type: "scene:changed", sceneId, scene });

  // Sync inicial de settings hacia el port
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
