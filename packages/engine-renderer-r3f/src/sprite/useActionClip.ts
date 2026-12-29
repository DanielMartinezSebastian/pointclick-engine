import { useMemo } from "react";
import { getGameRuntime } from "@pointclick-engine/engine-core";
import { getSceneAnimationState, systemClock, useSceneAnimationStore } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import { toSpriteAnimation, type CharacterDefinition, type ResolvedSpriteAnimation } from "./character";

/**
 * Current action clip of a character (`act.animate(target, name)` with a clip of `CharacterDefinition.actions`): it returns it while it plays and, at
 * the end (frames / fps), marks the request as finished so that the script goes on. A name the character does not have is taken as finished.
 */
export function useActionClip(target: string, character: CharacterDefinition | undefined): ResolvedSpriteAnimation | null {
  const request = useSceneAnimationStore((s) => s.requests[target]);
  const clip = request && !request.done ? character?.actions?.[request.animation] : undefined;
  const resolved = useMemo(() => (clip ? { ...toSpriteAnimation(clip), loop: false } : null), [clip]);

  useEffect(() => {
    if (!request || request.done) return;
    if (!clip) {
      getSceneAnimationState().finish(target, request.seq);
      return;
    }
    const ms = (clip.frames.length * 1000) / Math.max(1, clip.fps);
    // The clock of the game: while paused, the clip and the script waiting for it stop at once.
    return (getGameRuntime()?.getClock() ?? systemClock).setTimeout(() => getSceneAnimationState().finish(target, request.seq), ms);
  }, [target, request, clip]);

  return resolved;
}
