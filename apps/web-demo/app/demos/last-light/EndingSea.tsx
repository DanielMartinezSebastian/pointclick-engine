"use client";
import { useEffect, useState } from "react";
import { shootingStarAt } from "@pointclick-engine/engine-core/advanced";
import { PixelAnimation } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ROOT } from "../../../demo-content/last-light/robot";
import { beam, bearing, clouds, DEEPER, IMAGES, litSea, nearMist, nearSea, reached, SIZE, stars, TALL } from "./seaDrawing";
import own from "./lastLight.module.css";

/** Where the lighthouse stands (the middle of its foot), its lamp, and how many pictures its light takes to go round. */
const FOOT: [number, number] = [118, 207], LAMP: [number, number] = [FOOT[0] + 20, FOOT[1] - 143], /** The water right under the lamp. */ UNDER: [number, number] = [LAMP[0], FOOT[1]], ROUND = 88;
/** The ship goes home: from where she is seen first, one column every so many pictures. */
const SHIP = { from: 214, line: 137, pace: 7 };
const PICTURES = IMAGES.concat(["lighthouse", "ship/far-west"].flatMap((name) => Array.from({ length: 8 }, (_, i) => `${ROOT}/${name.includes("/") ? `${name}-${i}` : `${name}/${i}`}.png`)), `${ROOT}/mist-pier.png`), LIGHTHOUSE = IMAGES.length, BOAT = LIGHTHOUSE + 8, THICK = BOAT + 8;
/** From the lamp to the whole of it, before the credits come, and how long each of them stays (ms). They are the same as in the style sheet. */
const FILM_MS = 9000, CREDIT_MS = 4800;

function draw(context: CanvasRenderingContext2D, images: readonly HTMLImageElement[], tick: number) {
  const angle = (tick % ROUND) / ROUND * Math.PI * 2 + 0.6, towards = Math.sin(angle) > 0, image = images[LIGHTHOUSE + Math.floor(tick / 3) % 8]!, boat = images[BOAT + Math.floor(tick / 2) % 8]!;
  const mist = (n: number, pace: number, shift: number, y: number, alpha: number) => { context.globalAlpha = alpha; context.drawImage(images[n]!, -((Math.floor(tick / pace) + shift) % 448), y); context.globalAlpha = 1; };
  context.globalAlpha = 1;
  context.drawImage(images[0]!, 0, 0);
  stars(context, tick);
  const fall = shootingStarAt(tick * 125, 38, 3);
  if (fall) for (let k = 0; k < 26 * Math.min(1, fall.life * 4); k++) { context.globalAlpha = k < 2 ? 1 : 0.7 * (1 - k / 26); context.fillRect(Math.round(fall.x * SIZE[0] - fall.direction[0] * k), Math.round(fall.y * SIZE[1] - fall.direction[1] * k), 1, 1); }
  context.globalAlpha = 1;
  clouds(context, images, tick);
  context.drawImage(images[1]!, 0, 123);
  context.fillStyle = DEEPER;
  for (let x = 0; x < SIZE[0]; x += 2) context.fillRect(x, 199, 2, SIZE[1] - 199 - Math.round(40 - 5 * Math.sin(x / 41 + tick / 90) - 3 * Math.sin(x / 15 - tick / 60)));
  nearSea(context, tick);
  mist(5, 40, 0, 99, .55);
  // She goes away from the rocks, with her bow to the open sea.
  const at = SHIP.from + Math.floor(tick / SHIP.pace);
  if (at < SIZE[0] + 40) {
    context.save(); context.translate(at, 0); context.scale(-1, 1);
    const place = [-Math.round(boat.naturalWidth / 2), SHIP.line - boat.naturalHeight] as const, lit = Math.round(reached(angle, bearing([at, SHIP.line], UNDER)) * 5) / 3;
    context.drawImage(boat, ...place);
    // The light finds her as it goes by.
    context.globalCompositeOperation = "lighter"; for (let left = lit; left > 0; left--) { context.globalAlpha = Math.min(1, left); context.drawImage(boat, ...place); }
    context.restore();
  }
  context.globalAlpha = .72; context.drawImage(images[2]!, -(Math.floor(tick / 3) % 448), 123); context.globalAlpha = 1;
  litSea(context, angle, UNDER, undefined, FOOT[1]);
  mist(5, 28, 190, 107, .5);
  // The rock stands in the mist: a bank behind it, and two before its foot, each at its own pace.
  mist(THICK, 34, 260, 146, .55);
  // Its light goes round: behind the tower, and then before it.
  if (!towards) beam(context, angle, LAMP);
  context.drawImage(image, Math.round(FOOT[0] - image.naturalWidth / 2), FOOT[1] - image.naturalHeight);
  if (towards) beam(context, angle, LAMP);
  lamp(context, Math.max(0, Math.sin(angle)) ** 6);
  mist(THICK, 20, 120, 157, .85);
  mist(THICK, 11, 330, 170, 1);
  // On this side of the rock it lights the mist that lies on the water.
  litSea(context, angle, UNDER, FOOT[1]);
  mist(6, 7, 40, 212, .5);
  nearMist(context, images[6]!, tick);
}

/** The lamp itself, that dazzles when it looks at us. In flat rings. */
function lamp(context: CanvasRenderingContext2D, facing: number) {
  context.fillStyle = "#ffe6ac";
  for (const [radius, alpha] of [[7 + 26 * facing, .16], [5 + 15 * facing, .28], [3 + 7 * facing, .9]] as const) {
    context.globalAlpha = alpha;
    for (let y = -Math.floor(radius); y <= radius; y++) { const half = Math.floor(Math.sqrt(radius * radius - y * y)); context.fillRect(LAMP[0] - half, LAMP[1] + y, half * 2 + 1, 1); }
  }
  context.globalAlpha = 1;
}

/**
 * Where the end is: `film`, the number of the credit that is seen, or `menu`. A click or a key goes on to the next; Escape, straight to the menu. Without movement there is no film, and the
 * credits are still there to be read.
 */
export function useEnding(over: boolean, still: boolean, credits: number): "film" | "menu" | number {
  const [stage, setStage] = useState<"film" | "menu" | number>(!over ? "menu" : still ? 0 : "film");
  useEffect(() => {
    if (stage === "menu") return;
    const next = () => setStage((now) => (now === "menu" ? now : now === "film" ? 0 : now + 1 < credits ? now + 1 : "menu")), timer = setTimeout(next, stage === "film" ? FILM_MS : CREDIT_MS);
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setStage("menu"); else if (!event.repeat) next(); };
    // The click that went to sleep, or the one before, is not the one that goes on.
    const ready = setTimeout(() => { window.addEventListener("pointerdown", next); window.addEventListener("keydown", key); }, 600);
    return () => { clearTimeout(timer); clearTimeout(ready); window.removeEventListener("pointerdown", next); window.removeEventListener("keydown", key); };
  }, [stage, credits]);
  return stage;
}

/** The end: the lighthouse, lit, and the ship on her way home. */
export default function EndingSea({ film, still, tall }: { tall: boolean; /** The camera is still going back from the lamp. */ film: boolean; still: boolean }) {
  return <div className={own.titleSea} data-ending={film ? "film" : "menu"} data-tall={tall || undefined} aria-hidden="true"><PixelAnimation size={tall ? TALL : SIZE} fps={8} images={PICTURES} draw={draw} still={still} data-testid="last-light-ending" /></div>;
}
