"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { createGameRuntime, resetGameState, toRuntimeScene, useDialogStore, useSceneStore, type GameRuntime, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { CAMERA_POSITION, GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../../adventure-content";
import { DAVID } from "../../../demo-content/characters/david";
import { buildScene, initialDraft, type Draft, type Pixel } from "../../../lab-content/scene-tuner/model";

export type Pose = { x: number; z: number; offset: Pixel };
export const INITIAL_POSE: Pose = { x: 0, z: 0, offset: [0, 0] };
type Props = { source: GameSceneConfig; draft: Draft; quality: LightingQuality; poseRef: RefObject<Pose>; onReady: () => void; onError: (message: string) => void };

function Meter({ poseRef }: { poseRef: RefObject<Pose> }) {
  const up = useRef(new Vector3());
  useFrame(({ camera }) => {
    up.current.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const position = useSceneStore.getState().playerPosition;
    // Telemetría mutable: el bucle no provoca renderizados de React.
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
    useSceneStore.setState((current) => ({ scene: { ...current.scene, lighting: scene.lighting, depthScale: scene.depthScale } }));
  }, [props.source, props.draft]);
  useEffect(() => { if (characters && background) onReady(); }, [characters, background, onReady]);
  return <GameViewportView controller={controller} layout="container" character={DAVID} characters={ADVENTURE_CHARACTERS}
    canPickupItems={false} lightingQuality={props.quality} canvasChildren={<Meter poseRef={props.poseRef} />}
    onSceneReady={ready} onBackgroundReady={bgReady} />;
}
export default function TunerScene(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const { source, draft, onError } = props;
  useEffect(() => {
    let active = true;
    // El loader compartido avisa por consola al fallar, pero no expone onError.
    // Esta precarga permite al editor mostrar el fallo sin modificar el motor.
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
    const created = createGameRuntime({ scenes: [scene], items: adventureItems });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, [props.source]);
  return runtime ? <Viewport {...props} runtime={runtime} /> : null;
}
