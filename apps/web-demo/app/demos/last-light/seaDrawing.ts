// What the sea of the title and that of the end have in common: the pictures, the stars, the clouds and the light of the lighthouse. In pixels of `SIZE`.
import { orderedAt } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";

export const SIZE: [number, number] = [448, 252], /** The water, just before it gets darker. */ DEEPER = "#00293a";
/** The sky, the sea, the waves, two belts of clouds and two of mist; and the rocks, eight pictures of each. */
export const IMAGES = ["sky", "sea", "waves", "clouds-far", "clouds-near", "mist-far", "mist-near"].map((name) => `${ROOT}/${name}.png`)
  .concat([0, 1, 2].flatMap((kind) => Array.from({ length: 8 }, (_, frame) => `${ROOT}/rocks/${kind}-${frame}.png`)));

const LIGHT = [255, 230, 172];
let sheet: { canvas: HTMLCanvasElement; pixels: ImageData } | null = null;
/**
 * The beam of a lighthouse, from the `lamp` to where it is lost: a wedge with a brighter heart. `angle` 0 is to the right; a quarter of a turn, towards us.
 */
export function beam(context: CanvasRenderingContext2D, angle: number, lamp: readonly [number, number]) {
  const [width, height] = SIZE;
  if (!sheet) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; sheet = { canvas, pixels: new ImageData(width, height) }; }
  const { canvas, pixels } = sheet, data = pixels.data; data.fill(0);
  const side = Math.cos(angle) < 0 ? -1 : 1, reach = Math.abs(Math.cos(angle)), towards = Math.sin(angle);
  if (reach >= 0.1) {
    const open = 0.05 + 0.34 * (1 - reach) ** 1.4, far = 60 + 380 * reach, strength = (towards > 0 ? 1 : 0.65) * Math.min(1, (reach - 0.1) / 0.25);
    for (let x = 0; x < width; x++) {
      const along = (x - lamp[0]) * side; if (along < 0) continue;
      const wide = 3 + along * open, middle = lamp[1] + along * 0.09 * Math.max(0.2, towards), left = Math.exp(-along / far) * strength;
      for (let y = Math.max(0, Math.round(middle - wide)); y < Math.min(height, Math.round(middle + wide)); y++) {
        const off = Math.abs(y - middle) / wide, light = left * (off < 0.34 ? 1 : off < 0.7 ? 0.62 : 0.3), step = Math.floor(light * 4 + orderedAt(x, y)), i = (y * width + x) * 4;
        if (step * 36 > data[i + 3]!) { [data[i], data[i + 1], data[i + 2]] = LIGHT as [number, number, number]; data[i + 3] = step * 36; }
      }
    }
  }
  canvas.getContext("2d")!.putImageData(pixels, 0, 0); context.drawImage(canvas, 0, 0);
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
