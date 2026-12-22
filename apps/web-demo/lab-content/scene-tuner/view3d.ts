import type { GameSceneConfig, GameVec2, GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { UNIT } from "../../adventure-content/layout";
import { floorRow, pixelToWorld, rowToZ } from "./model";

/** Los pies: la cara superior del suelo (la fila del fondo que pisa David). */
export const FEET_Y = -2.3;
const W = 1920, H = 1080;
export type Vertex = { position: GameVec3; uv: GameVec2 };

/** Profundidad de la pared del fondo: donde acaban los pies (zona transitable), si no el suelo. */
export function backZ(source: GameSceneConfig): number {
  const outline = source.ground?.walkable?.outline;
  if (outline?.length) return Math.min(...outline.map(([, z]) => z));
  return source.ground?.minZ !== undefined ? source.ground.minZ + 1.55 : rowToZ(H * .55);
}
export const frontZ = () => rowToZ(H);
/** Fila del fondo en la que el suelo toca la pared, dentro del encuadre. */
export const horizonRow = (back: number) => Math.max(0, Math.min(H, floorRow(back)));
const uv = ([px, py]: [number, number]): GameVec2 => [px / W, 1 - py / H];
/** Un punto del fondo llevado al suelo (por debajo del horizonte) o a la pared del fondo (por encima). */
export function backdropPoint(pixel: [number, number], back: number): GameVec3 {
  return pixel[1] >= horizonRow(back) ? pixelToWorld(pixel, rowToZ(pixel[1])) : pixelToWorld(pixel, back);
}
/**
 * Suelo y pared del fondo texturizados con la imagen de la escena. La cámara del juego es
 * ortográfica: la proyección es afín y basta con poner la UV en las esquinas.
 */
export function backdropQuads(back: number): { floor: Vertex[]; wall: Vertex[] } {
  const row = horizonRow(back);
  const quad = (top: number, bottom: number, z?: number) => ([[0, bottom], [W, bottom], [W, top], [0, top]] as [number, number][])
    .map((p) => ({ position: z === undefined ? pixelToWorld(p, rowToZ(p[1])) : pixelToWorld(p, z), uv: uv(p) }));
  return { floor: quad(row, H), wall: quad(0, row, back) };
}
/** Profundidad del cartón de un plano: su línea de suelo; sin ella, pegado al fondo o delante de todo. */
export function planeZ(plane: ScenePlane, back: number, front: number): number {
  if (plane.baseZ !== undefined) return plane.baseZ;
  if (plane.depth < 0) return back + plane.depth * 10;
  return plane.depth > 0 ? front + 1 : back;
}
/** Contorno del plano en el encuadre (normalizado): su máscara, o su `rect`, o el encuadre entero. */
export function planeOutline(plane: ScenePlane): GameVec2[] {
  if (plane.mask && plane.mask.length >= 3) return plane.mask;
  const [x, y, w, h] = plane.rect ?? [0, 0, 1, 1];
  return [[x, y + h], [x + w, y + h], [x + w, y], [x, y]];
}
/** Vértices del cartón vertical en `z`; la UV es de su imagen (relativa a `rect`) o del fondo. */
export function planeCard(plane: ScenePlane, z: number): Vertex[] {
  const [rx, ry, rw, rh] = plane.rect ?? [0, 0, 1, 1];
  return planeOutline(plane).map(([fx, fy]) => ({ position: pixelToWorld([fx * W, fy * H], z),
    uv: plane.image ? [(fx - rx) / rw, 1 - (fy - ry) / rh] : [fx, 1 - fy] }));
}
/** Encuadre de la cámara del juego: ancho y alto visibles en mundo. */
export const VIEW_SIZE: [number, number] = [W * UNIT, H * UNIT];
