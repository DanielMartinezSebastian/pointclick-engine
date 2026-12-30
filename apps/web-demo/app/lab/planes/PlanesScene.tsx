"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Mesh, type MeshBasicMaterial, type Object3D } from "three";
import {
  createGameRuntime,
  resetGameState,
  useSpeechStore,
  useSceneStore,
  type GameRuntime,
  type GameVec3,
} from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { CAMERA_POSITION } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CHARACTERS } from "../../../adventure-content";
import { DAVID } from "../../../demo-content/characters/david";
import { buildPlanesScene, PLANES_SETTINGS, type PlanesSettings } from "./planesModel";

export type PlanesTelemetry = { camX: number; camY: number; x: number; z: number; tint: number };

const UP = new Vector3();

/** Material of David's sprite: the one with a frame of `/sprites/david/` and a colour (the tint). */
function davidTint(scene: Object3D): number {
  let tint = 1;
  scene.traverse((object) => {
    const material = (object as Mesh).material as MeshBasicMaterial | undefined;
    const src = (material?.map?.image as { src?: string } | undefined)?.src ?? "";
    if (material?.color && src.includes("/sprites/david/")) tint = (material.color.r + material.color.g + material.color.b) / 3;
  });
  return tint;
}

/**
 * Offset of the camera from its rest (units of the view), David's position and the tint the engine gives him (average of RGB: 1 without light in the
 * scene; with light, the one that reaches him).
 */
function Meter({ onTelemetry }: { onTelemetry: (value: PlanesTelemetry) => void }) {
  const elapsed = useRef(0);
  useFrame(({ camera, scene }, delta) => {
    elapsed.current += delta;
    if (elapsed.current < 0.1) return;
    elapsed.current = 0;
    UP.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const dy = (camera.position.y - CAMERA_POSITION[1]) * UP.y + (camera.position.z - CAMERA_POSITION[2]) * UP.z;
    const [x, , z] = useSceneStore.getState().playerPosition;
    onTelemetry({ camX: camera.position.x - CAMERA_POSITION[0], camY: dy, x, z, tint: davidTint(scene) });
  });
  return null;
}

type PlanesSceneProps = {
  settings: PlanesSettings;
  /** Each change takes David to `teleport.position`. */
  teleport: { position: GameVec3; revision: number } | null;
  onTelemetry: (value: PlanesTelemetry) => void;
  onReady: () => void;
};

function PlanesViewport({ runtime, settings, teleport, onTelemetry, onReady }: PlanesSceneProps & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime });
  const [charactersReady, setCharactersReady] = useState(false);
  const [backgroundReady, setBackgroundReady] = useState(false);

  // The settings change planes, hotspots and camera without moving David.
  useEffect(() => {
    const scene = toRuntimeScene(buildPlanesScene(settings));
    useSceneStore.setState((state) => ({ scene: { ...scene, playerSpawn: state.scene.playerSpawn } }));
  }, [settings]);

  useEffect(() => {
    if (!teleport) return;
    useSceneStore.getState().setPlayerWalkingState(null);
    useSceneStore.setState((state) => ({ scene: { ...state.scene, playerSpawn: teleport.position } }));
    useSceneStore.getState().requestRespawn();
  }, [teleport]);

  const ready = useCallback(() => setCharactersReady(true), []);
  const bgReady = useCallback(() => setBackgroundReady(true), []);
  useEffect(() => {
    if (charactersReady && backgroundReady) onReady();
  }, [charactersReady, backgroundReady, onReady]);

  return <GameViewportView controller={controller} layout="container" character={DAVID}
    characters={ADVENTURE_CHARACTERS} canPickupItems={false}
    canvasChildren={<Meter onTelemetry={onTelemetry} />}
    onSceneReady={ready} onBackgroundReady={bgReady} />;
}

/** The room with planes, in a runtime of its own without persistence. */
export default function PlanesScene(props: PlanesSceneProps) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    resetGameState();
    useSpeechStore.getState().dismiss();
    const scene = buildPlanesScene(PLANES_SETTINGS);
    const created = createGameRuntime({ scenes: [scene] });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the viewport only mounts with the runtime created
    setRuntime(created);
    return () => {
      created.dispose();
      resetGameState();
    };
  }, []);
  return runtime ? <PlanesViewport {...props} runtime={runtime} /> : null;
}
