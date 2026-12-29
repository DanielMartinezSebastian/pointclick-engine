import { describe, expect, it } from "vitest";

import { nearestTowards, padPresses, padStick, type PadReading, type PadState } from "../adapters/gamepad";
import { scaledSpeechLayout } from "../speech/textScale";

const pad = (pressed: number[] = [], axes = [0, 0]): PadReading => ({ axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })) });

describe("gamepad", () => {
  it("a button held down counts once; a direction repeats", () => {
    const state: PadState = { held: {} };
    expect(padPresses(state, pad([0, 13]), 0, false)).toEqual(["confirm", "down"]);
    expect(padPresses(state, pad([0, 13]), 300, false)).toEqual([]);
    expect(padPresses(state, pad([0, 13]), 400, false)).toEqual(["down"]);
    expect(padPresses(state, pad([0, 13]), 540, false)).toEqual(["down"]);
    expect(padPresses(state, pad(), 550, false)).toEqual([]);
    expect(padPresses(state, pad([0]), 560, false)).toEqual(["confirm"]);
  });

  it("the stick moves a menu, but not the focus of the game", () => {
    expect(padPresses({ held: {} }, pad([], [0.2, 0.9]), 0, true)).toEqual(["down"]);
    expect(padPresses({ held: {} }, pad([], [0.2, 0.9]), 0, false)).toEqual([]);
  });

  it("the stick has some slack and does not go above one", () => {
    expect(padStick(pad([], [0.1, 0.1])).active).toBe(false);
    expect(padStick(null).active).toBe(false);
    const full = padStick(pad([], [1, 1]));
    expect(Math.hypot(full.x, full.z)).toBeCloseTo(1);
    expect(padStick(pad([], [0.26, 0])).x).toBeLessThan(0.05);
  });

  it("the D-pad goes to the closest thing in that direction", () => {
    const things = [{ x: 200, y: 100 }, { x: 150, y: 300 }, { x: 0, y: 100 }];
    expect(nearestTowards({ x: 100, y: 100 }, things, "right")).toBe(0);
    expect(nearestTowards({ x: 100, y: 100 }, things, "left")).toBe(2);
    expect(nearestTowards({ x: 100, y: 100 }, things, "down")).toBe(1);
    expect(nearestTowards({ x: 100, y: 100 }, things, "up")).toBe(-1);
  });
});

describe("text size", () => {
  it("on making it bigger, the bubble does not go beyond its larger width", () => {
    expect(scaledSpeechLayout(1)).toEqual({ maxWidthEm: 14, wideWidthEm: 19, wideAfterLines: 5 });
    expect(scaledSpeechLayout(2).wideWidthEm * 2).toBe(19);
    expect(scaledSpeechLayout(2).maxWidthEm).toBe(9.5);
  });
});
