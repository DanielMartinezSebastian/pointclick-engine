"use client";

import { useSceneAnimationStore } from "@pointclick-engine/engine-core/advanced";
import type { CharacterDefinition, CharacterModelProps } from "./character";

/** A 3D character with its current action. `target` is "player" or the id of the NPC. */
export function CharacterModel({ character, target, ...state }: { character: CharacterDefinition; target: string } & Omit<CharacterModelProps, "action">) {
  const action = useSceneAnimationStore((s) => { const request = s.requests[target]; return request && !request.done ? request.animation : null; });
  const Model = character.model!;
  return <Model {...state} action={action !== null && character.actions?.[action] ? action : null} />;
}
