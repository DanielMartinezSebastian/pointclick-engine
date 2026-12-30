// What the sea of the title and that of the end have in common: the pictures, the stars, the clouds and the light of the lighthouse. In pixels of `SIZE`.
import { orderedAt } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";

export const SIZE: [number, number] = [448, 252], /** The water, just before it gets darker. */ DEEPER = "#00293a";
/** The sky, the sea, the waves, two belts of clouds and two of mist; and the rocks, eight pictures of each. */
export const IMAGES = ["sky", "sea", "waves", "clouds-far", "clouds-near", "mist-far", "mist-near"].map((name) => `${ROOT}/${name}.png`)
  .concat([0, 1, 2].flatMap((kind) => Array.from({ length: 8 }, (_, frame) => `${ROOT}/rocks/${kind}-${frame}.png`)));

const LIGHT = [255, 230, 172] as const, /** The row of the horizon. */ HORIZON = 123;
let sheet: { canvas: HTMLCanvasElement; pixels: ImageData; light: Float32Array } | null = null;
/** Light worked out pixel by pixel, painted in flat steps of `alpha` with the pattern of the game between one and the next. */
function paint(context: CanvasRenderingContext2D, alpha: number, work: (light: Float32Array) => void) {
  const [width, height] = SIZE;
  if (!sheet) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; sheet = { canvas, pixels: new ImageData(width, height), light: new Float32Array(width * height) }; }
  const { canvas, pixels: { data }, light } = sheet;
  light.fill(0); work(light);
  for (let i = 0; i < light.length; i++) {
    const step = light[i]! > 0.02 ? Math.min(4, Math.floor((1 - Math.exp(-light[i]!)) * 4.6 + orderedAt(i % width, Math.floor(i / width)))) : 0;
    data[i * 4] = LIGHT[0]; data[i * 4 + 1] = LIGHT[1]; data[i * 4 + 2] = LIGHT[2]; data[i * 4 + 3] = step * alpha;
  }
  canvas.getContext("2d")!.putImageData(sheet.pixels, 0, 0); context.drawImage(canvas, 0, 0);
}

/**
 * The beam of a lighthouse in the damp air, from the `lamp`. `angle` 0 is to the right; a quarter of a turn, towards us. It is a cone with depth: seen from the side it is a long
 * wedge; as it turns away or towards us it gets shorter, wider and denser, down to a glow around the tower. It is never cut.
 */
export function beam(context: CanvasRenderingContext2D, angle: number, lamp: readonly [number, number]) {
  const [width, height] = SIZE, across = Math.cos(angle), towards = Math.sin(angle);
  paint(context, 36, (light) => {
    // The cone is a row of soft balls, each one bigger and thinner than the one before.
    for (let along = 4, size = 3; along < 440; along += size * 0.5, size = 3 + along * 0.075) {
      // Mist gives more light forwards than back.
      const x = lamp[0] + along * across, y = lamp[1] + along * towards * 0.07, strength = 0.42 * Math.exp(-along / 230) * (1 + 0.45 * towards), reach = size * 1.7;
      for (let row = Math.max(0, Math.ceil(y - reach)); row <= Math.min(height - 1, y + reach); row++) for (let column = Math.max(0, Math.ceil(x - reach)); column <= Math.min(width - 1, x + reach); column++) {
        const near = 1 - ((column - x) ** 2 + (row - y) ** 2) / (reach * reach);
        if (near > 0) light[row * width + column]! += strength * near * near;
      }
    }
  });
}

/** Which way something is from a lighthouse with its foot at `foot`, and how far, in heights of its picture: the rows of the sea are its distance. */
export function bearing([x, y]: readonly [number, number], foot: readonly [number, number]): { angle: number; far: number } {
  const depth = (foot[1] - HORIZON) / Math.max(1.5, y - HORIZON), right = (x - foot[0]) * depth, near = (1 - depth) * 130;
  return { angle: Math.atan2(near, right), far: Math.hypot(right, near) };
}
/** How much of a beam that points to `angle` gets to something. */
export function reached(angle: number, { angle: at, far }: { angle: number; far: number }): number {
  const off = Math.atan2(Math.sin(angle - at), Math.cos(angle - at));
  return Math.exp(-((off / 0.17) ** 2)) * Math.exp(-far / 900);
}
/** The sea where the beam goes by: a patch of light that runs over the water, far and wide behind the tower and close by before it. */
export function litSea(context: CanvasRenderingContext2D, angle: number, foot: readonly [number, number]) {
  const [width, height] = SIZE;
  paint(context, 20, (light) => {
    for (let y = HORIZON + 2; y < height; y++) for (let x = 0; x < width; x++) {
      const place = bearing([x, y], foot);
      // Broken in strokes, like all the light on this sea.
      light[y * width + x] = reached(angle, place) * (1.1 + 0.8 * Math.sin(x / 7 + y * 1.9) * Math.sin(y * 0.9 - x / 23));
    }
  });
}

/** Some stars, the same ones every time: [column, row, how bright, its moment]. */
const STARS = Array.from({ length: 46 }, (_, i) => { const n = (k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; return [Math.floor(n(1) * 448), Math.floor(n(2) ** 1.5 * 96) + 2, n(3) > 0.8 ? 1 : n(3) > 0.45 ? 0.6 : 0.35, n(4) * 60] as const; });
/** Not over the moon. */
export function stars(context: CanvasRenderingContext2D, tick: number) {
  context.fillStyle = "#cfe0f2";
  for (const [x, y, bright, when] of STARS) { if (Math.hypot(x - 71, y - 33) < 34) continue; context.globalAlpha = bright > 0.5 && Math.floor(tick / 5 + when) % 11 === 0 ? bright * 0.4 : bright; context.fillRect(x, y, 1, 1); }
}
export function clouds(context: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number) {
  context.drawImage(images[3]!, -(Math.floor(tick / 56) % 448), 24);
  context.drawImage(images[4]!, -(Math.floor(tick / 32) % 448), 65);
}
