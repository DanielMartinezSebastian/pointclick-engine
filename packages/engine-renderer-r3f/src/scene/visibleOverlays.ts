import { evaluateCondition, type ConditionContext, type SceneOverlay } from "@pointclick-engine/engine-core";

/** Layers whose `when` holds in `ctx` (without `when`, always), in the order of the array. Pure. */
export function filterVisibleOverlays(
  overlays: readonly SceneOverlay[] | undefined,
  ctx: ConditionContext,
): SceneOverlay[] {
  return (overlays ?? []).filter((overlay) => evaluateCondition(overlay.when, ctx));
}

/** Painting order of the layer `index`: right above the background (-100) and below everything else (>= 0). */
export function overlayRenderOrder(index: number): number {
  return -99 + index / 1000;
}
