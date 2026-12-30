"use client";
import { useEffect, useRef } from "react";
import { shootingStarAt } from "@pointclick-engine/engine-core/advanced";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";
import own from "./lastLight.module.css";

const SIZE: [number, number] = [448, 252], /** The water, just before it gets darker. */ DEEPER = "#00293a";
const IMAGES = ["sky", "sea", "waves", "clouds-far", "clouds-near", "mist-far", "mist-near"].map((name) => `${ROOT}/${name}.png`)
  .concat([0, 1, 2].flatMap((kind) => Array.from({ length: 8 }, (_, frame) => `${ROOT}/rocks/${kind}-${frame}.png`)));

/** The lighthouse is out of the picture, on the side of the menu: from there, its beam goes over the sea. How many pictures it takes to go round, the same time as in the game. */
const LAMP: [number, number] = [470, 66], ROUND = 80, LIGHT = [255, 230, 172];
/** The order in which the pixels of a 4 x 4 cell light up: between two steps of light there is a pattern, as in the game (`Beam`). */
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
let sheet: { canvas: HTMLCanvasElement; pixels: ImageData } | null = null;
/** Its beam, from the lamp to where it is lost: a wedge with a brighter heart. */
function beam(context: CanvasRenderingContext2D, angle: number) {
  const [width, height] = SIZE;
  if (!sheet) { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; sheet = { canvas, pixels: new ImageData(width, height) }; }
  const { canvas, pixels } = sheet, data = pixels.data; data.fill(0);
  const reach = -Math.cos(angle), towards = Math.sin(angle);
  // Only what goes over the water; behind the lamp there is land.
  if (reach >= 0.1) {
    const open = 0.05 + 0.34 * (1 - reach) ** 1.4, far = 60 + 380 * reach, strength = (towards > 0 ? 1 : 0.65) * Math.min(1, (reach - 0.1) / 0.25);
    for (let x = 0; x < width; x++) {
      const along = LAMP[0] - x, wide = 3 + along * open, middle = LAMP[1] + along * 0.09 * Math.max(0.2, towards), left = Math.exp(-along / far) * strength;
      for (let y = Math.max(0, Math.round(middle - wide)); y < Math.min(height, Math.round(middle + wide)); y++) {
        const off = Math.abs(y - middle) / wide, light = left * (off < 0.34 ? 1 : off < 0.7 ? 0.62 : 0.3), step = Math.floor(light * 4 + ORDER[(y % 4) * 4 + (x % 4)]!), i = (y * width + x) * 4;
        if (step * 36 > data[i + 3]!) { [data[i], data[i + 1], data[i + 2]] = LIGHT as [number, number, number]; data[i + 3] = step * 36; }
      }
    }
  }
  canvas.getContext("2d")!.putImageData(pixels, 0, 0); context.drawImage(canvas, 0, 0);
}

/** Some stars, the same ones every time: [column, row, how bright, its moment]. */
const STARS = Array.from({ length: 46 }, (_, i) => { const n = (k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; return [Math.floor(n(1) * 448), Math.floor(n(2) ** 1.5 * 96) + 2, n(3) > 0.8 ? 1 : n(3) > 0.45 ? 0.6 : 0.35, n(4) * 60] as const; });

/** The actual sea, foam, mist and rocks of the pier, with no deck or building layer. */
export default function TitleSea({ still, beacon }: { still: boolean; beacon: boolean }) {
  const lit = useRef(beacon); useEffect(() => { lit.current = beacon; }, [beacon]);
  const draw = (context: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number) => {
    context.globalAlpha = 1;
    context.drawImage(images[0], 0, 0);
    context.fillStyle = "#cfe0f2"; for (const [x, y, bright, when] of STARS) { if (Math.hypot(x - 71, y - 33) < 34) continue; context.globalAlpha = bright > 0.5 && Math.floor(tick / 5 + when) % 11 === 0 ? bright * 0.4 : bright; context.fillRect(x, y, 1, 1); }
    { const fall = shootingStarAt(tick * 125, 38, 3); if (fall) for (let k = 0; k < 26 * Math.min(1, fall.life * 4); k++) { context.globalAlpha = k < 2 ? 1 : 0.7 * (1 - k / 26); context.fillRect(Math.round(fall.x * SIZE[0] - fall.direction[0] * k), Math.round(fall.y * SIZE[1] - fall.direction[1] * k), 1, 1); } }
    context.globalAlpha = 1;
    context.drawImage(images[3], -(Math.floor(tick / 56) % 448), 24);
    context.drawImage(images[4], -(Math.floor(tick / 32) % 448), 65);
    context.drawImage(images[1], 0, 123);
    // The water gets darker close by, with a swell and not along a straight line.
    context.fillStyle = DEEPER; for (let x = 0; x < SIZE[0]; x += 2) context.fillRect(x, 199, 2, Math.round(9 + 5 * Math.sin(x / 41 + tick / 90) + 3 * Math.sin(x / 15 - tick / 60)));
    context.globalAlpha = .72; context.drawImage(images[2], -(Math.floor(tick / 3) % 448), 123); context.globalAlpha = 1;
    const rock = (kind: number, x: number, y: number, pace: number) => {
      const image = images[7 + kind * 8 + Math.floor(tick / pace) % 8];
      context.drawImage(image, Math.round(x - image.naturalWidth / 2), y - image.naturalHeight);
    };
    // Where the sea ends is not seen: two banks of mist, one over the other, behind the last rocks.
    context.globalAlpha = .55; context.drawImage(images[5], -(Math.floor(tick / 40) % 448), 99); context.globalAlpha = .7; context.drawImage(images[5], -((Math.floor(tick / 28) + 190) % 448), 107); context.globalAlpha = 1;
    rock(2, 246, 151, 3); rock(2, 207, 134, 4); rock(2, 421, 150, 3);
    context.globalAlpha = .3; context.drawImage(images[5], -(Math.floor(tick / 24) % 448), 138); context.globalAlpha = 1;
    // Over the far water and its rocks, and behind the ones close by.
    if (lit.current) beam(context, (tick % ROUND) / ROUND * Math.PI * 2 + 2.6);
    rock(1, 385, 185, 2);
    context.globalAlpha = .25; context.drawImage(images[6], -(Math.floor(tick / 19) % 448), 212); context.globalAlpha = 1;
  };
  return <div className={own.titleSea} aria-hidden="true"><PixelAnimation size={SIZE} fps={8} images={IMAGES} draw={draw} still={still} data-testid="last-light-title-sea" /></div>;
}
