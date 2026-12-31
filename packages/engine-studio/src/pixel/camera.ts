// Where the camera of a model looks, and how it moves over it. Pure.
import type { Settings } from "./settings";

/** What says where one looks from. `targetX` and `targetZ` belong to the model: when it turns, the camera goes on looking at the same place of it. */
export type CameraView = Pick<Settings, "angle" | "elevation" | "span" | "targetX" | "targetY" | "targetZ">;
export type Target = Pick<Settings, "targetX" | "targetY" | "targetZ">;

/** Units of the model that are seen from side to side, from a detail of a street to the whole of it. */
export const SPAN = { min: .01, max: 2000 } as const;
const rad = (degrees: number) => degrees * Math.PI / 180, clean = (n: number) => Math.round(n * 1e4) / 1e4 || 0;
export const clampSpan = (span: number) => clean(Math.max(SPAN.min, Math.min(SPAN.max, span)));

/** From the model to the world, when it is seen turned `angle` degrees. */
export function turned(x: number, z: number, angle: number): [x: number, z: number] { const c = Math.cos(rad(angle)), s = Math.sin(rad(angle)); return [x * c - z * s || 0, x * s + z * c || 0]; }

/** Takes the camera `right` and `up`, in units, as it sees them. `exact`, without rounding: for pieces that have to fit together. */
export function pan(view: CameraView, right: number, up: number, exact = false): Target {
  const tidy = exact ? (n: number) => n || 0 : clean;
  const [x, z] = turned(right, -up * Math.sin(rad(view.elevation)), -view.angle);
  return { targetX: tidy(view.targetX + x), targetY: tidy(view.targetY + up * Math.cos(rad(view.elevation))), targetZ: tidy(view.targetZ + z) };
}

/** Closer or further (`factor` under 1, closer), without moving what is under the pointer. `u` goes from -0.5 (left) to 0.5, and `v` from -0.5 (below) to 0.5; `ratio` is the height of the picture for its width. */
export function zoomAt(view: CameraView, factor: number, u = 0, v = 0, ratio = 1): Target & Pick<Settings, "span"> {
  const span = clampSpan(view.span * factor), gone = view.span - span;
  return { span, ...pan(view, u * gone, v * gone * ratio) };
}

/** Looks at a place of the world, that was seen from here. */
export function lookAt(view: CameraView, [x, y, z]: readonly [number, number, number]): Target { const [tx, tz] = turned(x, z, -view.angle); return { targetX: clean(tx), targetY: clean(y), targetZ: clean(tz) }; }

/** Shapes of the canvas: the height for each unit of the width. */
export const FORMATS_OF_CANVAS = { square: ["Cuadrado", 1], wide: ["16:9", 9 / 16], classic: ["4:3", 3 / 4], portrait: ["Retrato 3:4", 4 / 3], strip: ["Tira 4:1", 1 / 4] } as const satisfies Record<string, readonly [string, number]>;
export type CanvasFormat = keyof typeof FORMATS_OF_CANVAS;
/** The height that `size` asks for in that shape. A square one follows `size`, and is written as 0. */
export const heightIn = (format: CanvasFormat, size: number) => (format === "square" ? 0 : Math.max(8, Math.round(size * FORMATS_OF_CANVAS[format][1])));
/** The shape of these measures, or `null` if they are somebody's own. */
export const formatOf = ({ size, height }: Pick<Settings, "size" | "height">): CanvasFormat | null => (Object.keys(FORMATS_OF_CANVAS) as CanvasFormat[]).find((id) => heightIn(id, size) === (height === size ? 0 : height)) ?? null;
