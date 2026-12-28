import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { ASSETS } from "./index";
import { createStroll, POSES, TITLE, TITLE_SIZE } from "./title";

/** Azar que se repite. */
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const TICKS = 6000;

it("están todos los dibujos de la portada", () => {
  expect(POSES.filter((pose) => !TITLE.joe[pose])).toEqual([]);
  expect(["joe", "scenery"].filter((name) => !existsSync(path.join(process.cwd(), "public", ASSETS, "title", `${name}.png`)))).toEqual([]);
});

it("Joe pasea, hace cosas distintas y no se sale de la charca", () => {
  const joe = createStroll(dice(7)), seen = new Set<string>();
  let walked = 0;
  for (let i = 0; i < TICKS; i++) {
    const { pose, x, y } = joe.tick();
    seen.add(pose);
    if (pose.startsWith("w")) walked++;
    expect(x >= 0 && x <= TITLE_SIZE[0] && y > 0 && y <= TITLE_SIZE[1]).toBe(true);
  }
  expect(walked / TICKS).toBeGreaterThan(0.2);
  expect(walked / TICKS).toBeLessThan(0.8);
  expect(POSES.filter((pose) => !seen.has(pose))).toEqual([]);
});

it("no se para detrás del menú", () => {
  const joe = createStroll(dice(5)), MENU: [number, number] = [110, 210], stops: number[] = [];
  joe.see(0, TITLE_SIZE[0], MENU);
  for (let i = 0; i < TICKS; i++) { const { pose, x } = joe.tick(); if (i > TICKS / 10 && !pose.startsWith("w")) stops.push(x); }
  expect(stops.filter((x) => x > MENU[0] && x < MENU[1])).toEqual([]);
});

it("en un móvil en vertical no se va de lo que se ve", () => {
  const joe = createStroll(dice(3)), [from, to] = [118, 202];
  joe.see(from, to);
  const xs = Array.from({ length: TICKS }, () => joe.tick().x);
  expect([Math.min(...xs) >= from, Math.max(...xs) <= to, Math.max(...xs) - Math.min(...xs) > 20]).toEqual([true, true, true]);
});
