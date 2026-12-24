import type { GameVec3, NpcFacing } from "../types";

/** Caja del suelo en mundo (`[minX, minZ, maxX, maxZ]`); entre las que contienen un punto gana la última. */
export interface FollowParkZone { rect: [number, number, number, number]; allow: boolean }

/**
 * Acompañante que se coloca en un sitio al azar cerca del jugador en lugar de seguirlo a distancia fija
 * (lógica 44 de Joey en BASS). `spread` es la semiamplitud en X y Z; `zones`, dónde puede quedarse.
 */
export interface FollowPark {
  spread: [number, number];
  zones?: FollowParkZone[];
  /** Cada cuánto reconsidera el sitio (por defecto 800 ms: 10 ciclos del original). */
  everyMs?: number;
}

/** Sin zonas, cualquier punto vale; con ellas, el valor de la última que contiene el punto (ninguna: no). */
export function parkAllowed(zones: readonly FollowParkZone[] | undefined, x: number, z: number): boolean {
  if (!zones?.length) return true;
  let allowed = false;
  for (const { rect: [x0, z0, x1, z1], allow } of zones) if (x >= x0 && x < x1 && z >= z0 && z < z1) allowed = allow;
  return allowed;
}

/** Reconsidera el sitio si el jugador se ha movido desde el último elegido y, si no, una vez de cada cuatro. */
export function shouldRepark(leader: GameVec3, lastLeader: GameVec3 | null, random: () => number): boolean {
  return !lastLeader || Math.hypot(leader[0] - lastLeader[0], leader[2] - lastLeader[2]) > 1e-3 || random() < 0.25;
}

/** Un punto al azar alrededor del jugador; si no está permitido, alrededor del propio NPC; si tampoco, null. */
export function pickParkSpot(leader: GameVec3, self: GameVec3, park: FollowPark, random: () => number): GameVec3 | null {
  for (const center of [leader, self]) {
    const spot: GameVec3 = [center[0] + (random() * 2 - 1) * park.spread[0], center[1], center[2] + (random() * 2 - 1) * park.spread[1]];
    if (parkAllowed(park.zones, spot[0], spot[2])) return spot;
  }
  return null;
}

/** Orientación hacia `to` por el eje dominante (fnFaceId al llegar). */
export function faceToward(from: GameVec3, to: GameVec3, fallback: NpcFacing): NpcFacing {
  const dx = to[0] - from[0], dz = to[2] - from[2];
  if (Math.hypot(dx, dz) < 1e-6) return fallback;
  return Math.abs(dx) >= Math.abs(dz) ? (dx < 0 ? "west" : "east") : dz < 0 ? "north" : "south";
}
