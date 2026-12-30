"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { createGameRuntime, resetGameState, useSpeechStore, useSceneStore, type GameRuntime, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { CAMERA_POSITION } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CHARACTERS } from "../../../adventure-content";
import { DAVID } from "../../../demo-content/characters/david";
import { buildScene, type Draft, type Preview } from "../../../lab-content/exterior/model";

type Props = { source: GameSceneConfig; draft: Draft; preview: Preview; camera: number; quality: LightingQuality; onReady: () => void; onCamera: (x: number) => void };
function Meter({ onCamera }: { onCamera: (x: number) => void }) {
  const elapsed = useRef(0);
  useFrame(({ camera }, dt) => { elapsed.current += dt; if (elapsed.current > .15) { onCamera(camera.position.x - CAMERA_POSITION[0]); elapsed.current = 0; } });
  return null;
}
function Viewport({ runtime, ...props }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: props.source.id });
  const [characters, setCharacters] = useState(false), [background, setBackground] = useState(false);
  const ready = useCallback(() => setCharacters(true), []), bgReady = useCallback(() => setBackground(true), []);
  useEffect(() => {
    const scene = buildScene(props.source, props.draft, props.preview);
    useSceneStore.setState((current) => ({ scene: { ...current.scene, atmosphere: scene.atmosphere, lighting: scene.lighting, planes: scene.planes } }));
  }, [props.source, props.draft, props.preview]);
  useEffect(() => {
    const state = useSceneStore.getState(), center = (props.source.ground.minX + props.source.ground.maxX) / 2;
    // It follows David with the native camera: it keeps the engine's real parallax.
    state.setPlayerWalkingState(null);
    useSceneStore.setState({ playerPosition: [center + props.camera * (props.source.camera?.follow?.x ?? 0), props.source.playerSpawn[1], props.source.playerSpawn[2]] });
  }, [props.camera, props.source]);
  const onReady = props.onReady;
  useEffect(() => { if (characters && background) onReady(); }, [characters, background, onReady]);
  return <GameViewportView controller={controller} layout="container" character={DAVID} characters={ADVENTURE_CHARACTERS} canPickupItems={false}
    lightingQuality={props.quality} canvasChildren={<Meter onCamera={props.onCamera} />} onSceneReady={ready} onBackgroundReady={bgReady} />;
}
export default function ExteriorScene(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    let active = true;
    resetGameState(); useSpeechStore.getState().dismiss();
    const scene = buildScene(props.source, props.draft, props.preview);
    const created = createGameRuntime({ scenes: [scene] });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
    // There is one runtime per scene; the viewport applies the settings live.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.source]);
  return runtime ? <Viewport {...props} runtime={runtime} /> : null;
}
