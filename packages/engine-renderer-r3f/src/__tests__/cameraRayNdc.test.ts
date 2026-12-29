import { describe, expect, it } from "vitest";

import { eventToNdc } from "../scene/cameraRay";

describe("eventToNdc", () => {
  const size = { width: 533, height: 384 };

  // A 533x384 canvas scaled x2.2 and shifted 300 px to the left: its visible box.
  const rect = { left: -300, top: 0, width: 533 * 2.2, height: 384 * 2.2 };
  const point = { clientX: -300 + 533 * 2.2 * 0.75, clientY: 384 * 2.2 * 0.25, offsetX: 533, offsetY: 384 };

  it("a synthetic event (a touch sent again) uses its position on the screen within the visible box", () => {
    const [x, y] = eventToNdc({ ...point, isTrusted: false }, rect, size);
    expect(x).toBeCloseTo(0.5);
    expect(y).toBeCloseTo(0.5);
  });

  it("a browser event uses offsetX/Y, like R3F", () => {
    expect(eventToNdc({ ...point, isTrusted: true }, rect, size)).toEqual([1, -1]);
  });

  it("without clientX or without a box, it falls back to offsetX/Y", () => {
    expect(eventToNdc({ offsetX: 533, offsetY: 0, isTrusted: false }, null, size)).toEqual([1, 1]);
    expect(eventToNdc({ clientX: 10, clientY: 10, offsetX: 0, offsetY: 384, isTrusted: false }, { left: 0, top: 0, width: 0, height: 0 }, size)).toEqual([-1, -1]);
  });
});
