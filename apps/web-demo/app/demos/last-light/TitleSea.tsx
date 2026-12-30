"use client";
import { shootingStarAt } from "@pointclick-engine/engine-core/advanced";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { clouds, DEEPER, IMAGES, nearMist, nearSea, SIZE, stars, TALL } from "./seaDrawing";
import own from "./lastLight.module.css";

/** The actual sea, foam, mist and rocks of the pier, with no deck or building layer. */
export default function TitleSea({ still, tall }: { still: boolean; tall: boolean }) {
  const draw = (context: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number) => {
    context.globalAlpha = 1;
    context.drawImage(images[0], 0, 0);
    stars(context, tick);
    { const fall = shootingStarAt(tick * 125, 38, 3); if (fall) for (let k = 0; k < 26 * Math.min(1, fall.life * 4); k++) { context.globalAlpha = k < 2 ? 1 : 0.7 * (1 - k / 26); context.fillRect(Math.round(fall.x * SIZE[0] - fall.direction[0] * k), Math.round(fall.y * SIZE[1] - fall.direction[1] * k), 1, 1); } }
    context.globalAlpha = 1;
    clouds(context, images, tick);
    context.drawImage(images[1], 0, 123);
    // The water gets darker close by, with a swell and not along a straight line.
    context.fillStyle = DEEPER; for (let x = 0; x < SIZE[0]; x += 2) context.fillRect(x, 199, 2, Math.round(9 + 5 * Math.sin(x / 41 + tick / 90) + 3 * Math.sin(x / 15 - tick / 60)));
    context.globalAlpha = .72; context.drawImage(images[2], -(Math.floor(tick / 3) % 448), 123); context.globalAlpha = 1;
    nearSea(context, tick);
    const rock = (kind: number, x: number, y: number, pace: number) => {
      const image = images[7 + kind * 8 + Math.floor(tick / pace) % 8];
      context.drawImage(image, Math.round(x - image.naturalWidth / 2), y - image.naturalHeight);
    };
    // Where the sea ends is not seen: two banks of mist, one over the other, behind the last rocks.
    context.globalAlpha = .55; context.drawImage(images[5], -(Math.floor(tick / 40) % 448), 99); context.globalAlpha = .7; context.drawImage(images[5], -((Math.floor(tick / 28) + 190) % 448), 107); context.globalAlpha = 1;
    rock(2, 246, 151, 3); rock(2, 207, 134, 4); rock(2, 421, 150, 3);
    context.globalAlpha = .3; context.drawImage(images[5], -(Math.floor(tick / 24) % 448), 138); context.globalAlpha = 1;
    rock(1, 385, 185, 2);
    context.globalAlpha = .25; context.drawImage(images[6], -(Math.floor(tick / 19) % 448), 212); context.globalAlpha = 1;
    nearMist(context, images[6]!, tick);
  };
  return <div className={own.titleSea} data-tall={tall || undefined} aria-hidden="true"><PixelAnimation size={tall ? TALL : SIZE} fps={8} images={IMAGES} draw={draw} still={still} data-testid="last-light-title-sea" /></div>;
}
