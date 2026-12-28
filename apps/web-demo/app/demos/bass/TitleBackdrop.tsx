"use client";
// Fondo del inicio: la primera sala, con Foster y Joey entretenidos en la pasarela mientras se decide qué hacer.
import { useEffect, useRef } from "react";
import { createPair, TITLE, TITLE_FPS, TITLE_SIZE, type TitleActor } from "../../../demo-content/bass-opening/title";
import theme from "./bass.module.css";

const ROOMS = "/assets/demos/bass-opening/rooms", PEOPLE = "/assets/demos/bass/title";
/** El primer plano de la sala (la tubería, el techo) y la fila donde empieza cada pieza. */
const FRONT: [file: string, row: number][] = [["s0-mask-1", 0], ["s0-mask-2", 8]];
const SCALE: [number, number] = [5, 6];
/** Lo que se apartan del borde de lo que se ve, en columnas. */
const MARGIN = 16;
/** Filas entre las que se les ve. */
const HEADS = 42, FEET = 92;
const load = (url: string) => new Promise<HTMLImageElement>((done, failed) => { const image = new Image(); image.onload = () => done(image); image.onerror = failed; image.src = url; });

/** `still`: sin moverse, detrás de otro aviso. */
export function TitleBackdrop({ still = false }: { still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const [columns, rows] = TITLE_SIZE, pair = createPair(), quiet = still || matchMedia("(prefers-reduced-motion: reduce)").matches, tick = 1000 / TITLE_FPS;
    let frame = 0, last = 0, gone = false;
    const look = () => {
      const { left, top, width, height } = canvas.getBoundingClientRect(), column = (px: number) => ((px - left) / width) * columns, heads = top + (HEADS / rows) * height, feet = top + (FEET / rows) * height;
      const over = [...document.querySelectorAll(`.${theme.title} > :is(h1, section)`)].map((el) => el.getBoundingClientRect()).filter((box) => box.bottom > heads && box.top < feet);
      pair.see(Math.max(0, column(0)) + MARGIN, Math.min(columns, column(window.innerWidth)) - MARGIN, over.map((box) => [column(box.left) - MARGIN, column(box.right) + MARGIN]));
    };
    const watch = new ResizeObserver(look);
    void Promise.all([`${ROOMS}/s0.png`, ...FRONT.map(([file]) => `${ROOMS}/${file}.png`), `${PEOPLE}/foster.png`, `${PEOPLE}/joey.png`].map(load)).then(([back, ...rest]) => {
      if (gone) return;
      const joeySheet = rest.pop()!, fosterSheet = rest.pop()!;
      watch.observe(canvas);
      look();
      const person = (sheet: HTMLImageElement, { size, frames }: { size: number[]; frames: string[] }, { frame: name, x, y, flip }: TitleActor) => {
        const [w, h] = size as [number, number];
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(sheet, frames.indexOf(name) * w, 0, w, h, -w / 2, -h, w, h);
        ctx.restore();
      };
      const draw = () => {
        const { foster, joey } = pair.tick();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(back!, 0, 0, columns, rows);
        person(fosterSheet, TITLE.foster, foster);
        person(joeySheet, TITLE.joey, joey);
        rest.forEach((piece, i) => ctx.drawImage(piece, 0, FRONT[i]![1], piece.naturalWidth / SCALE[0], piece.naturalHeight / SCALE[1]));
      };
      draw();
      if (quiet) return;
      const loop = (time: number) => { frame = requestAnimationFrame(loop); if (time - last < tick) return; last = time - last > 2 * tick ? time : last + tick; draw(); };
      frame = requestAnimationFrame(loop);
    }, () => undefined);
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); };
  }, [still]);
  return <div className={theme.backdrop} aria-hidden="true"><canvas ref={ref} width={TITLE_SIZE[0]} height={TITLE_SIZE[1]} data-testid="bass-title-scene" /></div>;
}
