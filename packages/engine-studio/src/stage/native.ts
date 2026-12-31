// Native pixels: each pixel of a piece is one of the game. Pure.
import { DEFAULT_SCENE_CAMERA, sceneAuthoring, type GameScene } from "@pointclick-engine/engine-core";
import type { Rect } from "../pixel/sheet";

/** Columns and rows of the game. */
export type Grid = readonly [columns: number, rows: number];
type Pixels = { width: number; height: number; data: Uint8ClampedArray };

/** Rows that a room which is not pixel art is measured with. */
const PLAIN: Grid = [640, 360];
/** The pixels of the room: its background, in pixels of the game. */
export function gridOf({ pixelArt }: Pick<GameScene, "pixelArt">): Grid {
  return pixelArt ? [Math.round(pixelArt.frame[0] / pixelArt.scale[0]), Math.round(pixelArt.frame[1] / pixelArt.scale[1])] : PLAIN;
}

/** The biggest canvas a piece is drawn on. */
export const LARGEST = 1024;
export interface NativeView { size: number; span: number; targetY: number }
/** From the pixels of a room to its world, and back. One without pixel art may have a floor lower than usual; and the projection has to be that of its pixels. */
export const authoringOf = (scene: Pick<GameScene, "pixelArt" | "ground">) => { const [columns, rows] = gridOf(scene); return sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [columns, rows] }, groundY: scene.ground.y }); };

/**
 * The view in which something `tall` units high measures `wanted` pixels, with its foot on a whole pixel. `span` is how much has to be seen for nothing to be cut (`PixelStudio.fit`),
 * `middle` where it looks, and `elevation` from how far up (degrees).
 */
export function nativeView({ span, targetY, tall, elevation }: { span: number; targetY: number; tall: number; elevation: number }, wanted: number): NativeView {
  const unit = tall / Math.max(1, wanted), size = Math.min(LARGEST, Math.max(8, Math.ceil(span / unit / 2) * 2)), lean = Math.max(0.2, Math.cos((elevation * Math.PI) / 180));
  return { size, span: size * unit, targetY: (Math.round((targetY * lean) / unit) * unit) / lean };
}

/** A part of a picture. */
export function cropped({ width, data }: Pixels, box: Rect): Pixels {
  const out = new Uint8ClampedArray(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) { const from = ((box.y + y) * width + box.x) * 4; out.set(data.subarray(from, from + box.width * 4), y * box.width * 4); }
  return { width: box.width, height: box.height, data: out };
}

/** Only what is drawn, and where it was. */
export function trimmed({ width, height, data }: Pixels): { box: Rect; picture: Pixels } | null {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  if (right < 0) return null;
  const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
  return { box, picture: cropped({ width, height, data }, box) };
}

/** Where a drawing goes in the room (as `SceneSprite` and `SpritePose` ask for it) so that its foot, `foot` in its own pixels, is on the pixel `x`, `y`. */
export function rectAt([columns, rows]: Grid, [x, y]: readonly [number, number], foot: { x: number; y: number }, box: Rect): [number, number, number, number] {
  return [(Math.round(x) - foot.x + box.x) / columns, (Math.round(y) - foot.y + box.y) / rows, box.width / columns, box.height / rows];
}
