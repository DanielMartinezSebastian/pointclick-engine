import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { createPair, TITLE, TITLE_SIZE } from "./title";

/** Chance that repeats. */
const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const TICKS = 12000;

it("the sheets with the drawings of the title screen are there", () => {
  expect(["foster", "joey"].filter((name) => !existsSync(path.join(process.cwd(), "public/assets/demos/bass/title", `${name}.png`)))).toEqual([]);
});

it("Foster and Joey stroll, chat and stay on the walkway, with drawings that exist", () => {
  const pair = createPair(dice(11)), missing = new Set<string>(), seen = new Set<string>();
  let apart = 0;
  for (let i = 0; i < TICKS; i++) {
    const { foster, joey } = pair.tick();
    if (!TITLE.foster.frames.includes(foster.frame)) missing.add(`foster ${foster.frame}`);
    if (!TITLE.joey.frames.includes(joey.frame)) missing.add(`joey ${joey.frame}`);
    seen.add(foster.frame.split("-")[0]!).add(`joey ${joey.frame.split("-")[0]}`);
    for (const { x, y } of [foster, joey]) expect(x > 0 && x < TITLE_SIZE[0] && y > 116 && y < 132).toBe(true);
    if (Math.abs(foster.x - joey.x) > 110) apart++;
  }
  expect([...missing]).toEqual([]);
  for (const what of ["walk", "talk_down", "talk_left", "shrug", "get_anchor", "give_mag", "push_globe", "talk_up", "joey left", "joey right", "joey talk_right"]) expect([what, seen.has(what)]).toEqual([what, true]);
  expect(apart).toBe(0);
});

it("on a phone held upright they do not leave what is seen, or stop behind the menu if it can be helped", () => {
  const phone = createPair(dice(4)), xs: number[] = [];
  phone.see(90, 146);
  for (let i = 0; i < TICKS; i++) xs.push(phone.tick().foster.x);
  // Crouching, the drawing is shifted.
  expect([Math.min(...xs) >= 90, Math.max(...xs) <= 146 + 12]).toEqual([true, true]);
  const wide = createPair(dice(4)), MENU: [number, number] = [190, 320], stops = new Set<number>();
  wide.see(0, 320, [MENU]);
  for (let i = 0; i < TICKS; i++) { const { foster } = wide.tick(); if (!foster.frame.startsWith("walk")) stops.add(foster.x); }
  expect([...stops].filter((x) => x > MENU[0])).toEqual([]);
});
