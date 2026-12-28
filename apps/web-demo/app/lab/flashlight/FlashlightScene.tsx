"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createGameRuntime, resetGameState, useDialogStore, useSceneStore, type GameRuntime, type NpcFacing } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID } from "../../../demo-content/characters/david";
import { buildScene, playerLamp, SPOTS, type Settings, type Source, type Spot } from "../../../lab-content/flashlight/scene";
import type { Quality } from "../../../lab-content/flashlight/model";
import Optics, { type Telemetry } from "./Optics";

type Props = { settings: Settings; quality: Quality; source: Source; direction: { facing: NpcFacing; revision: number }; spot: { id: Spot; revision: number }; overlay: RefObject<HTMLDivElement | null>; onReady: () => void; onTelemetry: (t: Telemetry) => void };
function Viewport(props: Props & { runtime: GameRuntime }) {
  const { runtime, settings, source, direction, spot } = props;
  const { onReady } = props;
  const facing = useRef<NpcFacing>("south"), pulse = useRef({ x: 0, z: 0, until: 0 });
  const [restFacing, setRestFacing] = useState<NpcFacing>("south");
  const controller = useGameViewportController({ runtime, onRuntimeEvent: (event) => { if (event.type === "onMove" && event.action !== "idle") { facing.current = event.action; setRestFacing(event.action); } } });
  // El idle genérico mira a cámara. Conservamos una pose existente de la última dirección, solo en este lab.
  const character = useMemo(() => ({ ...DAVID, clips: { ...DAVID.clips, idle: restFacing === "south" ? DAVID.clips.idle : { ...DAVID.clips[restFacing], frames: [DAVID.clips[restFacing].frames[0]], fps: 1 } } }), [restFacing]);
  const [characters, setCharacters] = useState(false), [background, setBackground] = useState(false);
  const characterReady = useCallback(() => setCharacters(true), []), backgroundReady = useCallback(() => setBackground(true), []);
  useEffect(() => {
    const scene = toRuntimeScene(buildScene(settings, source));
    useSceneStore.setState((s) => ({ scene: { ...s.scene, lighting: scene.lighting, planes: scene.planes } }));
  }, [settings, source]);
  useEffect(() => {
    if (!direction.revision) return;
    const v = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[direction.facing];
    pulse.current = { x: v[0], z: v[1], until: Date.now() + 250 };
  }, [direction]);
  useEffect(() => {
    useSceneStore.getState().setPlayerWalkingState(null);
    useSceneStore.setState((s) => ({ scene: { ...s.scene, playerSpawn: SPOTS[spot.id] } }));
    useSceneStore.getState().requestRespawn();
  }, [spot]);
  useEffect(() => { if (characters && background) onReady(); }, [characters, background, onReady]);
  const getInput = useCallback(() => ({ active: Date.now() < pulse.current.until, x: pulse.current.x, z: pulse.current.z }), []);
  return <GameViewportView controller={controller} character={character} layout="container" canPickupItems={false} lightingQuality={props.quality}
    spriteRuntimeProps={{ getMobileInput: getInput }} onSceneReady={characterReady} onBackgroundReady={backgroundReady}
    canvasChildren={<Optics {...props} facing={facing} />} />;
}
export default function FlashlightScene(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const light = useRef(playerLamp());
  useEffect(() => {
    resetGameState(); useDialogStore.getState().dismiss();
    const scene = buildScene(), created = createGameRuntime({ scenes: [scene], playerLight: light.current });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    let active = true; queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);
  return runtime ? <Viewport {...props} runtime={runtime} /> : null;
}
