import type { GameVec2, GameVec3 } from "../types";
import { sceneAuthoring, type SceneAuthoring } from "./sceneAuthoring";

/**
 * Un punto en el espacio de autor (21.00c, ADR-0019): el píxel del fondo de referencia donde se ve y, si no
 * está apoyado en el suelo en ese mismo píxel, la fila del suelo bajo él (`floor`, la de su base o sus pies).
 * Es lo que mide quien mira el fondo, una persona o un modelo con visión.
 */
export interface PixelPoint {
  px: GameVec2;
  floor?: number;
}

/** Qué se coloca: la Y de mundo de cada tipo sigue su convención (`sceneAuthoring`). */
export type PointKind = "point" | "body" | "item";

const tenth = (n: number) => Math.round(n * 10) / 10;

/**
 * Conversión en las dos direcciones entre el espacio de autor y el mundo del motor. Los píxeles se redondean
 * a décimas y el mundo a diezmilésimas: las idas y vueltas no se desplazan. Pura.
 */
export function sceneSpace(kit: SceneAuthoring = sceneAuthoring()) {
  const p = kit.projection;
  const floorRow = (z: number) => tenth(p.floorRow(z, kit.FEET_Y));
  /** Fila del suelo -> z (la de `floorZ` del kit). */
  const floorZ = (row: number) => kit.floorZ(row);
  const toPixels = (position: GameVec3, kind: PointKind = "point"): PixelPoint => {
    const [x, y, z] = position;
    // Los cuerpos se miden por los pies; un ítem, por su propio punto. Un ítem en el suelo (a `ITEM_Y`) no
    // lleva fila (`itemAt`); uno subido a algo (la linterna sobre las cajas) se trata como un punto.
    const seen: GameVec3 = kind === "body" ? [x, y - 0.95, z] : position;
    const [px, py] = p.worldToPixel(seen).map(tenth) as GameVec2;
    if (kind === "item" && Math.abs(y - kit.ITEM_Y) < 1e-6) return { px: [px, py] };
    const row = floorRow(z);
    return Math.abs(row - py) < 0.05 ? { px: [px, py] } : { px: [px, py], floor: row };
  };
  // Las mismas convenciones que el kit, sin su redondeo a centésimas (que movería el píxel hasta medio
  // píxel): a diezmilésimas, la ida y vuelta es exacta en los dos sentidos.
  const fine = (v: GameVec3): GameVec3 => v.map((n) => Math.round(n * 10000) / 10000) as GameVec3;
  const toWorld = ({ px: [bx, by], floor }: PixelPoint, kind: PointKind = "point"): GameVec3 => {
    if (kind === "item" && floor === undefined) return fine([p.viewX(bx), kit.ITEM_Y, p.floorZ(by, kit.ITEM_Y)]);
    if (kind === "body" && floor === undefined) return fine([p.viewX(bx), kit.BODY_Y, p.floorZ(by, kit.FEET_Y)]);
    const z = p.floorZ(floor ?? by, kit.FEET_Y);
    const [x, y] = p.pixelToWorld([bx, by], z);
    return fine([x, kind === "body" ? y + 0.95 : y, z]);
  };
  /** `rect` normalizado del encuadre <-> rectángulo en píxeles [x, y, ancho, alto]. */
  const [width, height] = p.camera.frame;
  const rectToPixels = ([x, y, w, h]: readonly number[]): [number, number, number, number] => [tenth(x * width), tenth(y * height), tenth(w * width), tenth(h * height)];
  const pixelsToRect = ([x, y, w, h]: readonly number[]): [number, number, number, number] => [x / width, y / height, w / width, h / height];
  return { kit, floorRow, floorZ, toPixels, toWorld, rectToPixels, pixelsToRect };
}
export type SceneSpace = ReturnType<typeof sceneSpace>;
