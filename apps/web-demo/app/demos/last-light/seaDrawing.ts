// What the sea of the title and that of the end have in common: the pictures, the stars, the clouds and the light of the lighthouse. In pixels of `SIZE`.
import { orderedAt } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";

export const SIZE: [number, number] = [448, 252], /** For a screen held upright: the same picture, with the water going on towards us. */ TALL: [number, number] = [448, 360], /** The water, just before it gets darker. */ DEEPER = "#00293a";
/** The sky, the sea, the waves, two belts of clouds and two of mist; and the rocks, eight pictures of each. */
export const IMAGES = ["sky", "sea", "waves", "clouds-far", "clouds-near", "mist-far", "mist-near"].map((name) => `${ROOT}/${name}.png`)
  .concat([0, 1, 2].flatMap((kind) => Array.from({ length: 8 }, (_, frame) => `${ROOT}/rocks/${kind}-${frame}.png`)));

const LIGHT = [255, 230, 172] as const, /** The row of the horizon. */ HORIZON = 123;
let sheet: { canvas: HTMLCanvasElement; pixels: ImageData; light: Float32Array } | null = null;
/** Light worked out pixel by pixel, painted in flat steps of `alpha` with the pattern of the game between one and the next. */
function paint(context: CanvasRenderingContext2D, alpha: number, work: (light: Float32Array) => void) {
  const [width] = SIZE, { height } = context.canvas;
  if (sheet?.canvas.height !== height) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; sheet = { canvas, pixels: new ImageData(width, height), light: new Float32Array(width * height) }; }
  const { canvas, pixels: { data }, light } = sheet;
  light.fill(0); work(light);
  for (let i = 0; i < light.length; i++) {
    const step = light[i]! > 0.02 ? Math.min(4, Math.floor((1 - Math.exp(-light[i]!)) * 4.6 + orderedAt(i % width, Math.floor(i / width)))) : 0;
    data[i * 4] = LIGHT[0]; data[i * 4 + 1] = LIGHT[1]; data[i * 4 + 2] = LIGHT[2]; data[i * 4 + 3] = step * alpha;
  }
  canvas.getContext("2d")!.putImageData(sheet.pixels, 0, 0); context.drawImage(canvas, 0, 0);
}

/** How far from us the lighthouse is, in pixels of its picture: what has turned towards us is bigger and further apart, and what goes away gets closer to the horizon. */
const AWAY = 230, /** How wide the beam opens. */ OPENS = 0.075;
/** How far something is, in distances to the lighthouse, `along` pixels away from it that way. The air and the water take it from here, so that the light falls right under its beam. */
const depthOf = (angle: number, along: number) => 1 - (along * Math.sin(angle)) / AWAY;

/**
 * The beam of a lighthouse in the damp air, from the `lamp`. `angle` 0 is to the right; a quarter of a turn, towards us. It is a cone with depth: seen from the side it is a long
 * wedge; as it turns away it goes down to the horizon, and towards us it opens and passes over our heads. It is never cut.
 */
export function beam(context: CanvasRenderingContext2D, angle: number, lamp: readonly [number, number]) {
  const [width, height] = SIZE, across = Math.cos(angle), towards = Math.sin(angle);
  paint(context, 36, (light) => {
    // The cone is a row of soft balls, each one bigger and thinner than the one before.
    for (let along = 4, size = 3; along < 700; along += size * 0.5, size = 3 + along * OPENS) {
      const depth = depthOf(angle, along); if (depth < 0.3) break;
      // Mist gives more light forwards than back; close to us, it is over our heads.
      const x = lamp[0] + (along * across) / depth, y = HORIZON + (lamp[1] - HORIZON) / depth, strength = 0.42 * Math.exp(-along / 230) * (1 + 0.45 * towards) * Math.min(1, (depth - 0.3) * 4), reach = (size * 1.7) / depth;
      if (x < -reach || x > width + reach) break;
      for (let row = Math.max(0, Math.ceil(y - reach)); row <= Math.min(height - 1, y + reach); row++) for (let column = Math.max(0, Math.ceil(x - reach)); column <= Math.min(width - 1, x + reach); column++) {
        const near = 1 - ((column - x) ** 2 + (row - y) ** 2) / (reach * reach);
        if (near > 0) light[row * width + column]! += strength * near * near;
      }
    }
  });
}

/** Which way something on the water is from a lighthouse with its foot at `foot`, and how far, in pixels of its picture: `depthOf`, the other way round. */
export function bearing([x, y]: readonly [number, number], foot: readonly [number, number]): { angle: number; far: number } {
  const depth = (foot[1] - HORIZON) / Math.max(1.5, y - HORIZON), right = (x - foot[0]) * depth, near = (1 - depth) * AWAY;
  return { angle: Math.atan2(near, right), far: Math.hypot(right, near) };
}
/** How much of a beam that points to `angle` gets to something. */
export function reached(angle: number, { angle: at, far }: { angle: number; far: number }): number {
  const off = Math.atan2(Math.sin(angle - at), Math.cos(angle - at));
  // As wide as the beam, and close to the rock, where it is a thread, no less than that.
  return Math.exp(-((off / (0.11 + 8 / (far + 40))) ** 2)) * Math.exp(-far / 700) * Math.min(1, far / 40);
}
/** The sea under the beam, from row `from` to row `to`: a patch of light that runs over the water with it. */
export function litSea(context: CanvasRenderingContext2D, angle: number, foot: readonly [number, number], from = HORIZON + 2, to = context.canvas.height) {
  const [width] = SIZE;
  paint(context, 24, (light) => {
    for (let y = from; y < to; y++) for (let x = 0; x < width; x++) {
      const place = bearing([x, y], foot);
      // Broken in strokes, like all the light on this sea.
      light[y * width + x] = reached(angle, place) * (1.1 + 0.8 * Math.sin(x / 7 + y * 1.9) * Math.sin(y * 0.9 - x / 23));
    }
  });
}

/** The swell from where the usual picture ends: [how far down it begins, how high it is, how long, how fast, its colour and that of its crest]. The closer, the bigger and the darker. */
const SWELL = [[222, 3, 21, 34, "#03394d", "#2b7088"], [243, 4, 27, 29, "#023246", "#256479"], [268, 5, 36, 24, "#022a3c", "#1f586d"], [297, 7, 48, 20, "#012232", "#1a4c61"], [330, 8, 62, 17, "#011a28", "#164155"]] as const;
/** The water close to us, on a screen held upright: swell, foam on the crests, and the rain falling on it. On the usual picture it does nothing. */
export function nearSea(context: CanvasRenderingContext2D, tick: number) {
  const { width, height } = context.canvas; if (height <= SIZE[1]) return;
  SWELL.forEach(([top, high, long, pace, water, crest], i) => {
    const at = (x: number) => Math.round(top + high * Math.sin(x / long + tick / pace + i * 2.1) + high * 0.55 * Math.sin(x / (long * 0.37) - tick / (pace * 0.8) + i));
    for (let x = 0; x < width; x += 2) {
      const y = at(x), foam = Math.sin(x / (long * 0.5) + i * 5 + tick / (pace * 1.6)) + Math.sin(x / 9.7 - tick / 21 + i);
      context.fillStyle = water; context.fillRect(x, y, 2, height - y);
      context.fillStyle = foam > 1.35 ? "#8fc6d4" : crest; context.fillRect(x, y, 2, foam > 1.35 ? 2 : 1);
      // A second stroke lower on each wave, broken.
      if (foam < -0.7) { context.fillStyle = crest; context.fillRect(x, y + 7 + i * 3, 2, 1); }
    }
  });
  // Where each drop falls: a speck, and a ring that opens and goes. Closer ones are bigger.
  for (let i = 0; i < 64; i++) {
    const clock = tick + i * 7, life = clock % 9, turn = Math.floor(clock / 9), n = (k: number) => { const v = Math.sin((i * 31 + turn * 17) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    if (life > 3) continue;
    const y = Math.round(232 + n(1) ** 0.8 * (height - 236)), x = Math.round(n(2) * width), wide = Math.round(((y - 200) / 90 + 1) * life);
    context.fillStyle = life === 0 ? "#d6edf3" : life === 1 ? "#7fb4c4" : "#3f7488";
    if (life === 0) context.fillRect(x, y - 2, 1, 3); else { context.fillRect(x - wide - 1, y, 2, 1); context.fillRect(x + wide, y, 2, 1); if (life < 3) context.fillRect(x - Math.floor(wide / 2), y + 1, wide, 1); }
  }
}
/** Mist that goes by close to us, over that water. */
export function nearMist(context: CanvasRenderingContext2D, mist: HTMLImageElement, tick: number) {
  if (context.canvas.height <= SIZE[1]) return;
  for (const [y, pace, shift, alpha, scale] of [[236, 9, 40, 0.34, 1], [262, 6, 250, 0.3, 2], [304, 4, 120, 0.4, 2]] as const) {
    context.globalAlpha = alpha; const w = mist.naturalWidth * scale, x = -((Math.floor(tick / pace) + shift) * 1 % (w / 2)); context.drawImage(mist, x, y, w, mist.naturalHeight * scale);
  }
  context.globalAlpha = 1;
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
