import { evaluateCondition, type ConditionContext, type SceneOverlay } from "@pointclick-engine/engine-core";

/** Capas cuyo `when` se cumple en `ctx` (sin `when`, siempre), en el orden del array. Puro. */
export function filterVisibleOverlays(
  overlays: readonly SceneOverlay[] | undefined,
  ctx: ConditionContext,
): SceneOverlay[] {
  return (overlays ?? []).filter((overlay) => evaluateCondition(overlay.when, ctx));
}

/** Orden de pintado de la capa `index`: justo encima del fondo (-100) y debajo de todo lo demas (>= 0). */
export function overlayRenderOrder(index: number): number {
  return -99 + index / 1000;
}
