"use client";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";
import own from "./lastLight.module.css";

const SIZE: [number, number] = [448, 252];
const IMAGES = ["sky", "sea", "waves", "clouds-far", "clouds-near", "mist-far", "mist-near"].map((name) => `${ROOT}/${name}.png`)
  .concat([0, 1, 2].flatMap((kind) => Array.from({ length: 8 }, (_, frame) => `${ROOT}/rocks/${kind}-${frame}.png`)));

/** The actual sea, foam, mist and rocks of the pier, with no deck or building layer. */
export default function TitleSea({ still }: { still: boolean }) {
  const draw = (context: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number) => {
    context.globalAlpha = 1;
    context.drawImage(images[0], 0, 0);
    context.drawImage(images[3], -(Math.floor(tick / 56) % 448), 24);
    context.drawImage(images[4], -(Math.floor(tick / 32) % 448), 65);
    context.drawImage(images[1], 0, 123);
    context.globalAlpha = .72; context.drawImage(images[2], -(Math.floor(tick / 3) % 448), 123); context.globalAlpha = 1;
    const rock = (kind: number, x: number, y: number, pace: number) => {
      const image = images[7 + kind * 8 + Math.floor(tick / pace) % 8];
      context.drawImage(image, Math.round(x - image.naturalWidth / 2), y - image.naturalHeight);
    };
    rock(2, 246, 151, 3); rock(2, 207, 134, 4); rock(2, 421, 150, 3);
    context.globalAlpha = .3; context.drawImage(images[5], -(Math.floor(tick / 24) % 448), 138); context.globalAlpha = 1;
    rock(1, 385, 185, 2); rock(0, 89, 237, 2); rock(0, 436, 236, 2);
    context.globalAlpha = .25; context.drawImage(images[6], -(Math.floor(tick / 19) % 448), 212); context.globalAlpha = 1;
  };
  return <div className={own.titleSea} aria-hidden="true"><PixelAnimation size={SIZE} fps={8} images={IMAGES} draw={draw} still={still} data-testid="last-light-title-sea" /></div>;
}
