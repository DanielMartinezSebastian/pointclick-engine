"use client";
// Behind the title: the street by the Security building (room 6), with the city in the distance and Foster and Joey killing time.
import { useRef } from "react";
import { PixelAnimation, type PixelAnimationView } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { createPair, TITLE, TITLE_FPS, TITLE_SIZE, type TitleActor } from "../../../demo-content/bass-opening/title";
import theme from "./bass.module.css";

const ROOM = "/assets/demos/bass-full/s6", PEOPLE = "/assets/demos/bass/title";
/** What stands in front of them, the ladder and the railing, and the row where it starts. */
const FRONT_ROW = 40;
const IMAGES = [`${ROOM}.png`, `${ROOM}-mask-2.png`, `${PEOPLE}/foster.png`, `${PEOPLE}/joey.png`];
const SCALE: [number, number] = [5, 6];
/** How far they keep from the edge of what can be seen, in columns. */
const MARGIN = 16;
/** The rows they take up. */
const HEADS = 66, FEET = 128;

function person(ctx: CanvasRenderingContext2D, sheet: HTMLImageElement, { size, frames }: { size: number[]; frames: string[] }, { frame, x, y, flip }: TitleActor) {
  const [w, h] = size as [number, number];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sheet, frames.indexOf(frame) * w, 0, w, h, -w / 2, -h, w, h);
  ctx.restore();
}

/** `still`: without moving, behind some other notice. */
export function TitleBackdrop({ still = false }: { still?: boolean }) {
  const actors = useRef<ReturnType<typeof createPair> | null>(null), pair = () => (actors.current ??= createPair());
  const look = ({ from, to, place }: PixelAnimationView) => {
    const over = [...document.querySelectorAll(`.${theme.title} > :is(h1, section)`)].map((el) => { const box = el.getBoundingClientRect(); return { first: place(box.left, box.top), last: place(box.right, box.bottom) }; });
    pair().see(from + MARGIN, to - MARGIN, over.filter(({ first, last }) => last[1] > HEADS && first[1] < FEET).map(({ first, last }) => [first[0] - MARGIN, last[0] + MARGIN]));
  };
  const draw = (ctx: CanvasRenderingContext2D, [back, front, fosters, joeys]: readonly HTMLImageElement[]) => {
    const { foster, joey } = pair().tick();
    ctx.drawImage(back!, 0, 0, ...TITLE_SIZE);
    person(ctx, fosters!, TITLE.foster, foster);
    person(ctx, joeys!, TITLE.joey, joey);
    ctx.drawImage(front!, 0, FRONT_ROW, front!.naturalWidth / SCALE[0], front!.naturalHeight / SCALE[1]);
  };
  return <div className={theme.backdrop} aria-hidden="true"><PixelAnimation size={TITLE_SIZE} fps={TITLE_FPS} images={IMAGES} draw={draw} onLayout={look} still={still} data-testid="bass-title-scene" /></div>;
}
