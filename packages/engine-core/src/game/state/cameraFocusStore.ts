import { create } from "./createStore";

import type { FocusRadii, GameScene } from "../types";

/** Radii of the layered focus, all of them defined (px at 1080p). */
export type ResolvedFocus = Required<FocusRadii>;

/** Focus animation under way (`act.focus`), tied to the scene where it started. */
export interface CameraFocusAnimation {
  sceneId: string;
  from: ResolvedFocus;
  to: ResolvedFocus;
  startMs: number;
  durationMs: number;
}

export type CameraFocusStoreState = {
  animation: CameraFocusAnimation | null;
  setAnimation: (animation: CameraFocusAnimation | null) => void;
};

/** Last change of focus asked for by a script. It no longer applies after changing scene. */
export const useCameraFocusStore = create<CameraFocusStoreState>((set) => ({
  animation: null,
  setAnimation: (animation) => set({ animation }),
}));

export const getCameraFocusState = () => useCameraFocusStore.getState();

const clampRadius = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);

/** The focus the scene declares (`camera.effects.focus`); without one, everything is sharp. */
export function sceneFocus(scene: Pick<GameScene, "camera"> | undefined): ResolvedFocus {
  const focus = scene?.camera?.effects?.focus;
  return {
    background: clampRadius(focus?.background),
    foreground: clampRadius(focus?.foreground),
    sprites: clampRadius(focus?.sprites),
  };
}

/** Radii of an animation at `nowMs`: from `from` to `to`, smoothed (smoothstep), in `durationMs`. Pure. */
export function focusAt(animation: CameraFocusAnimation, nowMs: number): ResolvedFocus {
  const raw = animation.durationMs > 0 ? (nowMs - animation.startMs) / animation.durationMs : 1;
  const t = Math.min(1, Math.max(0, raw));
  const s = t * t * (3 - 2 * t);
  const mix = (a: number, b: number) => a + (b - a) * s;
  return {
    background: mix(animation.from.background, animation.to.background),
    foreground: mix(animation.from.foreground, animation.to.foreground),
    sprites: mix(animation.from.sprites, animation.to.sprites),
  };
}

/** Current focus: that of the animation if it belongs to this scene; if not, the one the scene declares. Pure. */
export function currentFocus(
  scene: Pick<GameScene, "camera"> | undefined,
  sceneId: string,
  animation: CameraFocusAnimation | null,
  nowMs: number,
): ResolvedFocus {
  return animation && animation.sceneId === sceneId ? focusAt(animation, nowMs) : sceneFocus(scene);
}
