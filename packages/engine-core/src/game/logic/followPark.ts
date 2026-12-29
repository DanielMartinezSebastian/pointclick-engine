import type { GameVec3, NpcFacing } from "../types";

/** Box of the floor in the world (`[minX, minZ, maxX, maxZ]`); among those that contain a point, the last one wins. */
export interface FollowParkZone { rect: [number, number, number, number]; allow: boolean }

/**
 * A companion that picks a random spot near the player instead of following at a fixed distance (logic 44 of Joey in BASS). `spread` is half the
 * range in X and Z; `zones`, where it can stay.
 */
export interface FollowPark {
  spread: [number, number];
  zones?: FollowParkZone[];
  /** How often it reconsiders the spot (800 ms by default: 10 cycles of the original). */
  everyMs?: number;
}

/** Without zones, any point will do; with them, the value of the last one that contains the point (none: no). */
export function parkAllowed(zones: readonly FollowParkZone[] | undefined, x: number, z: number): boolean {
  if (!zones?.length) return true;
  let allowed = false;
  for (const { rect: [x0, z0, x1, z1], allow } of zones) if (x >= x0 && x < x1 && z >= z0 && z < z1) allowed = allow;
  return allowed;
}

/** It reconsiders the spot if the player has moved since the last one was chosen and, if not, one time in four. */
export function shouldRepark(leader: GameVec3, lastLeader: GameVec3 | null, random: () => number): boolean {
  return !lastLeader || Math.hypot(leader[0] - lastLeader[0], leader[2] - lastLeader[2]) > 1e-3 || random() < 0.25;
}

/** A random point around the player; if it is not allowed, around the NPC itself; if not there either, null. */
export function pickParkSpot(leader: GameVec3, self: GameVec3, park: FollowPark, random: () => number): GameVec3 | null {
  for (const center of [leader, self]) {
    const spot: GameVec3 = [center[0] + (random() * 2 - 1) * park.spread[0], center[1], center[2] + (random() * 2 - 1) * park.spread[1]];
    if (parkAllowed(park.zones, spot[0], spot[2])) return spot;
  }
  return null;
}

/** Facing `to` along the dominant axis (fnFaceId on arrival). */
export function faceToward(from: GameVec3, to: GameVec3, fallback: NpcFacing): NpcFacing {
  const dx = to[0] - from[0], dz = to[2] - from[2];
  if (Math.hypot(dx, dz) < 1e-6) return fallback;
  return Math.abs(dx) >= Math.abs(dz) ? (dx < 0 ? "west" : "east") : dz < 0 ? "north" : "south";
}
