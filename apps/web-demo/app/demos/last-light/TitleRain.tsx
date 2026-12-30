"use client";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { SIZE, TALL } from "./seaDrawing";
import own from "./lastLight.module.css";

const [W] = SIZE, FPS = 30;
/** Few drops, smaller and dimmer far away. */
const DROPS = Array.from({ length: 110 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % TALL[1], near: i % 4 === 0 }));
const draw = (context: CanvasRenderingContext2D, _: readonly HTMLImageElement[], tick: number) => {
  const H = context.canvas.height; context.clearRect(0, 0, W, H);
  for (const { x: from, y: top, near } of H > SIZE[1] ? DROPS : DROPS.slice(0, 70)) {
    const length = near ? 5 : 2, fall = near ? 180 : 90, drift = near ? 0.35 : 0.3, y = (top + (tick / FPS) * fall) % (H + 8), x = (from - y * drift + W * 2) % W;
    context.fillStyle = near ? "rgba(200, 228, 240, .7)" : "rgba(150, 190, 206, .45)";
    for (let k = 0; k < length; k++) context.fillRect(Math.round(x - k * drift), Math.round(y + k), 1, 1);
  }
};

/** Rain in the pixels of the sea behind it: flat, with no soft edges. It stops when the title does. */
export default function TitleRain({ still, tall }: { still: boolean; tall: boolean }) {
  return <div className={own.titleRain} data-tall={tall || undefined} aria-hidden="true"><PixelAnimation size={tall ? TALL : SIZE} fps={FPS} images={[]} draw={draw} still={still} data-testid="last-light-title-rain" /></div>;
}
