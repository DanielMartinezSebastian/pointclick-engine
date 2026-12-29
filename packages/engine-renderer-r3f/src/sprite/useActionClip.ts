import { useMemo } from "react";
import { getGameRuntime } from "@pointclick-engine/engine-core";
import { getSceneAnimationState, systemClock, useSceneAnimationStore } from "@pointclick-engine/engine-core/advanced";
import { useEffect } from "../game";

import { toSpriteAnimation, type CharacterDefinition, type ResolvedSpriteAnimation } from "./character";

/**
 * Clip de acción en curso de un personaje (`act.animate(target, nombre)` con un clip de
 * `CharacterDefinition.actions`): lo devuelve mientras suena y, al acabar (fotogramas / fps), marca la
 * petición como terminada para que siga el guion. Un nombre que el personaje no tiene se da por terminado.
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
    // Reloj de la partida: en pausa, el clip y el guion que lo espera se detienen a la vez.
    return (getGameRuntime()?.getClock() ?? systemClock).setTimeout(() => getSceneAnimationState().finish(target, request.seq), ms);
  }, [target, request, clip]);

  return resolved;
}
