import type { GameSceneNpc } from "@pointclick-engine/engine-core";

import {
  speakingBaseFrames,
  toSpriteAnimation,
  type CharacterDefinition,
  type ResolvedSpriteAnimation,
} from "./character";
import { buildSpeakingAnimation } from "./speakingAnimation";

/**
 * Animation of an NPC (pure):
 * - talking: the clip `speaking`, varied (like the player's); without `speaking`, the frames of `idle`.
 * - at rest: the first frame of the clip of `facing` (without `facing`, the clip `idle`), looped; with `idleLoop` and without `facing`, the whole
 *   `idle` clip.
 */
export function selectNpcAnimation(
  character: CharacterDefinition,
  facing: GameSceneNpc["facing"],
  speaking: boolean,
  speechTrigger: number,
  charsPerSecond: number,
): ResolvedSpriteAnimation {
  if (speaking) {
    // With `speakingByDirection`, the talking clip of the way they look.
    const directional = facing ? character.speakingByDirection?.[facing] : undefined;
    if (directional) return buildSpeakingAnimation(speechTrigger, charsPerSecond, directional.frames, toSpriteAnimation(directional));
    return buildSpeakingAnimation(speechTrigger, charsPerSecond, speakingBaseFrames(character), toSpriteAnimation(character.speaking ?? character.clips.idle));
  }
  if (character.idleLoop && !facing) return toSpriteAnimation({ ...character.clips.idle, loop: true });
  const clip = character.clips[facing ?? "idle"] ?? character.clips.idle;
  const still = toSpriteAnimation({ ...clip, frames: clip.frames.slice(0, 1), normalFrames: clip.normalFrames?.slice(0, 1), fps: 1, loop: true });
  return still;
}
