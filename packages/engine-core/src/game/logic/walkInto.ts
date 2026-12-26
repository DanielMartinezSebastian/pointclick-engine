import type { GameSceneGround, GameSceneHotspot, GameVec2, GameVec3 } from "../types";
import { clampToWalkable, isInsideWalkable } from "./walkable";

/** Lo lejos que puede quedar el umbral, a cada lado en x y en z de mundo. */
export const WALK_INTO_REACH: GameVec2 = [2, 5];
/** Lo que se adelanta el paso para saber si pisa fuera: la media anchura del jugador y un poco más. */
const AHEAD: GameVec2 = [0.9, 1];
/** Menos que esto sin tocar nada no es soltar: al cambiar de sala las teclas pulsadas se olvidan un instante. */
const RELEASE_MS = 200;
const FACING: Record<string, GameVec2> = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

/** Por dónde puede ir el centro del jugador: el rectángulo ya sin márgenes y, si la hay, la zona transitable. */
export type WalkIntoArea = Omit<GameSceneGround, "y">;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** El punto del suelo al que llega el jugador más cercano a (x, z). */
function clampToArea([x, z]: GameVec2, area: WalkIntoArea): GameVec2 {
  const [cx, cz] = area.walkable ? clampToWalkable([x, z], area.walkable, 0.05) : [x, z];
  return [clamp(cx, area.minX, area.maxX), clamp(cz, area.minZ, area.maxZ)];
}

/** Con la perspectiva del suelo, un paso en z se ve bastante más corto que uno en x. */
const DEPTH_WEIGHT = 0.2;
/** Si andar hacia (x, z) acerca a la puerta. */
const towards = (hotspot: GameSceneHotspot, position: GameVec3, x: number, z: number) =>
  x * (hotspot.position[0] - position[0]) + z * (hotspot.position[2] - position[2]) * DEPTH_WEIGHT > 0;

const options = (hotspot: GameSceneHotspot) => (typeof hotspot.walkInto === "object" ? hotspot.walkInto : {});

/** Distancia al umbral en proporción a su alcance: 1 o menos es estar en él. */
export function walkIntoDistance(hotspot: GameSceneHotspot, position: GameVec3, area: WalkIntoArea): number {
  const { at = hotspot.approach ?? hotspot.position, reach = WALK_INTO_REACH } = options(hotspot);
  // Muchas puertas se usan desde un punto ya fuera del suelo: cuenta el sitio pisable más cercano.
  const [x, z] = clampToArea([at[0], at[2]], area);
  return Math.max(Math.abs(position[0] - x) / reach[0], Math.abs(position[2] - z) / reach[1]);
}

/**
 * La salida que el jugador cruza andando con teclado o joystick: está en su umbral y empuja hacia la puerta, fuera
 * del suelo (o hacia `facing`, si lo trae). Entre varias, la más cercana. Pura.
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
  /** Dirección del teclado o el joystick; `null` si no se tocan. */
  direction: { x: number; z: number } | null;
  /** Hotspots visibles de la escena. */
  hotspots: readonly GameSceneHotspot[];
  area: WalkIntoArea;
}

/**
 * Decide si se cruza una salida, una vez por empujón: al llegar a una sala con la tecla pulsada no se vuelve por la
 * puerta de entrada, y una puerta cerrada no repite su frase hasta soltar o apartarse. Se llama en cada fotograma en
 * que el jugador puede moverse.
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
