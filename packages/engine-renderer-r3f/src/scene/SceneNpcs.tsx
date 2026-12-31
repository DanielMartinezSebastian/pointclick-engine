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

/** NPCs of the active scene whose `visibleWhen` holds; worked out again when the state changes. */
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
  /** NPCs to paint (usually `useVisibleNpcs()`). */
  npcs: readonly GameSceneNpc[];
  /** Characters available by `characterId`. */
  characters?: Record<string, CharacterDefinition>;
  /** Id of the NPC who is speaking now (see `resolveSpeakingNpcId`), or `null`. */
  speakingNpcId?: string | null;
  speechText?: string;
  speechTrigger?: number;
  speechCharsPerSecond?: number;
  onSpeechDismiss?: () => void;
  /** The bubble of the NPC does not close by itself. */
  speechPersistent?: boolean;
  /** The line of the bubble has been typed whole. */
  onSpeechTypingDone?: (trigger: number) => void;
  debug?: boolean;
  /** How many lights of the scene tint the sprites (only with `lighting`). */
  lightingQuality?: LightingQuality;
  /** The host's bubble; `SpeechBubble` by default. */
  speechBubble?: NpcSpriteProps["speechBubble"];
};

const noop = () => {};

/** Paints the sprites of the NPCs. Without NPCs it renders nothing. */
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
          // Written somewhere else (in the editor, while it goes on), it begins from there.
          key={`${npc.id} ${npc.position.join()} ${npc.facing ?? ""}`}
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
