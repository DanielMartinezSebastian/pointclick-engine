"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import {
  cond, createGameRuntime, resetGameState, toRuntimeScene, useDialogStore, usePlacedItemsStateStore, useSceneStore, useWorldStateStore,
  type GameRuntime, type GameSceneConfig, type PlayerLight,
} from "@pointclick-engine/engine-core";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../adventure-content";
import { flashlightHeld } from "../../adventure-content/flashlight";
import { adventureCharacter, type CharacterSurface } from "../../adventure-content/lighting";

/** La linterna del editor: encendida con el botón de la barra, no con el estado de la partida. */
const TORCH_FLAG = "editor.flashlight";
const TORCH = cond.flag(TORCH_FLAG);

type Props = {
  scene: GameSceneConfig;
  flags: Record<string, boolean>;
  quality: LightingQuality;
  /** Los ajustes de la linterna (layout/game.json), sin su condición. */
  playerLight: Omit<PlayerLight, "when">;
  surface: CharacterSurface;
  torch: boolean;
};

const torchLight = (light: Props["playerLight"]): PlayerLight => ({ ...structuredClone(light), when: TORCH });

/** Lo que se ve cambia con el documento sin recrear el juego: escena, ítems, flags, linterna y superficie. */
function Live({ runtime, scene, flags, quality, playerLight, surface, torch }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: scene.id });
  useEffect(() => {
    useSceneStore.setState({ scene: toRuntimeScene(scene) });
    usePlacedItemsStateStore.getState().setItems((scene.initialItems ?? []).map((e) => ({ ...e.item, sceneId: scene.id })));
  }, [scene]);
  useEffect(() => {
    useWorldStateStore.getState().setAll({ flags: { ...flags, [TORCH_FLAG]: torch }, visitedSceneIds: [] });
  }, [flags, torch]);
  // La luz del jugador es un objeto del runtime que el renderer lee cada frame: se cambia en su sitio.
  useEffect(() => {
    const light = runtime.getPlayerLight();
    if (!light) return;
    for (const key of Object.keys(light)) delete (light as unknown as Record<string, unknown>)[key];
    Object.assign(light, torchLight(playerLight));
  }, [runtime, playerLight]);
  const character = useMemo(() => adventureCharacter(surface), [surface]);
  return (
    <GameViewportView controller={controller} layout="container" character={character} characters={ADVENTURE_CHARACTERS}
      spriteRuntimeProps={{ heldItem: { ...flashlightHeld, when: TORCH, litWhen: TORCH } }}
      canPickupItems={false} lightingQuality={quality} />
  );
}

/**
 * La vista de juego del editor (21.08): la escena editada pintada por el motor, con su luz, planos, sombras y la
 * linterna, como en `/adventure`. El juego no recibe clics: encima van los marcadores (`Markers`).
 */
export function GameView(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const sceneId = props.scene.id;
  useEffect(() => {
    let active = true;
    resetGameState();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ scenes: [props.scene], items: adventureItems, validate: false, playerLight: torchLight(props.playerLight) });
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
