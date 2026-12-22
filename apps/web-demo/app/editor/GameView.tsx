"use client";

import { Suspense, useEffect, useState } from "react";
import {
  createGameRuntime, resetGameState, toRuntimeScene, useDialogStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore,
  type GameRuntime, type GameSceneConfig,
} from "@pointclick-engine/engine-core";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../adventure-content";
import { adventureCharacter } from "../../adventure-content/lighting";

type Props = { scene: GameSceneConfig; flags: Record<string, boolean>; quality: LightingQuality };

/** Lo que se ve cambia con el documento sin recrear el juego: escena, ítems colocados y flags. */
function Live({ runtime, scene, flags, quality }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: scene.id });
  useEffect(() => {
    useSceneStore.setState({ scene: toRuntimeScene(scene) });
    usePlacedItemsStateStore.getState().setItems((scene.initialItems ?? []).map((e) => ({ ...e.item, sceneId: scene.id })));
  }, [scene]);
  useEffect(() => {
    useWorldStateStore.getState().setAll({ flags, visitedSceneIds: [] });
  }, [flags]);
  return (
    <GameViewportView controller={controller} layout="container" character={adventureCharacter()} characters={ADVENTURE_CHARACTERS}
      canPickupItems={false} lightingQuality={quality} />
  );
}

/**
 * La vista de juego del editor (21.08): la escena editada pintada por el motor, con su luz, planos y sombras, como
 * en `/adventure`. El juego no recibe clics: encima van los marcadores (`Markers`).
 */
export function GameView(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const sceneId = props.scene.id;
  useEffect(() => {
    let active = true;
    resetGameState();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ scenes: [props.scene], items: adventureItems, validate: false });
    useSceneStore.getState().setScene(sceneId, toRuntimeScene(props.scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
    // El juego solo se recrea al cambiar de escena; los cambios del documento los aplica `Live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId]);
  // Su propio Suspense: el canvas se suspende al cargar (física, texturas) y, sin él, la suspensión llegaría al
  // del editor, que lo ocultaría y lo volvería a montar sobre el mismo <canvas>: el contexto WebGL se pierde.
  return runtime ? <Suspense fallback={null}><Live {...props} runtime={runtime} /></Suspense> : null;
}
