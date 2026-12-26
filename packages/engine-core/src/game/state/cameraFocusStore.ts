import { create } from "./createStore";

import type { FocusRadii, GameScene } from "../types";

/** Radios del foco por capas, todos definidos (px a 1080p). */
export type ResolvedFocus = Required<FocusRadii>;

/** Animacion del foco en curso (`act.focus`), ligada a la escena en la que empezo. */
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

/** Ultimo cambio de foco pedido por un guion. Al cambiar de escena deja de aplicarse. */
export const useCameraFocusStore = create<CameraFocusStoreState>((set) => ({
  animation: null,
  setAnimation: (animation) => set({ animation }),
}));

export const getCameraFocusState = () => useCameraFocusStore.getState();

const clampRadius = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);

/** El foco que declara la escena (`camera.effects.focus`); sin foco, todo nitido. */
export function sceneFocus(scene: Pick<GameScene, "camera"> | undefined): ResolvedFocus {
  const focus = scene?.camera?.effects?.focus;
  return {
    background: clampRadius(focus?.background),
    foreground: clampRadius(focus?.foreground),
    sprites: clampRadius(focus?.sprites),
  };
}

/**
 * Radios en `nowMs` de una animacion: de `from` a `to` con suavizado (smoothstep) en
 * `durationMs`. Pura.
 */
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

/** Foco vigente: el de la animacion si es de esta escena; si no, el que declara la escena. Pura. */
export function currentFocus(
  scene: Pick<GameScene, "camera"> | undefined,
  sceneId: string,
  animation: CameraFocusAnimation | null,
  nowMs: number,
): ResolvedFocus {
  return animation && animation.sceneId === sceneId ? focusAt(animation, nowMs) : sceneFocus(scene);
}
