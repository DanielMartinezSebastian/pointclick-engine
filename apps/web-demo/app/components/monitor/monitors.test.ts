import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { monitorStyle, forWindow, frameChoices, frameOf, MONITORS, PANORAMIC, SCENE, SIMPLE, type Monitor } from "./monitors";

it("each monitor has its drawing, and the screen inside it", () => {
  for (const [id, monitor] of Object.entries(MONITORS as Record<string, Monitor>)) for (const { image, size = SCENE, screen: [x, y, w, h] } of [monitor, ...(monitor.wide ? [monitor.wide] : [])]) {
    expect([id, existsSync(path.join(process.cwd(), "public", image)), x > 0 && y > 0 && x + w < size[0] && y + h < size[1]]).toEqual([id, true, true]);
  }
});

it("both games fill the screen of each monitor, but for five per cent", () => {
  const GAMES = [320 / (202 * 1.2), 320 / (192 * 1.2)];
  for (const [id, { screen: [, , w, h] }] of Object.entries(MONITORS)) for (const game of GAMES) expect([id, Math.min(w / h / game, game / (w / h)) > 0.945]).toEqual([id, true]);
});

it("in a very wide window the drawing with more room comes in, if there is one", () => {
  const temple: Monitor = MONITORS["queen-temple-pixel"], plain: Monitor = MONITORS["day-pixel"];
  expect([forWindow(temple, 16 / 9).image === temple.image, forWindow(temple, 21 / 9).image === temple.wide!.image, forWindow(plain, 32 / 9) === plain]).toEqual([true, true, true]);
});

it("stepping back shows more of the room, down to the whole drawing", () => {
  const unit = (distance: number) => String((monitorStyle(MONITORS["day-pixel"], { distance }) as Record<string, string>)["--unit"]), [, , w, h] = MONITORS["day-pixel"].screen;
  expect(unit(0)).toBe(`min(100vw / ${w + 120}, 100dvh / ${h + 110})`);
  expect(unit(1)).toBe(`min(100vw / ${SCENE[0]}, 100dvh / ${SCENE[1]})`);
});

it("coming closer, the picture ends up covering the window from side to side", () => {
  const style = (distance: number) => monitorStyle(MONITORS["day-pixel"], { distance }) as Record<string, string>, [, , w, h] = MONITORS["day-pixel"].screen;
  expect(style(PANORAMIC)["--unit"]).toBe(`calc(min(100vw / ${w + 120}, 100dvh / ${h + 110}) * 0 + max(100vw / ${w}, 100dvh / ${h}) * 1)`);
  expect([style(PANORAMIC)["--screen-w"], style(0)["--screen-w"]]).toEqual([`min(100vw, calc(var(--unit) * ${w}))`, `calc(var(--unit) * ${w})`]);
});

it("with `cover`, from the far end the drawing is as large as the window, and moves to reach its edges", () => {
  const style = monitorStyle(MONITORS["night-pixel"], { distance: 1, cover: true }) as Record<string, string>;
  expect(style["--unit"]).toContain(`max(100vw / ${SCENE[0]}, 100dvh / ${SCENE[1]})`);
  expect([style["--shift-y"], (monitorStyle(MONITORS["night-pixel"]) as Record<string, string>)["--shift-y"]]).toEqual(["clamp(100dvh / 2 - var(--unit) * 548, 0px, var(--unit) * 393 - 100dvh / 2)", "0px"]);
});

it("a stored frame that no longer exists goes back to the plain one", () => {
  expect([frameOf("night-pixel"), frameOf("otro"), frameOf(undefined)]).toEqual(["night-pixel", SIMPLE, SIMPLE]);
});

it("the frames have a name in every language of the games", () => {
  for (const game of ["bass", "queen"] as const) {
    const ENGLISH = frameChoices("en", game).options.map(({ label }) => label);
    for (const lang of ["es", "fr", "de", "it", "pt", "sv"]) expect([lang, frameChoices(lang, game).options.filter(({ label }) => ENGLISH.includes(label)).length <= 1]).toEqual([lang, true]);
  }
});

it("each game offers the general frames and its own, and the chosen one even if it is the other's", () => {
  const ids = (...args: Parameters<typeof frameChoices>) => frameChoices(...args).options.map(({ id }) => id);
  expect(ids("es", "queen")).toContain("queen-temple-pixel");
  expect(ids("es", "queen")).not.toContain("bass-foundry-real");
  expect(ids("es", "queen", "bass-foundry-real")).toContain("bass-foundry-real");
});
