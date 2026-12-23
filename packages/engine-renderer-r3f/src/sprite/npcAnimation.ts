import type { GameSceneNpc } from "@pointclick-engine/engine-core";

import {
  speakingBaseFrames,
  toSpriteAnimation,
  type CharacterDefinition,
  type ResolvedSpriteAnimation,
} from "./character";
import { buildSpeakingAnimation } from "./speakingAnimation";

/**
 * Animacion de un NPC (puro):
 *  - hablando: el clip `speaking` variado (como el jugador); sin `speaking` usa los frames de `idle`.
 *  - en reposo: el primer frame del clip de `facing` (sin `facing`, el clip `idle`), en bucle; con
 *    `idleLoop` y sin `facing`, el clip `idle` entero.
 */
export function selectNpcAnimation(
  character: CharacterDefinition,
  facing: GameSceneNpc["facing"],
  speaking: boolean,
  speechTrigger: number,
  charsPerSecond: number,
): ResolvedSpriteAnimation {
  if (speaking) {
    // Con `speakingByDirection`, el clip de hablar de hacia donde mira.
    const directional = facing ? character.speakingByDirection?.[facing] : undefined;
    if (directional) return buildSpeakingAnimation(speechTrigger, charsPerSecond, directional.frames, toSpriteAnimation(directional));
    return buildSpeakingAnimation(speechTrigger, charsPerSecond, speakingBaseFrames(character), toSpriteAnimation(character.speaking ?? character.clips.idle));
  }
  if (character.idleLoop && !facing) return toSpriteAnimation({ ...character.clips.idle, loop: true });
  const clip = character.clips[facing ?? "idle"] ?? character.clips.idle;
  const still = toSpriteAnimation({ ...clip, frames: clip.frames.slice(0, 1), normalFrames: clip.normalFrames?.slice(0, 1), fps: 1, loop: true });
  return still;
}
