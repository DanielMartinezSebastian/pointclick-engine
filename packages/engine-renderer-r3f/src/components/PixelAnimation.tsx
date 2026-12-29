"use client";

import { useRef, type CSSProperties } from "react";
import { useEffect } from "../game";

/** What part of the drawing can be seen, in its own columns and rows. */
export interface PixelAnimationView {
  from: number;
  to: number;
  /** Turns a point of the page into a column and a row of the drawing. */
  place(x: number, y: number): [column: number, row: number];
}

export interface PixelAnimationProps {
  /** Columns and rows of the drawing: the canvas has exactly those pixels, and the style sheet scales it. */
  size: [number, number];
  /** Drawings per second. */
  fps: number;
  /** Images it needs. Nothing is drawn until all of them have arrived; if one fails, nothing ever is. */
  images: readonly string[];
  /** Paints one step. `tick` counts from 0. Smoothing is off. */
  draw(ctx: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number): void;
  /** Before the first step and every time the canvas changes size: for characters that keep to what is on screen. */
  onLayout?(view: PixelAnimationView, canvas: HTMLCanvasElement): void;
  /** Only the first step. Someone who asks their system for less motion always gets this. */
  still?: boolean;
  className?: string;
  style?: CSSProperties;
  "data-testid"?: string;
}

const load = (url: string) => new Promise<HTMLImageElement>((done, failed) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = failed;
  image.src = url;
});

/**
 * A pixel art animation behind a menu: a title screen, a loading screen, credits. It is a plain canvas, without the engine's scene or WebGL,
 * so it shows up at once. The steps keep their pace: a slow device skips none, and a tab that comes back does not hurry to catch up.
 */
export function PixelAnimation({ size: [columns, rows], fps, images, draw, onLayout, still = false, className, style, "data-testid": testId }: PixelAnimationProps) {
  const ref = useRef<HTMLCanvasElement>(null), latest = useRef({ draw, onLayout });
  useEffect(() => { latest.current = { draw, onLayout }; });
  const urls = images.join("\n");
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const pace = 1000 / fps, quiet = still || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, last = 0, tick = 0, gone = false;
    const layout = () => {
      const { left, top, width, height } = canvas.getBoundingClientRect(), column = (x: number) => ((x - left) / width) * columns;
      if (!width || !height) return;
      latest.current.onLayout?.({ from: Math.max(0, column(0)), to: Math.min(columns, column(window.innerWidth)), place: (x, y) => [column(x), ((y - top) / height) * rows] }, canvas);
    };
    const watch = new ResizeObserver(layout);
    void Promise.all(urls.split("\n").filter(Boolean).map(load)).then((loaded) => {
      if (gone) return;
      watch.observe(canvas);
      layout();
      const step = () => { ctx.imageSmoothingEnabled = false; latest.current.draw(ctx, loaded, tick); tick += 1; };
      step();
      if (quiet) return;
      const loop = (time: number) => {
        frame = requestAnimationFrame(loop);
        if (time - last < pace) return;
        last = time - last > 2 * pace ? time : last + pace;
        step();
      };
      frame = requestAnimationFrame(loop);
    }, () => undefined);
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); };
  }, [urls, fps, still, columns, rows]);
  return <canvas ref={ref} width={columns} height={rows} className={className} style={{ imageRendering: "pixelated", ...style }} aria-hidden="true" data-testid={testId} />;
}
