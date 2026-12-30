"use client";

import { useCallback, useEffect, useState } from "react";
import { createGameRuntime, resetGameState, useSpeechStore, useSceneStore, type GameRuntime, type GameVec3 } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { DAVID } from "../../../demo-content/characters/david";
import { INITIAL_SETTINGS, type ForegroundSettings } from "../../../lab-content/foreground/mine";
import { buildReviewScene, type ReviewScene } from "../../../lab-content/foreground/gallery";

type Props = { entry: ReviewScene; settings: ForegroundSettings; teleport: { position: GameVec3; revision: number } | null; onReady: () => void };
function Viewport({ runtime, entry, settings, teleport, onReady }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime });
  const [characters, setCharacters] = useState(false), [background, setBackground] = useState(false);
  const ready = useCallback(() => setCharacters(true), []), bgReady = useCallback(() => setBackground(true), []);
  useEffect(() => {
    const scene = toRuntimeScene(buildReviewScene(entry, settings));
    useSceneStore.setState((current) => ({ scene: { ...scene, playerSpawn: current.scene.playerSpawn } }));
  }, [entry, settings]);
  useEffect(() => {
    if (!teleport) return;
    useSceneStore.getState().setPlayerWalkingState(null);
    useSceneStore.setState((current) => ({ scene: { ...current.scene, playerSpawn: teleport.position } }));
    useSceneStore.getState().requestRespawn();
  }, [teleport]);
  useEffect(() => { if (characters && background) onReady(); }, [characters, background, onReady]);
  return <GameViewportView controller={controller} character={DAVID} layout="container" canPickupItems={false}
    onSceneReady={ready} onBackgroundReady={bgReady} />;
}

export default function ForegroundScene(props: Props) {
  const { entry } = props;
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    let active = true;
    resetGameState(); useSpeechStore.getState().dismiss();
    const scene = buildReviewScene(entry, INITIAL_SETTINGS), created = createGameRuntime({ scenes: [scene] });
    useSceneStore.getState().setScene(scene.id, toRuntimeScene(scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, [entry]);
  return runtime ? <Viewport {...props} runtime={runtime} /> : null;
}
