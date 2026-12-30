"use client";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import own from "./lastLight.module.css";

const W = 448, H = 252, FPS = 30;
/** Few drops, smaller and dimmer far away. */
const DROPS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, near: i % 4 === 0 }));
const draw = (context: CanvasRenderingContext2D, _: readonly HTMLImageElement[], tick: number) => {
  context.clearRect(0, 0, W, H);
  for (const { x: from, y: top, near } of DROPS) {
    const length = near ? 5 : 2, fall = near ? 180 : 90, drift = near ? 0.35 : 0.3, y = (top + (tick / FPS) * fall) % (H + 8), x = (from - y * drift + W * 2) % W;
    context.fillStyle = near ? "rgba(200, 228, 240, .7)" : "rgba(150, 190, 206, .45)";
    for (let k = 0; k < length; k++) context.fillRect(Math.round(x - k * drift), Math.round(y + k), 1, 1);
  }
};

/** Rain in the pixels of the sea behind it: flat, with no soft edges. It stops when the title does. */
export default function TitleRain({ still }: { still: boolean }) {
  return <div className={own.titleRain} aria-hidden="true"><PixelAnimation size={[W, H]} fps={FPS} images={[]} draw={draw} still={still} data-testid="last-light-title-rain" /></div>;
}
