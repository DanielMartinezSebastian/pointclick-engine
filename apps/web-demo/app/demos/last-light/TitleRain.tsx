"use client";
import { useEffect, useRef } from "react";
import own from "./lastLight.module.css";

const W = 448, H = 252;
/** Few drops, smaller and dimmer far away. `depth` 0 is far, 1 is near. */
const DROPS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, depth: i % 4 === 0 ? 1 : 0, speed: 1 }));

/** Rain in the pixels of the sea behind it: flat, with no soft edges. It stops when the title does. */
export default function TitleRain({ still }: { still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    let request = 0, last = 0, time = 0;
    const draw = () => {
      context.clearRect(0, 0, W, H);
      for (const drop of DROPS) {
        const near = drop.depth === 1, length = near ? 5 : 2, fall = near ? 180 : 90, drift = near ? .35 : .3;
        const y = (drop.y + time * fall) % (H + 8), x = (drop.x - y * drift + W * 2) % W;
        context.fillStyle = near ? "rgba(200, 228, 240, .7)" : "rgba(150, 190, 206, .45)";
        for (let k = 0; k < length; k++) context.fillRect(Math.round(x - k * drift), Math.round(y + k), 1, 1);
      }
    };
    const tick = (now: number) => {
      if (last && !document.hidden) time += Math.min(.1, (now - last) / 1000);
      last = now; draw(); request = requestAnimationFrame(tick);
    };
    draw();
    if (!still) request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [still]);
  return <div className={own.titleRain} aria-hidden="true"><canvas ref={canvas} width={W} height={H} data-testid="last-light-title-rain" /></div>;
}
