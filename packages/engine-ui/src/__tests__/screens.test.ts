import { expect, it } from "vitest";
import { lineHeight, NO_SCREEN, SCREENS, screenChoice, screenLook, screenTexts, TINTS } from "../screens";

it("without choosing one there is no effect, and stored values that are no good go back to the default", () => {
  expect(screenLook(NO_SCREEN)).toBeNull();
  expect(screenChoice({ screen: "plasma", tint: 3, strength: 7 })).toEqual(NO_SCREEN);
  expect(screenChoice({ screen: "tv", tint: "amber", strength: 0.2, moving: false })).toEqual({ screen: "tv", tint: "amber", strength: 0.2, moving: false });
});

it("the intensity goes from unnoticed to its maximum", () => {
  const [none, half, all] = [0, 0.5, 1].map((strength) => screenLook({ screen: "monitor", tint: "color", strength })!);
  expect([none!.motion.lines, none!.mask, none!.motion.shade, none!.glow, none!.filter]).toEqual([0, 0, 0, 0, "saturate(1) contrast(1) brightness(1)"]);
  expect(half!.motion.lines).toBeCloseTo(all!.motion.lines / 2);
});

it("a single-colour phosphor leaves the picture in grey and without a colour mask", () => {
  const look = screenLook({ screen: "monitor", tint: "green", strength: 0.4 })!;
  expect([look.filter.includes("grayscale(1)"), look.phosphor !== null, look.mask]).toEqual([true, true, 0]);
});

it("each line measures whole pixels of the screen", () => {
  for (const dpr of [1, 1.25, 1.5, 2, 3]) for (const height of [240, 700, 903, 1440]) {
    const device = lineHeight(height, 200, dpr) * dpr;
    expect([Math.abs(device - Math.round(device)) < 1e-9, device >= 3]).toEqual([true, true]);
  }
});

it("the settings have a name in every language of the games", () => {
  for (const lang of ["es", "en", "fr", "de", "it", "pt", "sv"]) { const t = screenTexts(lang); expect([t.screens.length, t.tints.length, [...t.screens, ...t.tints].every(({ label }) => label)]).toEqual([SCREENS.length, TINTS.length, true]); }
});
