"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { cond, createGameRuntime, resetGameState, useDialogStore, useSceneStore, useWorldStateStore, type GameRuntime, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { CAMERA_POSITION, readLightingFrame } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../../adventure-content";
import { adventureCharacter } from "../../../adventure-content/lighting";
import { flashlightHeld } from "../../../adventure-content/flashlight";
import { buildScene, initialDraft, type Draft, type Pixel } from "../../../lab-content/scene-tuner/model";

export type Pose = { x: number; z: number; offset: Pixel };
export const INITIAL_POSE: Pose = { x: 0, z: 0, offset: [0, 0] };
type Props = { source: GameSceneConfig; draft: Draft; quality: LightingQuality; poseRef: RefObject<Pose>; onReady: () => void; onError: (message: string) => void;
  torch: boolean; flags: Record<string, boolean> };

function Meter({ poseRef, quality }: { poseRef: RefObject<Pose>; quality: LightingQuality }) {
  const up = useRef(new Vector3());
  useFrame(({ camera }) => {
    up.current.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const position = useSceneStore.getState().playerPosition;
    const stage = document.querySelector('[data-testid="tuner-stage"]');
    stage?.setAttribute("data-lights", readLightingFrame(quality).lights.map((l) => l.id).join(","));
    // Mutable telemetry: the loop does not cause React renders.
    poseRef.current = { x: position[0], z: position[2], offset: [camera.position.x - CAMERA_POSITION[0],
      (camera.position.y - CAMERA_POSITION[1]) * up.current.y + (camera.position.z - CAMERA_POSITION[2]) * up.current.z] };
  });
  return null;
}
function Viewport({ runtime, ...props }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: props.source.id });
  const [characters, setCharacters] = useState(false), [background, setBackground] = useState(false);
  const ready = useCallback(() => setCharacters(true), []), bgReady = useCallback(() => setBackground(true), []);
  const onReady = props.onReady;
  useEffect(() => {
    const scene = buildScene(props.source, props.draft);
    useSceneStore.setState((current) => ({ scene: { ...current.scene, lighting: scene.lighting, depthScale: scene.depthScale, planes: scene.planes } }));
    const light = runtime.getPlayerLight();
    if (light) { for (const key of Object.keys(light)) delete (light as unknown as Record<string, unknown>)[key];
      Object.assign(light, structuredClone(props.draft.playerLight), { when: cond.flag("tuner.flashlight") }); }
  }, [props.source, props.draft, runtime]);
  useEffect(() => { useWorldStateStore.getState().setAll({ flags: { ...props.flags, "tuner.flashlight": props.torch }, visitedSceneIds: [] }); }, [props.flags, props.torch]);
  useEffect(() => { if (characters && background) onReady(); }, [characters, background, onReady]);
  return <GameViewportView controller={controller} layout="container" character={adventureCharacter(props.draft.characterSurface)} characters={ADVENTURE_CHARACTERS}
    spriteRuntimeProps={{ heldItem: { ...flashlightHeld, when: undefined, litWhen: cond.flag("tuner.flashlight") } }}
    canPickupItems={false} lightingQuality={props.quality} canvasChildren={<Meter poseRef={props.poseRef} quality={props.quality} />}
    onSceneReady={ready} onBackgroundReady={bgReady} />;
}
export default function TunerScene(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const { source, draft, onError } = props;
  useEffect(() => {
    let active = true;
    // The shared loader warns on the console when it fails, but has no onError. Loading ahead here lets the editor show the failure without changing
    // the engine.
    const images = [source.background, draft.lighting.dark, draft.lighting.emissive].filter((url): url is string => Boolean(url)).map((url) => {
      const image = new Image();
      image.onerror = () => { if (active) onError(`No se ha podido abrir la escena: no se pudo cargar ${url}`); };
      image.src = url;
      return image;
    });
    return () => { active = false; images.forEach((image) => { image.onerror = null; }); };
  }, [source.background, draft.lighting.dark, draft.lighting.emissive, onError]);
  useEffect(() => {
    let active = true;
    resetGameState(); useDialogStore.getState().dismiss();
    const scene = buildScene(props.source, initialDraft(props.source));
    const created = createGameRuntime({ scenes: [scene], items: adventureItems,
      playerLight: { ...structuredClone(props.draft.playerLight), when: cond.flag("tuner.flashlight") } });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
    // The flashlight of the draft is synced in Viewport; the runtime is only created again on changing scene.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.source]);
  return runtime ? <Viewport {...props} runtime={runtime} /> : null;
}
