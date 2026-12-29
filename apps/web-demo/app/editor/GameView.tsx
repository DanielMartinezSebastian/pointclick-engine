"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import {
  cond,
  createGameRuntime,
  resetGameState,
  useDialogStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type GameRuntime,
  type GameSceneConfig,
  type PlayerLight,
} from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS, adventureItems } from "../../adventure-content";
import { flashlightHeld } from "../../adventure-content/flashlight";
import { adventureCharacter, type CharacterSurface } from "../../adventure-content/lighting";
import { ADVENTURE_RUNTIME_CONFIG, ADVENTURE_VIEWPORT_OPTIONS, registerAdventureDictionaries } from "../adventure/adventureRuntime";

/** The editor's flashlight: switched on with the button of the bar, not with the state of the game. */
const TORCH_FLAG = "editor.flashlight";
const TORCH = cond.flag(TORCH_FLAG);

type Props = {
  scene: GameSceneConfig;
  flags: Record<string, boolean>;
  quality: LightingQuality;
  /** The settings of the flashlight (layout/game.json), without its condition. */
  playerLight: Omit<PlayerLight, "when">;
  surface: CharacterSurface;
  torch: boolean;
  /**
   * Play mode: the whole adventure with this scene just as it is in the editor, with texts, verbs, dialogues and items. Without saving. On leaving,
   * the view is created again.
   */
  play?: boolean;
};

const torchLight = (light: Props["playerLight"]): PlayerLight => ({ ...structuredClone(light), when: TORCH });

/** What is seen changes with the document without creating the game again: scene, items, flags, flashlight and surface. */
function Live({ runtime, scene, flags, quality, playerLight, surface, torch, play = false }: Props & { runtime: GameRuntime }) {
  const controller = useGameViewportController(play
    ? { runtime, initialSceneId: scene.id, getPhrase: ADVENTURE_VIEWPORT_OPTIONS.getPhrase }
    : { runtime, initialSceneId: scene.id });
  useEffect(() => {
    useSceneStore.setState({ scene: toRuntimeScene(scene) });
    usePlacedItemsStateStore.getState().setItems((scene.initialItems ?? []).map((e) => ({ ...e.item, sceneId: scene.id })));
  }, [scene]);
  useEffect(() => {
    useWorldStateStore.getState().setAll({ flags: { ...flags, [TORCH_FLAG]: torch }, visitedSceneIds: [] });
  }, [flags, torch]);
  // The player's light is an object of the runtime that the renderer reads on every frame: it is changed in place.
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
      canPickupItems={play} lightingQuality={quality} />
  );
}

/**
 * The game view of the editor: the edited scene painted by the engine, with its light, planes, shadows and the flashlight, as in `/adventure`. The
 * game takes no clicks: the markers go on top (`Markers`).
 */
export function GameView(props: Props) {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const sceneId = props.scene.id;
  useEffect(() => {
    let active = true;
    resetGameState();
    useDialogStore.getState().dismiss();
    const created = props.play
      ? (registerAdventureDictionaries(), createGameRuntime({
        ...ADVENTURE_RUNTIME_CONFIG,
        // Every scene, to be able to go out through the doors; this one, just as it is in the editor. Without storage.
        scenes: (ADVENTURE_RUNTIME_CONFIG.scenes ?? []).map((s) => (s.id === sceneId ? props.scene : s)),
        storage: undefined, validate: false, playerLight: torchLight(props.playerLight),
      }))
      : createGameRuntime({ scenes: [props.scene], items: adventureItems, validate: false, playerLight: torchLight(props.playerLight) });
    useSceneStore.getState().setScene(sceneId, toRuntimeScene(props.scene));
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
    // The game is only created again on changing scene; `Live` applies the changes of the document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId, props.play]);
  // A Suspense of its own: the canvas suspends while loading (physics, textures) and, without it, the suspension would reach that of the editor,
  // which would hide it and mount it again on the same <canvas>: the WebGL context is lost.
  return runtime ? <Suspense fallback={null}><Live key={props.play ? "play" : "edit"} {...props} runtime={runtime} /></Suspense> : null;
}
