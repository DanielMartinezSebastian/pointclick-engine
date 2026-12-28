"use client";
// El fondo de la portada: la charca de la selva con su cascada, y Joe entretenido mientras se decide qué hacer.
import { useEffect, useRef } from "react";
import { ASSETS } from "../../../demo-content/queen";
import { createStroll, TITLE, TITLE_SIZE, type Cut } from "../../../demo-content/queen/title";
import own from "./queen.module.css";

/** Un paso del juego. */
const TICK_MS = 100;
/** Lo que Joe se aparta del borde de lo que se ve, en columnas. */
const MARGIN = 14;
const load = (name: string) => new Promise<HTMLImageElement>((done, failed) => { const image = new Image(); image.onload = () => done(image); image.onerror = failed; image.src = `${ASSETS}/${name}.png`; });

export function TitleScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const [columns, rows] = TITLE_SIZE, joe = createStroll(), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, last = 0, tick = 0, gone = false;
    // El lienzo cubre la ventana: de lado puede quedar parte fuera.
    const look = () => {
      const { width, left } = canvas.getBoundingClientRect(), menu = canvas.nextElementSibling?.lastElementChild?.getBoundingClientRect(), column = (px: number) => ((px - left) / width) * columns, seen = Math.min(columns, (window.innerWidth / width) * columns), side = (columns - seen) / 2;
      joe.see(side + MARGIN, columns - side - MARGIN, menu && [column(menu.left) - MARGIN, column(menu.right) + MARGIN]);
    };
    const watch = new ResizeObserver(look);
    void Promise.all([load("r11/back"), load("title/scenery"), load("title/joe")]).then(([back, scenery, people]) => {
      if (gone) return;
      watch.observe(canvas);
      look();
      const draw = () => {
        const now = joe.tick(), size = now.size / 100, [from, w, h, hx, hy] = TITLE.joe[now.pose] as Cut;
        const things = TITLE.pieces.map(({ foot, draws }) => {
          let left = tick % draws.reduce((sum, [, hold]) => sum + hold, 0);
          const [name, , x, y] = draws.find(([, hold]) => (left -= hold) < 0)!, [sx, sw, sh] = TITLE.scenery[name] as Cut;
          return { foot, paint: () => ctx.drawImage(scenery, sx, 0, sw, sh, x, y, sw, sh) };
        });
        things.push({ foot: now.y, paint: () => {
          ctx.save();
          ctx.translate(Math.round(now.x), Math.round(now.y));
          if (now.flip) ctx.scale(-1, 1);
          ctx.drawImage(people, from, 0, w, h, Math.round(-hx * size), Math.round(-hy * size), Math.round(w * size), Math.round(h * size));
          ctx.restore();
        } });
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(back, 0, 0, columns, rows);
        for (const { paint } of things.sort((a, b) => a.foot - b.foot)) paint();
        tick++;
      };
      draw();
      if (still) return;
      const loop = (time: number) => { frame = requestAnimationFrame(loop); if (time - last < TICK_MS) return; last = time - last > 2 * TICK_MS ? time : last + TICK_MS; draw(); };
      frame = requestAnimationFrame(loop);
    }, () => undefined);
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); };
  }, []);
  return <canvas ref={ref} className={own.titleScene} width={TITLE_SIZE[0]} height={TITLE_SIZE[1]} aria-hidden="true" data-testid="queen-title-scene" />;
}
