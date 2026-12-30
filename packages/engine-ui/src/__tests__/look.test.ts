import { expect, it } from "vitest";
import { monitorForWindow, monitorStyle, PANORAMIC, type Monitor } from "../monitor";
import { pictureFilter, PLAIN_PICTURE } from "../PictureFilter";

const DESK: Monitor = { image: "desk.webp", size: [1600, 900], screen: [400, 100, 800, 600], wide: { image: "wide.webp", size: [2100, 900], screen: [650, 100, 800, 600] } };

it("a picture that changes nothing has no filter, and the others say only what changes", () => {
  expect(pictureFilter(PLAIN_PICTURE)).toBe("");
  expect(pictureFilter({ ...PLAIN_PICTURE, brightness: 1.2, hue: 30 })).toBe("brightness(1.2) hue-rotate(30deg)");
});

it("in a very wide window, the drawing with more room, always the same object", () => {
  expect(monitorForWindow(DESK, 16 / 9)).toBe(DESK);
  expect(monitorForWindow(DESK, 24 / 9)).toMatchObject({ image: "wide.webp", screen: [650, 100, 800, 600] });
  expect(monitorForWindow(DESK, 24 / 9)).toBe(monitorForWindow(DESK, 32 / 9));
});

it("from the whole room to nothing but the screen", () => {
  const unit = (distance: number) => String((monitorStyle(DESK, { distance }) as Record<string, string>)["--unit"]);
  expect(unit(1)).toBe("min(100vw / 1600, 100dvh / 900)");
  expect(unit(PANORAMIC)).toContain("max(100vw / 800, 100dvh / 600) * 1");
});
