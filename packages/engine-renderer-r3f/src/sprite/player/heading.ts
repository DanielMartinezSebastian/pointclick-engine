// Which way the player goes and looks. Pure.
import type { GameVec3 } from "@pointclick-engine/engine-core";
import type { GameDirection } from "../clips";

export type MovementAction = GameDirection;
const VERTICAL_ANGLE_THRESHOLD = 55 * (Math.PI / 180);
export const MOVEMENT_INPUT_DEADZONE = 0.12;
/** Distance (world) to the destination under which the walk no longer changes direction. */
export const ARRIVAL_KEEP_DIRECTION = 0.25;
/** With the perspective of the floor, a step in z looks quite a bit shorter than one in x. */
export const DEPTH_WEIGHT = 0.2;

export function applyDeadzone(value: number, threshold: number) {
  return Math.abs(value) < threshold ? 0 : value;
}

/**
 * How far it is to the next point of `path` from `position`, which goes along one of its stretches. Those of a couple of pixels (a tiny detour on
 * leaving or at a corner) do not count: they would turn for an instant only to turn again.
 */
export function walkHeading(path: readonly GameVec3[], position: GameVec3): [number, number] {
  const tiny = (a: GameVec3, b: GameVec3) => Math.hypot(b[0] - a[0], (b[2] - a[2]) * DEPTH_WEIGHT) < ARRIVAL_KEEP_DIRECTION, allTiny = path.every((point, i) => i === 0 || tiny(path[i - 1]!, point));
  let best: [number, number] = [0, 0], bestDistance = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, dx = b[0] - a[0], dz = b[2] - a[2], length = dx * dx + dz * dz;
    if (length < 1e-8 || (!allTiny && tiny(a, b))) continue;
    const t = Math.max(0, Math.min(1, ((position[0] - a[0]) * dx + (position[2] - a[2]) * dz) / length));
    const distance = Math.hypot(position[0] - a[0] - dx * t, position[2] - a[2] - dz * t);
    // Where two stretches meet, the next one.
    if (distance <= bestDistance + 1e-6) { best = [dx, dz]; bestDistance = distance; }
  }
  return best;
}

export function resolveAction(horizontal: number, vertical: number): MovementAction {
  if (horizontal === 0 && vertical === 0) return "idle";
  const angle = Math.atan2(Math.abs(vertical), Math.abs(horizontal));
  if (angle >= VERTICAL_ANGLE_THRESHOLD) {
    return vertical < 0 ? "north" : "south";
  }
  return horizontal < 0 ? "west" : "east";
}

/**
 * At rest with an object in the hand: facing the camera (south), the usual still pose, which already falls on the hand; in the other directions, the
 * first frame of its clip (mirrored if it is). The walking pose towards the south would leave a foot in the air.
 */
export function heldRestClip<T extends { frames: readonly string[]; normalFrames?: readonly string[]; loop?: boolean }>(clips: Record<string, T>, facing: string): T {
  const clip = clips[facing];
  if (facing === "south" || !clip || clip.frames.length <= 1) return clips.idle ?? clip!;
  return { ...clip, frames: [clip.frames[0]!] as T["frames"], normalFrames: clip.normalFrames?.slice(0, 1), loop: false };
}
