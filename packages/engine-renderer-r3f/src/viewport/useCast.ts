import { useMemo } from "react";
import { usePartyStore, useSceneStore } from "@pointclick-engine/engine-core";
import { useCharacterStore } from "@pointclick-engine/engine-core/advanced";
import type { CharacterDefinition } from "../sprite/character";
import { solidCharacter } from "../sprite/SolidCharacter";

export interface Cast {
  /** Those of the viewport and, before them, those of the content. */
  characters: Record<string, CharacterDefinition> | undefined;
  /** Who is played. */
  character: CharacterDefinition;
  /** Somebody of the content is in the room: they need its light. */
  solid: boolean;
}
export function useCast(host: CharacterDefinition, others: Record<string, CharacterDefinition> | undefined): Cast {
  const own = useCharacterStore((s) => s.characters), playing = usePartyStore((s) => s.active), npcs = useSceneStore((s) => s.scene.npcs);
  const characters = useMemo(() => { const list = Object.values(own); return list.length ? { ...others, ...Object.fromEntries(list.map((one) => [one.id, solidCharacter(one)])) } : others; }, [own, others]);
  // With several playable characters, the one being played (`act.playAs`).
  const asked = playing ?? Object.values(own).find(({ lead }) => lead)?.id, character = (asked !== undefined && characters?.[asked]) || host;
  return { characters, character, solid: (own[character.id] !== undefined && characters?.[character.id] === character) || (npcs ?? []).some(({ characterId }) => own[characterId] !== undefined) };
}
