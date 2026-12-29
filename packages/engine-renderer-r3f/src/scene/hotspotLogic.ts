import {
  getVerbState,
  type ConditionContext,
  type GameSceneHotspot,
  type GameVerb,
  type Verb,
} from "@pointclick-engine/engine-core";
import { getAvailableVerbs, isHotspotVisible } from "@pointclick-engine/engine-core/advanced";

type Vec3 = readonly [number, number, number];

/** Hotspots whose `visibleWhen` holds in `ctx`. Pure. */
export function filterVisibleHotspots(
  hotspots: readonly GameSceneHotspot[] | undefined,
  ctx: ConditionContext,
): GameSceneHotspot[] {
  return (hotspots ?? []).filter((h) => isHotspotVisible(h, ctx));
}

/** What to do on a click: run a verb, or open the menu if there are several. */
export type HotspotClickPlan =
  | { kind: "verb"; verb: Verb }
  | { kind: "menu"; verbs: Verb[] };

/**
 * With a single verb that applies (or none) it runs directly; without verbs, `look` is asked for (or the last one of the game, if it does not have
 * it), and the core answers with `hotspot:noAction` (a generic phrase). With several, a menu.
 */
export function planHotspotClick(hotspot: GameSceneHotspot, ctx: ConditionContext): HotspotClickPlan {
  const verbs = getAvailableVerbs(hotspot, ctx);
  if (verbs.length > 1) return { kind: "menu", verbs };
  const { verbs: known } = getVerbState();
  return { kind: "verb", verb: verbs[0] ?? (known.some(({ id }) => id === "look") ? "look" : known.at(-1)?.id ?? "look") };
}

/** Labels of the verbs of the game, already translated with `t` (their `label`, or the engine's key, which the host can override). */
export function buildVerbLabels(t: (key: string) => string, verbs: readonly GameVerb[] = getVerbState().verbs): Record<string, string> {
  return Object.fromEntries(verbs.map(({ id, label }) => [id, t(label ?? `engine.verb.${id}`)]));
}

/** Volume a drop target uses to notice the drop (a box of 2.2 x halfSize). */
export const DROP_HIT_SCALE = 1.1;

export type VolumeLike = { position: Vec3; halfSize: Vec3; rotationY?: number };

/** true if `point` falls inside the box of the volume (turned in Y), with `scale` over `halfSize`. */
export function pointInVolume(point: Vec3, volume: VolumeLike, scale = DROP_HIT_SCALE): boolean {
  const dx = point[0] - volume.position[0];
  const dy = point[1] - volume.position[1];
  const dz = point[2] - volume.position[2];
  const a = volume.rotationY ?? 0;
  const lx = dx * Math.cos(a) - dz * Math.sin(a);
  const lz = dx * Math.sin(a) + dz * Math.cos(a);
  return (
    Math.abs(lx) <= volume.halfSize[0] * scale &&
    Math.abs(dy) <= volume.halfSize[1] * scale &&
    Math.abs(lz) <= volume.halfSize[2] * scale
  );
}

/** When an item is dropped where both are: if the point falls on a target of `SceneDropTargets`, the target wins; if not, it is the hotspot's. */
export function resolveDropOwner(point: Vec3, dropTargets: readonly VolumeLike[]): "target" | "hotspot" {
  return dropTargets.some((t) => pointInVolume(point, t)) ? "target" : "hotspot";
}

/**
 * With `hotspotPick: "listOrder"`: is there a hotspot under the pointer, earlier in the list? Then the one at `index` gives the click up. `hits` are
 * the intersections of the ray; each hotspot volume carries its position in `userData`.
 */
export function yieldsToEarlierHotspot(hits: readonly { object: { userData: Record<string, unknown> } }[], index: number): boolean {
  return hits.some(({ object }) => typeof object.userData.hotspotIndex === "number" && object.userData.hotspotIndex < index);
}

/** Places a menu of `size` next to `pos` without leaving the window. */
export function clampMenuPosition(
  pos: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8,
): { x: number; y: number } {
  const clamp = (v: number, max: number) => Math.max(margin, Math.min(v, max - margin));
  return {
    x: clamp(pos.x, viewport.width - size.width),
    y: clamp(pos.y, viewport.height - size.height),
  };
}
