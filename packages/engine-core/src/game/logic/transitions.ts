import type {
  GameVec3,
  DialogKey,
  GameSceneTransitionOnCollision,
  GameSceneTransitionOnItemDrop,
  GameSceneTransitionOnItemConsume,
  GameSceneTransitionOnItemInteraction,
} from "../types";

export function sceneTransitionOnCollision(opts: {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  spawnPosition?: GameVec3;
  targetPosition?: GameVec3;
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
}): GameSceneTransitionOnCollision {
  return { kind: "collision", ...opts };
}

export function sceneTransitionOnItemDrop(opts: {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  spawnPosition?: GameVec3;
  targetPosition?: GameVec3;
  requiresItemId?: string;
  consumeItem?: boolean;
  hintDialogKeys?: { empty?: DialogKey; occupied?: DialogKey };
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
}): GameSceneTransitionOnItemDrop {
  return { kind: "item-drop", ...opts };
}

export function sceneTransitionOnItemConsume(opts: {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  spawnPosition?: GameVec3;
  targetPosition?: GameVec3;
  requiresItemId: string;
  preConsumptionDialogKey?: DialogKey;
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
}): GameSceneTransitionOnItemConsume {
  return { kind: "item-consume", ...opts };
}

export function sceneTransitionOnItemInteraction(opts: {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  spawnPosition?: GameVec3;
  targetPosition?: GameVec3;
  requiresItemId: string;
  requiresInteractionId?: string;
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
}): GameSceneTransitionOnItemInteraction {
  return { kind: "item-interaction", ...opts };
}

/**
 * Si el paso del jugador de `from` a `to` (x, z en el suelo) toca la zona de una salida (centro y semiextensiones
 * en x, z). Se comprueba el segmento entero, no solo el punto final: con pocos fotogramas por segundo el jugador
 * avanza más que el fondo de la zona en un fotograma y la atravesaría sin pisarla. Así la salida no depende de los
 * fps. Pura (recorte de Liang-Barsky).
 */
export function stepTouchesZone(
  from: readonly [number, number],
  to: readonly [number, number],
  center: readonly [number, number],
  half: readonly [number, number],
): boolean {
  const [x0, z0] = [from[0] - center[0], from[1] - center[1]];
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  let t0 = 0, t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  return clip(-dx, x0 + half[0]) && clip(dx, half[0] - x0) && clip(-dz, z0 + half[1]) && clip(dz, half[1] - z0);
}
