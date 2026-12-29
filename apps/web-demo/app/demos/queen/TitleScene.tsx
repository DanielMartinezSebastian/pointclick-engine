"use client";
// Behind the title: the jungle pond with its waterfall, and Joe passing the time while the player makes up their mind.
import { useRef } from "react";
import { PixelAnimation, type PixelAnimationView } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ASSETS } from "../../../demo-content/queen";
import { createStroll, TITLE, TITLE_SIZE, type Cut } from "../../../demo-content/queen/title";
import own from "./queen.module.css";

/** One step of the game lasts 100 ms. */
const FPS = 10;
/** How far Joe keeps from the edge of what can be seen, in columns. */
const MARGIN = 14;
const IMAGES = ["r11/back", "title/scenery", "title/joe"].map((name) => `${ASSETS}/${name}.png`);

export function TitleScene() {
  const joe = useRef<ReturnType<typeof createStroll> | null>(null), stroll = () => (joe.current ??= createStroll());
  const look = ({ from, to, place }: PixelAnimationView, canvas: HTMLCanvasElement) => {
    const menu = canvas.nextElementSibling?.lastElementChild?.getBoundingClientRect();
    stroll().see(from + MARGIN, to - MARGIN, menu && [place(menu.left, 0)[0] - MARGIN, place(menu.right, 0)[0] + MARGIN]);
  };
  const draw = (ctx: CanvasRenderingContext2D, [back, scenery, people]: readonly HTMLImageElement[], tick: number) => {
    const now = stroll().tick(), size = now.size / 100, [from, w, h, hx, hy] = TITLE.joe[now.pose] as Cut;
    const things = TITLE.pieces.map(({ foot, draws }) => {
      let left = tick % draws.reduce((sum, [, hold]) => sum + hold, 0);
      const [name, , x, y] = draws.find(([, hold]) => (left -= hold) < 0)!, [sx, sw, sh] = TITLE.scenery[name] as Cut;
      return { foot, paint: () => ctx.drawImage(scenery!, sx, 0, sw, sh, x, y, sw, sh) };
    });
    things.push({ foot: now.y, paint: () => {
      ctx.save();
      ctx.translate(Math.round(now.x), Math.round(now.y));
      if (now.flip) ctx.scale(-1, 1);
      ctx.drawImage(people!, from, 0, w, h, Math.round(-hx * size), Math.round(-hy * size), Math.round(w * size), Math.round(h * size));
      ctx.restore();
    } });
    ctx.drawImage(back!, 0, 0, ...TITLE_SIZE);
    for (const { paint } of things.sort((a, b) => a.foot - b.foot)) paint();
  };
  return <PixelAnimation className={own.titleScene} size={TITLE_SIZE} fps={FPS} images={IMAGES} draw={draw} onLayout={look} data-testid="queen-title-scene" />;
}
