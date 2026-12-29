"use client";

// The scene in the real engine: its planes, its floor and its lamps, with someone who walks where they are told.
import { useEffect, useMemo, useState } from "react";
import { createGameRuntime, getSceneState, resetGameState, useSceneStore, type GameContent, type GameRuntime } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { sceneOf } from "./sceneKit";
import type { Playing } from "./useStage";

function Viewport({ runtime, playing, zoom }: { runtime: GameRuntime; playing: Playing; zoom: number }) {
  const { data, character } = playing, controller = useGameViewportController({ runtime, initialSceneId: data.id }), [x, , z] = useSceneStore((s) => s.playerPosition);
  return <div data-testid="played-scene" data-player={`${x.toFixed(1)},${z.toFixed(1)}`} style={{ width: data.width * zoom, height: data.height * zoom, position: "relative" }}>
    <GameViewportView controller={controller} layout="container" dpr={1 / zoom} character={character} curtainColor="#21394b" />
  </div>;
}

export default function PlayScene({ playing, zoom }: { playing: Playing; zoom: number }) {
  const content = useMemo<GameContent>(() => ({ items: [], scenes: [sceneOf(playing.data, (file) => playing.files[file]!)] }), [playing]), [runtime, setRuntime] = useState<GameRuntime | null>(null);
  useEffect(() => {
    resetGameState(); const created = createGameRuntime(content), scene = content.scenes![0]!; if (getSceneState().sceneId) getSceneState().setScene(scene.id, toRuntimeScene(scene));
    let active = true; queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); setRuntime(null); resetGameState(); };
  }, [content]);
  return runtime ? <Viewport runtime={runtime} playing={playing} zoom={zoom} /> : null;
}
