import type { FocusRadii, GameVec2, SceneCameraFollow, ScenePlane, SceneSprite } from "../types";
import { evaluateCondition, type ConditionContext } from "../narrative/conditions";

/** Smallest depth of a plane: at -1 it would not move on the screen (it would be at infinity). */
export const PLANE_MIN_DEPTH = -0.95;
/** Automatic blur per unit of `depth`, in px at 1080p, with layered focus on. */
export const PLANE_FOCUS_PER_DEPTH = 6;
/** Default smoothing of the camera following, in seconds. */
export const DEFAULT_FOLLOW_SMOOTHING = 0.35;

/** Planes whose `when` holds in `ctx` (without `when`, always), in the order of the array. */
export function visiblePlanes(planes: readonly ScenePlane[] | undefined, ctx: ConditionContext): ScenePlane[] {
  return (planes ?? []).filter((plane) => evaluateCondition(plane.when, ctx));
}

/** Scene sprites whose `when` holds in `ctx` (without `when`, always), in the order of the array. */
export function visibleSprites(sprites: readonly SceneSprite[] | undefined, ctx: ConditionContext): SceneSprite[] {
  return (sprites ?? []).filter((sprite) => evaluateCondition(sprite.when, ctx));
}

/**
 * Offset of a plane relative to the background, in units of the view (right, up), when the camera has moved `cameraOffset` (same units). The
 * background (depth 0) moves like the world; a plane also shifts:
 *
 * d     = max(depth, PLANE_MIN_DEPTH)
 * shift = (-cameraOffset.x * d, -cameraOffset.y * d)
 *
 * On the screen, the plane moves `1 + d` times what the background does: one behind (d < 0) less and one in front (d > 0) more. It is the parallax of
 * an orthographic camera that slides (ADR-0014). Whatever belongs to a plane (hotspots, zones, items) shifts with it.
 */
export function planeParallaxShift(depth: number, cameraOffset: GameVec2): GameVec2 {
  const d = Math.max(PLANE_MIN_DEPTH, depth);
  return [-cameraOffset[0] * d || 0, -cameraOffset[1] * d || 0];
}

/**
 * Whether the plane covers a character or item with its feet at `feetZ`: with `baseZ`, when it is behind the floor line of the plane (feetZ < baseZ);
 * without `baseZ`, when the plane is in front of the background (depth > 0).
 */
export function planeOccludes(plane: ScenePlane, feetZ: number): boolean {
  return plane.baseZ !== undefined ? feetZ < plane.baseZ : plane.depth > 0;
}

/**
 * Painting key on the same axis as the z of the feet (from far to near): `baseZ`; without it, -∞ behind the background (depth <= 0) and +∞ in front.
 * An actor with its feet at z is painted after the planes with key <= z, and before the others (`planeOccludes`).
 */
export function planePaintKey(plane: ScenePlane): number {
  if (plane.baseZ !== undefined) return plane.baseZ;
  return plane.depth > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
}

/**
 * Blur radius of a plane, in px at 1080p. Without layered focus (`focus` null), 0. With it, the radius of its group (`foreground` if depth > 0, if
 * not `background`), plus `PLANE_FOCUS_PER_DEPTH * |depth|` and the correction `plane.focus`; never negative. So it gets along with `act.focus`,
 * which animates the radii.
 */
export function planeFocusRadius(
  plane: ScenePlane,
  focus: Required<Pick<FocusRadii, "background" | "foreground">> | null,
): number {
  if (!focus) return 0;
  const base = plane.depth > 0 ? focus.foreground : focus.background;
  return Math.max(0, base + PLANE_FOCUS_PER_DEPTH * Math.abs(plane.depth) + (plane.focus ?? 0));
}

const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

/** Where the camera wants to go: the player, in units of the view from the centre (`playerView`), limited to ±`follow.x` and ±`follow.y`. */
export function followTarget(follow: SceneCameraFollow, playerView: GameVec2, limits?: GameVec2): GameVec2 {
  const [lx, ly] = limits ?? [Math.max(0, follow.x ?? 0), Math.max(0, follow.y ?? 0)];
  return [clamp(playerView[0], lx), clamp(playerView[1], ly)];
}

/** One step of exponential smoothing towards `target`: k = 1 - exp(-dt / smoothing) (smoothing in seconds; 0 gets there at once). Pure. */
export function followStep(current: GameVec2, target: GameVec2, dtMs: number, smoothing = DEFAULT_FOLLOW_SMOOTHING): GameVec2 {
  const k = smoothing > 0 ? 1 - Math.exp(-Math.max(0, dtMs) / 1000 / smoothing) : 1;
  return [current[0] + (target[0] - current[0]) * k, current[1] + (target[1] - current[1]) * k];
}

/**
 * Visible height that lets the camera move without showing the edges of the background, which is `viewHeight` tall and `viewHeight *
 * backgroundAspect` wide; while following, the view comes just close enough (`min(height - 2y, (width - 2x) / viewAspect)`). Without following,
 * `viewHeight`.
 */
export function followViewHeight(
  viewHeight: number,
  backgroundAspect: number,
  viewAspect: number,
  follow: SceneCameraFollow | undefined,
): number {
  if (!follow) return viewHeight;
  const x = Math.max(0, follow.x ?? 0);
  const y = Math.max(0, follow.y ?? 0);
  return Math.min(viewHeight, viewHeight - 2 * y, (viewHeight * backgroundAspect - 2 * x) / Math.max(0.01, viewAspect));
}

/** How far the camera can go without showing the edges of the background, to each side (x, y). */
function followRoom(viewHeight: number, backgroundAspect: number, viewAspect: number, follow: SceneCameraFollow): GameVec2 {
  const h = followViewHeight(viewHeight, backgroundAspect, viewAspect, follow);
  const w = h * Math.max(0.01, viewAspect);
  return [Math.max(0, (viewHeight * backgroundAspect - w) / 2), Math.max(0, (viewHeight - h) / 2)];
}

/**
 * Limits of the following for the current screen. With the proportions of the background, those of `follow` (the margin of the parallax). On a
 * narrower screen (a phone held upright) or a wider one, the view does not cover the whole background: what the screen lets it go further is added,
 * so that the camera follows the player all over the scene.
 */
export function followLimits(
  viewHeight: number,
  backgroundAspect: number,
  viewAspect: number,
  follow: SceneCameraFollow,
): GameVec2 {
  const room = followRoom(viewHeight, backgroundAspect, viewAspect, follow);
  const reference = followRoom(viewHeight, backgroundAspect, backgroundAspect, follow);
  return [
    Math.max(0, follow.x ?? 0) + Math.max(0, room[0] - reference[0]),
    Math.max(0, follow.y ?? 0) + Math.max(0, room[1] - reference[1]),
  ];
}

/**
 * The part of the camera's movement that shifts the planes by their `depth` (the parallax): what fits in ±`follow`. Anything beyond (screens that do
 * not see the whole background) is a flat pan: everything moves together and the layers stay in place.
 */
export function followParallaxOffset(follow: SceneCameraFollow, offset: GameVec2): GameVec2 {
  return followTarget(follow, offset);
}

/** Whether `point` falls inside the polygon (even-odd rule). Normalised coordinates of the frame. */
export function pointInPolygon(point: GameVec2, polygon: readonly GameVec2[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if (yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
