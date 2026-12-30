import { describe, expect, it } from "vitest";

import { isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS } from "../adapters/touchButtons";
import { clampPixelWindow, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom } from "../viewport/pixelWindow";

const tap = { heldMs: 120, movedPx: 2, fingers: 1, latched: false };

describe("pixelWindowZoom", () => {
  const frame: [number, number] = [1600, 1152];
  it("1 covers, more zooms in and less zooms out until the whole frame is seen", () => {
    expect(pixelWindowZoom(frame, [400, 800], 1)).toEqual(pixelWindowLayout(frame, [400, 800], 1));
    const near = pixelWindowZoom(frame, [400, 800], 2);
    expect(near.viewHeight).toBeCloseTo(576);
    expect(pixelWindowZoom(frame, [400, 800], 0.01)).toEqual(pixelWindowLayout(frame, [400, 800], 0));
    expect(pixelWindowZoom(frame, [0, 0], 1).scale).toBe(0);
  });
});

describe("touchButtons", () => {
  it("a short tap is the left button", () => {
    expect(touchGestureButton(tap)).toBe(0);
    expect(isSecondaryNow(tap)).toBe(false);
  });
  it("a long press and a second finger are the right one", () => {
    expect(isSecondaryNow({ ...tap, heldMs: TOUCH_BUTTONS_DEFAULTS.longPressMs })).toBe(true);
    expect(touchGestureButton({ ...tap, fingers: 2 })).toBe(2);
    expect(touchGestureButton({ ...tap, fingers: 2 }, { ...TOUCH_BUTTONS_DEFAULTS, twoFingerSecondary: false })).toBe(0);
  });
  it("with the right button held, a short tap is the right one", () => {
    expect(touchGestureButton({ ...tap, latched: true })).toBe(2);
  });
  it("swapped, a tap is the right button and holding the left one", () => {
    const swapped = { ...TOUCH_BUTTONS_DEFAULTS, swap: true };
    expect(touchGestureButton(tap, swapped)).toBe(2);
    expect(touchGestureButton({ ...tap, heldMs: 900 }, swapped)).toBe(0);
    expect(touchGestureButton({ ...tap, movedPx: 40 }, swapped)).toBeNull();
  });
  it("if the finger moves there is no click, however long", () => {
    expect(touchGestureButton({ ...tap, movedPx: 40 })).toBeNull();
    expect(isSecondaryNow({ ...tap, movedPx: 40, heldMs: 2000 })).toBe(false);
  });
});

describe("pixelWindow", () => {
  it("zoom 0 fits the whole frame at an even scale", () => {
    const l = pixelWindowLayout([320, 200], [390, 600], 0);
    expect(l.scale).toBeCloseTo(390 / 320);
    expect([l.viewWidth, l.viewHeight]).toEqual([320, 200]);
  });
  it("zoom 1 covers the space: upright it fills the height and cuts the sides", () => {
    const l = pixelWindowLayout([320, 200], [390, 600], 1);
    expect(l.scale).toBeCloseTo(3);
    expect(l.viewWidth).toBeCloseTo(130);
    expect(l.viewHeight).toBeCloseTo(200);
  });
  it("on a wide landscape it fills the width and cuts above and below", () => {
    const l = pixelWindowLayout([320, 200], [800, 360], 1);
    expect(l.scale).toBeCloseTo(2.5);
    expect(l.viewWidth).toBeCloseTo(320);
    expect(l.viewHeight).toBeCloseTo(144);
  });
  it("without a measured space there is no window (no NaN)", () => {
    expect(pixelWindowLayout([320, 200], [0, 0], 1)).toEqual({ scale: 0, viewWidth: 0, viewHeight: 0 });
  });
  it("dragging does not take the window out of the frame", () => {
    expect(clampPixelWindow(-20, 100, 320)).toBe(0);
    expect(clampPixelWindow(400, 100, 320)).toBe(220);
  });
  it("the window follows the target and stays against the edges", () => {
    expect(pixelWindowOffset(160, 100, 320, 0)).toBe(110);
    expect(pixelWindowOffset(10, 100, 320, 110)).toBe(0);
    expect(pixelWindowOffset(315, 100, 320, 0)).toBe(220);
    // Inside the dead zone it does not move.
    expect(pixelWindowOffset(170, 100, 320, 110, 20)).toBe(110);
    expect(pixelWindowOffset(190, 100, 320, 110, 20)).toBe(120);
  });
});
