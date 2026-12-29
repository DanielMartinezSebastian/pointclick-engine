import type { GameSceneGround, GameSceneHotspot, GameVec2, GameVec3 } from "../types";
import { clampToWalkable, isInsideWalkable } from "./walkable";

/** How far away the threshold can be, to each side in x and in z of the world. */
export const WALK_INTO_REACH: GameVec2 = [2, 5];
/** How far ahead the step looks to know whether it treads outside: half the width of the player and a little more. */
const AHEAD: GameVec2 = [0.9, 1];
/** Less than this without touching anything is not letting go: on changing rooms, the keys held down are forgotten for an instant. */
const RELEASE_MS = 200;
const FACING: Record<string, GameVec2> = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

/** Where the middle of the player can go: the rectangle without its margins and, if there is one, the walkable area. */
export type WalkIntoArea = Omit<GameSceneGround, "y">;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** The point of the floor within the player's reach that is closest to (x, z). */
function clampToArea([x, z]: GameVec2, area: WalkIntoArea): GameVec2 {
  const [cx, cz] = area.walkable ? clampToWalkable([x, z], area.walkable, 0.05) : [x, z];
  return [clamp(cx, area.minX, area.maxX), clamp(cz, area.minZ, area.maxZ)];
}

/** The least its place of use has to be away from the door to tell which side is the way out. */
const OUTWARD = 0.3;
/** With the perspective of the floor, a step in z looks quite a bit shorter than one in x. */
const DEPTH_WEIGHT = 0.2;
const ahead = (from: GameVec3, to: GameVec3, x: number, z: number) => x * (to[0] - from[0]) + z * (to[2] - from[2]) * DEPTH_WEIGHT;
/**
 * Whether walking towards (x, z) leads to the door: it gets closer to it or, already under the frame or behind it, goes on towards the way out (from
 * the door to the place where it is used).
 */
const towards = (hotspot: GameSceneHotspot, position: GameVec3, x: number, z: number) =>
  ahead(position, hotspot.position, x, z) > 0 || (hotspot.approach !== undefined && ahead(hotspot.position, hotspot.approach, x, z) > OUTWARD);

const options = (hotspot: GameSceneHotspot) => (typeof hotspot.walkInto === "object" ? hotspot.walkInto : {});

/**
 * Distance to the threshold in proportion to its reach: 1 or less is being on it. Without a threshold of its own two places count: where the door is
 * used, which often falls behind the frame, and the foot of the door itself, all along its width.
 */
export function walkIntoDistance(hotspot: GameSceneHotspot, position: GameVec3, area: WalkIntoArea): number {
  const { at, reach = WALK_INTO_REACH } = options(hotspot);
  const near = (point: GameVec3, reachX: number) => {
    // Many doors are used from a point already off the floor: the closest place that can be trodden counts too.
    const spots: GameVec2[] = [[point[0], point[2]], clampToArea([point[0], point[2]], area)];
    return Math.min(...spots.map(([x, z]) => Math.max(Math.abs(position[0] - x) / reachX, Math.abs(position[2] - z) / reach[1])));
  };
  if (at) return near(at, reach[0]);
  const foot = near(hotspot.position, reach[0] + hotspot.halfSize[0]);
  return hotspot.approach ? Math.min(foot, near(hotspot.approach, reach[0])) : foot;
}

/**
 * The exit the player walks through with the keyboard or the joystick: they are on its threshold and push towards the door, off the floor (or towards
 * `facing`, if it has one). Among several, the closest. Pure.
 */
export function findWalkedInto(
  hotspots: readonly GameSceneHotspot[],
  position: GameVec3,
  direction: { x: number; z: number },
  area: WalkIntoArea,
): GameSceneHotspot | null {
  const length = Math.hypot(direction.x, direction.z);
  if (length === 0) return null;
  const x = direction.x / length, z = direction.z / length;
  const step: GameVec2 = [position[0] + x * AHEAD[0], position[2] + z * AHEAD[1]];
  const leaves = (area.walkable !== undefined && !isInsideWalkable(step, area.walkable))
    || step[0] < area.minX || step[0] > area.maxX || step[1] < area.minZ || step[1] > area.maxZ;
  let best: GameSceneHotspot | null = null;
  let bestDistance = 1;
  for (const hotspot of hotspots) {
    if (!hotspot.walkInto) continue;
    const { facing } = options(hotspot);
    if (facing ? x * FACING[facing]![0] + z * FACING[facing]![1] < 0.5 : !leaves || !towards(hotspot, position, x, z)) continue;
    const distance = walkIntoDistance(hotspot, position, area);
    if (distance > bestDistance) continue;
    best = hotspot;
    bestDistance = distance;
  }
  return best;
}

export interface WalkIntoFrame {
  sceneId: string;
  position: GameVec3;
  /** Reloj, en milisegundos. */
  now: number;
  /** Direction of the keyboard or the joystick; `null` if they are not being touched. */
  direction: { x: number; z: number } | null;
  /** Visible hotspots of the scene. */
  hotspots: readonly GameSceneHotspot[];
  area: WalkIntoArea;
}

/**
 * Decides whether an exit is crossed, once per push: arriving in a room with the key held down does not go back through the door they came in by, and
 * a closed door does not repeat its line until they let go or step away. Called on every frame in which the player can move.
 */
export function createWalkIntoTracker() {
  let scene: string | null = null;
  let arriving = false;
  let spent: string | null = null;
  let idleSince: number | null = null;
  return {
    update({ sceneId, now, position, direction, hotspots, area }: WalkIntoFrame): GameSceneHotspot | null {
      if (scene !== sceneId) {
        arriving = scene !== null;
        scene = sceneId;
        spent = null;
      }
      if (!direction) {
        idleSince ??= now;
        if (now - idleSince >= RELEASE_MS) {
          arriving = false;
          spent = null;
        }
        return null;
      }
      idleSince = null;
      const hit = findWalkedInto(hotspots, position, direction, area);
      if (arriving) {
        if (!hit) arriving = false;
        return null;
      }
      const last = spent === null ? undefined : hotspots.find((h) => h.id === spent);
      if (last && walkIntoDistance(last, position, area) <= 1) return null;
      spent = hit?.id ?? null;
      return hit;
    },
  };
}
