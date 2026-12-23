"use client";

import { Suspense, useMemo } from "react";
import {
  useInventoryStateStore,
  usePlacedItemsStateStore,
  useSceneStore,
  useWorldStateStore,
  type GameSceneNpc,
} from "@pointclick-engine/engine-core";

import type { CharacterDefinition } from "../sprite/character";
import type { LightingQuality } from "../lighting/backgroundLights";
import { NpcSprite, type NpcSpriteProps } from "../sprite/NpcSprite";
import { filterVisibleNpcs } from "./visibleNpcs";

const NO_NPCS: GameSceneNpc[] = [];

/** NPCs de la escena activa cuyo `visibleWhen` se cumple; se recalcula al cambiar el estado. */
export function useVisibleNpcs(): GameSceneNpc[] {
  const npcs = useSceneStore((s) => s.scene.npcs);
  const sceneId = useSceneStore((s) => s.sceneId);
  const flags = useWorldStateStore((s) => s.flags);
  const visitedSceneIds = useWorldStateStore((s) => s.visitedSceneIds);
  const inventory = useInventoryStateStore((s) => s.slots);
  const placedItems = usePlacedItemsStateStore((s) => s.items);
  return useMemo(
    () =>
      npcs?.length
        ? filterVisibleNpcs(npcs, { flags, inventory, placedItems, sceneId, visitedSceneIds })
        : NO_NPCS,
    [npcs, flags, inventory, placedItems, sceneId, visitedSceneIds],
  );
}

export type SceneNpcsProps = {
  /** NPCs a pintar (normalmente `useVisibleNpcs()`). */
  npcs: readonly GameSceneNpc[];
  /** Personajes disponibles por `characterId`. */
  characters?: Record<string, CharacterDefinition>;
  /** Id del NPC que habla ahora (ver `resolveSpeakingNpcId`), o `null`. */
  speakingNpcId?: string | null;
  speechText?: string;
  speechTrigger?: number;
  speechCharsPerSecond?: number;
  onSpeechDismiss?: () => void;
  /** El bocadillo del NPC no se cierra solo. */
  speechPersistent?: boolean;
  /** La linea del bocadillo termino de escribirse. */
  onSpeechTypingDone?: (trigger: number) => void;
  debug?: boolean;
  /** Cuantas luces de la escena tiñen los sprites (solo con `lighting`). */
  lightingQuality?: LightingQuality;
  /** Bocadillo del host; por defecto, `SpeechBubble`. */
  speechBubble?: NpcSpriteProps["speechBubble"];
};

const noop = () => {};

/** Pinta los sprites de los NPCs. Sin NPCs no renderiza nada. */
export function SceneNpcs({
  npcs,
  characters,
  speakingNpcId = null,
  speechText = "",
  speechTrigger = 0,
  speechCharsPerSecond = 28,
  onSpeechDismiss = noop,
  speechPersistent,
  onSpeechTypingDone,
  debug = false,
  lightingQuality,
  speechBubble,
}: SceneNpcsProps) {
  if (npcs.length === 0) return null;
  return (
    <Suspense fallback={null}>
      {npcs.map((npc) => (
        <NpcSprite
          key={npc.id}
          npc={npc}
          character={characters?.[npc.characterId]}
          debug={debug}
          lightingQuality={lightingQuality}
          speechBubble={speechBubble}
          speech={
            npc.id === speakingNpcId
              ? { text: speechText, trigger: speechTrigger, charsPerSecond: speechCharsPerSecond, onDismiss: onSpeechDismiss, persistent: speechPersistent, onTypingDone: onSpeechTypingDone }
              : undefined
          }
        />
      ))}
    </Suspense>
  );
}
