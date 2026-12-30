"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  act,
  createGameRuntime,
  resetGameState,
  useSpeechStore,
  useSceneStore,
  type GameRuntime,
  type NpcFacing,
  type PlayerLight,
  type ResolvedFocus,
} from "@pointclick-engine/engine-core";
import { currentFocus, toRuntimeScene, useCameraFocusStore } from "@pointclick-engine/engine-core/advanced";
import {
  GameViewportView, useGameViewportController, type LightingQuality,
} from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../../adventure-content";
import { DAVID } from "../../../demo-content/characters/david";
import { BACKGROUNDS, buildLabScene, DEFAULT_SETTINGS, playerLightSettings, type FocusRequest, type LightingSettings } from "./lightingModel";

export type Telemetry = {
  x: number; y: number; z: number; facing: NpcFacing; fps: number;
  focus: ResolvedFocus; overlays: number;
};

function Meter({ facing, onTelemetry }: {
  facing: React.RefObject<NpcFacing>; onTelemetry: (value: Telemetry) => void;
}) {
  const meter = useRef({ elapsed: 0, frames: 0 });
  useFrame((_, delta) => {
    meter.current.elapsed += delta;
    meter.current.frames++;
    if (meter.current.elapsed < 0.15) return;
    const { scene, sceneId, playerPosition: [x, y, z] } = useSceneStore.getState();
    onTelemetry({ x, y, z, facing: facing.current,
      fps: Math.round(meter.current.frames / meter.current.elapsed),
      focus: currentFocus(scene, sceneId, useCameraFocusStore.getState().animation, Date.now()),
      overlays: scene.overlays?.length ?? 0,
    });
    meter.current = { elapsed: 0, frames: 0 };
  });
  return null;
}

function LabViewport({ runtime, background, settings, quality, focus, direction, directionVersion, reset, light,
  onReady, onTelemetry }: LightingSceneProps & { runtime: GameRuntime; light: React.RefObject<PlayerLight | null> }) {
  const facing = useRef<NpcFacing>("south");
  const [charactersReady, setCharactersReady] = useState(false);
  const [loadedBackground, setLoadedBackground] = useState("");
  const pulse = useRef({ until: 0, x: 0, z: 0 });
  const controller = useGameViewportController({
    runtime,
    onRuntimeEvent: (event) => {
      if (event.type === "onMove" && event.action !== "idle") facing.current = event.action;
    },
  });

  useEffect(() => {
    const scene = buildLabScene(background, DEFAULT_SETTINGS);
    useCameraFocusStore.getState().setAnimation(null);
    useSceneStore.getState().setPlayerWalkingState(null);
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    useSceneStore.getState().requestRespawn();
    pulse.current.until = 0;
    facing.current = "south";
  }, [background, reset]);

  useEffect(() => {
    const scene = buildLabScene(background, settings);
    if (light.current) Object.assign(light.current, playerLightSettings(settings));
    useSceneStore.setState((state) => ({ scene: {
      ...state.scene, lighting: scene.lighting, overlays: scene.overlays,
    } }));
  }, [background, settings, reset, light]);

  useEffect(() => {
    const state = useSceneStore.getState();
    const from = currentFocus(state.scene, state.sceneId, useCameraFocusStore.getState().animation, Date.now());
    useCameraFocusStore.getState().setAnimation(null);
    useSceneStore.setState((state) => ({ scene: {
      ...state.scene,
      camera: settings.original ? undefined : { effects: { focus: { mode: "layers", ...from } } },
    } }));
    if (settings.original) return;
    // Action of the core: the same interpolation a script of the adventure can launch.
    const run = runtime.runScript([act.focus({
      background: focus.background, foreground: focus.foreground, sprites: focus.sprites, ms: focus.ms,
    })], { interrupt: true });
    return () => run.cancel();
  }, [runtime, focus, background, settings.original, reset]);

  useEffect(() => {
    if (!directionVersion) return;
    const vectors = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
    const [x, z] = vectors[direction];
    pulse.current = { x, z, until: Date.now() + 180 };
  }, [direction, directionVersion]);

  const getInput = useCallback(() => ({
    active: Date.now() < pulse.current.until, x: pulse.current.x, z: pulse.current.z,
  }), []);
  const ready = useCallback(() => setCharactersReady(true), []);
  const backgroundReady = useCallback(() => setLoadedBackground(background), [background]);
  useEffect(() => {
    if (charactersReady && loadedBackground === background) onReady(background);
  }, [charactersReady, loadedBackground, background, onReady]);

  return <GameViewportView controller={controller} layout="container" character={DAVID}
    characters={ADVENTURE_CHARACTERS} lightingQuality={quality} canPickupItems={false}
    spriteRuntimeProps={{ getMobileInput: getInput }}
    canvasChildren={<Meter facing={facing} onTelemetry={onTelemetry} />}
    onSceneReady={ready} onBackgroundReady={backgroundReady} />;
}

type LightingSceneProps = {
  background: string; settings: LightingSettings; quality: LightingQuality; focus: FocusRequest;
  direction: NpcFacing; directionVersion: number; reset: number;
  onTelemetry: (value: Telemetry) => void; onReady: (background: string) => void;
};

export default function LightingScene(props: LightingSceneProps) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const light = useRef<PlayerLight | null>(null);
  useEffect(() => {
    resetGameState();
    useSpeechStore.getState().dismiss();
    useCameraFocusStore.getState().setAnimation(null);
    const playerLight = playerLightSettings(DEFAULT_SETTINGS);
    light.current = playerLight;
    const scenes = BACKGROUNDS.map(({ id }) => buildLabScene(id, DEFAULT_SETTINGS));
    const created = createGameRuntime({ scenes, playerLight, items: adventureItems });
    useSceneStore.getState().setScene(scenes[0].id, toRuntimeScene(scenes[0]));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    return () => {
      created.dispose();
      light.current = null;
      useCameraFocusStore.getState().setAnimation(null);
      resetGameState();
    };
  }, []);
  return runtime ? <LabViewport {...props} runtime={runtime} light={light} /> : null;
}
