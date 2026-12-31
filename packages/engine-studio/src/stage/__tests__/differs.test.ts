import { expect, it } from "vitest";
import { differs } from "../differs";

const picture = (...greys: number[]) => new Uint8ClampedArray(greys.flatMap((n) => [n, n, n, 255]));

it("tells how much two pictures differ, and where", () => {
  const before = picture(0, 0, 0, 0, 0, 0, 0, 0, 0);
  expect(differs(before, before, 3)).toEqual({ pixels: 0, share: 0, box: null });
  expect(differs(before, picture(0, 0, 0, 0, 9, 9, 0, 0, 9), 3)).toEqual({ pixels: 3, share: 3 / 9, box: { x: 1, y: 1, width: 2, height: 2 } });
  expect(differs(before, picture(0, 0, 0, 0, 1, 9, 0, 0, 0), 3, 5)).toMatchObject({ pixels: 1, box: { x: 2, y: 1, width: 1, height: 1 } });
});
