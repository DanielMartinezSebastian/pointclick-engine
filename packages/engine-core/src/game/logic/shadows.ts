import type { GameVec2, GameVec3, ScenePlane, SceneLight, ShadowWall } from "../types";
import { pointInPolygon } from "./planes";

// Sombras proyectadas por los planos (ADR-0017). Un plano con `castShadow` es un oclusor vertical
// en su línea de suelo (`baseZ`): un punto receptor no recibe la luz de una fuente si el segmento
// entre los dos cruza ese plano por una parte opaca de la pieza. Fórmulas puras: el shader del
// renderer hace lo mismo por píxel.

/** Cómo ve la cámara el encuadre: cámara ortográfica inclinada y la escena en el plano del fondo. */
export interface ShadowView {
  /** Altura y z de la cámara, e inclinación en x (radianes, p. ej. -0.24). */
  cameraY: number;
  cameraZ: number;
  tilt: number;
  /** Ancho y alto del encuadre en mundo, y su centro en x. */
  width: number;
  height: number;
  centerX: number;
  /** Altura del suelo (los pies) y z de la pared del fondo y del borde de delante. */
  floorY: number;
  farZ: number;
  nearZ: number;
}

/** Oclusor listo para calcular: su línea de suelo, su encuadre y su alfa. */
export interface ShadowOccluder {
  id: string;
  z: number;
  /** Donde va su imagen en el encuadre ([x, y, ancho, alto], origen arriba a la izquierda). */
  rect: readonly [number, number, number, number];
  /** Alfa (0..1) de la pieza en UV de su imagen (origen arriba a la izquierda). */
  alphaAt: (uv: GameVec2) => number;
  strength: number;
  softness: number;
  /** Solo estas luces; sin ella, todas. */
  lights?: readonly string[];
}

export const DEFAULT_SHADOW_STRENGTH = 0.85;
export const DEFAULT_SHADOW_SOFTNESS = 0.01;
/** Oclusores por escena que pinta el shader (ADR-0017: N pequeño, en uniformes). */
export const MAX_SHADOW_OCCLUDERS = 4;

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Opciones de sombra de un plano (con sus valores por defecto), o `null` si no proyecta. */
export function castShadowOptions(plane: Pick<ScenePlane, "castShadow" | "baseZ">): { strength: number; softness: number; lights?: string[]; silhouette?: GameVec2[] } | null {
  if (!plane.castShadow || plane.baseZ === undefined) return null;
  const o = plane.castShadow === true ? {} : plane.castShadow;
  return {
    strength: clamp(o.strength ?? DEFAULT_SHADOW_STRENGTH, 0, 1),
    softness: Math.max(0, o.softness ?? DEFAULT_SHADOW_SOFTNESS),
    ...(o.lights ? { lights: o.lights } : {}),
    ...(o.silhouette ? { silhouette: o.silhouette } : {}),
  };
}

/** Los planos de la escena que proyectan sombra, en orden (como mucho `MAX_SHADOW_OCCLUDERS`). */
export function shadowCasters(planes: readonly ScenePlane[] | undefined): ScenePlane[] {
  return (planes ?? []).filter((p) => castShadowOptions(p) !== null).slice(0, MAX_SHADOW_OCCLUDERS);
}

/** Punto del mundo -> encuadre (normalizado, origen arriba a la izquierda), con la cámara en reposo. */
export function worldToFrame(point: GameVec3, view: ShadowView): GameVec2 {
  const viewY = (point[1] - view.cameraY) * Math.cos(view.tilt) + (point[2] - view.cameraZ) * Math.sin(view.tilt);
  return [(point[0] - view.centerX) / view.width + 0.5, 0.5 - viewY / view.height];
}

/**
 * El punto del mundo que se ve en un píxel del encuadre del fondo: el suelo, si cae entre la
 * pared del fondo y el borde de delante; si no, la pared del fondo (en `farZ`) o el borde (`nearZ`).
 */
export function frameToReceiver(frame: GameVec2, view: ShadowView): GameVec3 {
  const cos = Math.cos(view.tilt);
  const sin = Math.sin(view.tilt);
  const viewY = (0.5 - frame[1]) * view.height;
  const groundZ = view.cameraZ + (viewY - (view.floorY - view.cameraY) * cos) / sin;
  const z = clamp(groundZ, view.farZ, view.nearZ);
  return [(frame[0] - 0.5) * view.width + view.centerX, view.cameraY + (viewY - (z - view.cameraZ) * sin) / cos, z];
}

/** Pared lista para calcular: su máscara y su línea de pie, ordenada por x. */
export interface CompiledShadowWall {
  id: string;
  mask: readonly GameVec2[];
  base: readonly GameVec2[];
}

/** Ordena por x la línea de pie de cada pared (`receiverAt` la recorre por x). Pura. */
export function compileShadowWalls(walls: readonly ShadowWall[] | undefined): CompiledShadowWall[] {
  return (walls ?? []).map((wall) => ({ id: wall.id, mask: wall.mask, base: [...wall.base].sort((a, b) => a[0] - b[0]) }));
}

/** La fila del encuadre (y) de la línea de pie en la columna `x`: interpolada, y plana fuera de sus extremos. */
export function wallBaseRow(base: readonly GameVec2[], x: number): number {
  const first = base[0];
  const last = base[base.length - 1];
  if (!first || !last) return 1;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < base.length; i++) {
    const a = base[i - 1]!;
    const b = base[i]!;
    if (x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return last[1];
}

/**
 * El punto del mundo que se ve en un píxel de una pared: el pie es el punto de la línea de pie en la
 * misma columna (da `x` y `z` con la correspondencia del suelo) y la altura sale de cuánto sube el
 * píxel sobre el pie en la imagen (la pared es vertical en `z` del pie). Un píxel por debajo del pie
 * es suelo. La pared del fondo es el caso de una línea de pie horizontal en la fila de `farZ`.
 */
export function frameToWallReceiver(frame: GameVec2, wall: CompiledShadowWall, view: ShadowView): GameVec3 {
  const footRow = wallBaseRow(wall.base, frame[0]);
  if (frame[1] >= footRow) return frameToReceiver(frame, view);
  const foot = frameToReceiver([frame[0], footRow], view);
  const cos = Math.cos(view.tilt);
  const sin = Math.sin(view.tilt);
  const viewY = (0.5 - frame[1]) * view.height;
  return [foot[0], view.cameraY + (viewY - (foot[2] - view.cameraZ) * sin) / cos, foot[2]];
}

/** `frameToReceiver`, pero un píxel dentro de la máscara de una pared es de esa pared. */
export function receiverAt(frame: GameVec2, walls: readonly CompiledShadowWall[], view: ShadowView): GameVec3 {
  for (const wall of walls) {
    if (pointInPolygon(frame, wall.mask)) return frameToWallReceiver(frame, wall, view);
  }
  return frameToReceiver(frame, view);
}

/** Donde cruza el segmento luz→receptor el plano vertical `z`, o `null` si no lo cruza entre los dos. */
export function occluderCrossing(light: GameVec3, receiver: GameVec3, z: number): GameVec3 | null {
  const dz = receiver[2] - light[2];
  if (Math.abs(dz) < 1e-8) return null;
  const t = (z - light[2]) / dz;
  if (!(t > 0 && t < 1)) return null;
  return [light[0] + (receiver[0] - light[0]) * t, light[1] + (receiver[1] - light[1]) * t, z];
}

/** Punto del encuadre -> UV de la imagen en `rect`, o `null` si cae fuera. */
export function frameToPlaneUv(frame: GameVec2, rect: readonly [number, number, number, number]): GameVec2 | null {
  const u = (frame[0] - rect[0]) / rect[2];
  const v = (frame[1] - rect[1]) / rect[3];
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
}

/**
 * Cuánta luz de `light` llega a `receiver` (0..1): el producto, por cada oclusor que la tapa, de
 * `1 - strength * alfa` en el punto donde el rayo cruza la pieza. Con `softness`, el alfa es la
 * media de cinco muestras (el centro y cuatro a esa distancia en UV): borde suave.
 */
export function lightTransmission(
  light: Pick<SceneLight, "id" | "position" | "castShadows">,
  receiver: GameVec3,
  occluders: readonly ShadowOccluder[],
  view: ShadowView,
): number {
  // Una luz sin sombras (`castShadows: false`) no la tapa nada.
  if (light.castShadows === false) return 1;
  let transmission = 1;
  for (const occluder of occluders) {
    if (occluder.lights && !occluder.lights.includes(light.id)) continue;
    const crossing = occluderCrossing(light.position, receiver, occluder.z);
    if (!crossing) continue;
    const uv = frameToPlaneUv(worldToFrame(crossing, view), occluder.rect);
    if (!uv) continue;
    const s = occluder.softness;
    const taps: GameVec2[] = s > 0
      ? [uv, [uv[0] + s, uv[1]], [uv[0] - s, uv[1]], [uv[0], uv[1] + s], [uv[0], uv[1] - s]]
      : [uv];
    const alpha = taps.reduce((sum, t) => sum + occluder.alphaAt([clamp(t[0], 0, 1), clamp(t[1], 0, 1)]), 0) / taps.length;
    transmission *= 1 - occluder.strength * clamp(alpha, 0, 1);
  }
  return transmission;
}

/** Media de `lightTransmission` sobre varios puntos (el cuerpo de un sprite): sombra parcial. */
export function averageTransmission(
  light: Pick<SceneLight, "id" | "position" | "castShadows">,
  receivers: readonly GameVec3[],
  occluders: readonly ShadowOccluder[],
  view: ShadowView,
): number {
  if (!receivers.length || !occluders.length) return 1;
  return receivers.reduce((sum, r) => sum + lightTransmission(light, r, occluders, view), 0) / receivers.length;
}
