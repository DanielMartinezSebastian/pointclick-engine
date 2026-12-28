"use client";

import { getSceneState, useSceneStore, type ResolvedFocus } from "@pointclick-engine/engine-core";
import { currentFocus, useCameraFocusStore } from "@pointclick-engine/engine-core/advanced";

/**
 * Si la escena usa el foco por capas: lo declara en `camera.effects.focus` o un guion lo ha
 * cambiado (`act.focus`) en ella. Sin foco, las capas no pasan por el shader del desenfoque.
 */
export function useFocusActive(): boolean {
  const declared = useSceneStore((s) => s.scene.camera?.effects?.focus !== undefined);
  const sceneId = useSceneStore((s) => s.sceneId);
  const animatedHere = useCameraFocusStore((s) => s.animation?.sceneId === sceneId);
  return declared || animatedHere;
}

/**
 * Radios del foco ahora (para leer cada frame). La animacion de `act.focus` se interpola con el
 * reloj del sistema, el mismo que usa por defecto el runtime para empezarla.
 */
export function readFocus(nowMs = Date.now()): ResolvedFocus {
  const { scene, sceneId } = getSceneState();
  return currentFocus(scene, sceneId, useCameraFocusStore.getState().animation, nowMs);
}
