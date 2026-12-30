import { describe, expect, it } from "vitest";
import { bubbleShape } from "../speech/bubbleShape";
import { MIN_LETTER_PX, readableScale, shiftInside } from "../speech/bubbleFit";

describe("the speech bubble can always be read", () => {
  it("grows in a small window and stays as it is in a big one", () => {
    expect(0.27 * 24 * readableScale(0.27, 24)).toBeCloseTo(MIN_LETTER_PX);
    expect(readableScale(0.27, 100)).toBe(1);
    expect(readableScale(0.27, 0)).toBe(1);
  });
  it("does not leave the picture on either side", () => {
    expect(shiftInside(100, 300, 800)).toBe(0);
    expect(shiftInside(-40, 160, 800)).toBe(50);
    expect(shiftInside(700, 900, 800)).toBe(-110);
    expect(shiftInside(50, 900, 400)).toBe(-40);
  });
  it("over the head, the tail points down at whoever speaks, and never comes out of a corner", () => {
    const tip = (tailX: number) => bubbleShape({ width: 4, height: 2, radius: 0.2, tailSide: "bottom", tailY: 0, tailX, tailHalfBase: 0.1, tailLength: 0.3, tailDrop: 0 }).getPoints().reduce((low, p) => (p.y < low.y ? p : low));
    expect(tip(1).x).toBeCloseTo(1);
    expect(tip(1).y).toBeCloseTo(-1.3);
    expect(tip(9).x).toBeCloseTo(1.7);
  });
});
