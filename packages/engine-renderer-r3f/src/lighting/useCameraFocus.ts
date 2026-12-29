"use client";

import { getSceneState, useSceneStore, type ResolvedFocus } from "@pointclick-engine/engine-core";
import { currentFocus, useCameraFocusStore } from "@pointclick-engine/engine-core/advanced";

/**
 * Whether the scene uses the layered focus: it declares it in `camera.effects.focus`, or a script has changed it there (`act.focus`). Without focus,
 * the layers do not go through the blur shader.
 */
export function useFocusActive(): boolean {
  const declared = useSceneStore((s) => s.scene.camera?.effects?.focus !== undefined);
  const sceneId = useSceneStore((s) => s.sceneId);
  const animatedHere = useCameraFocusStore((s) => s.animation?.sceneId === sceneId);
  return declared || animatedHere;
}

/**
 * Radii of the focus now (to read on every frame). The animation of `act.focus` is interpolated with the system clock, the one the runtime starts it
 * with by default.
 */
export function readFocus(nowMs = Date.now()): ResolvedFocus {
  const { scene, sceneId } = getSceneState();
  return currentFocus(scene, sceneId, useCameraFocusStore.getState().animation, nowMs);
}
