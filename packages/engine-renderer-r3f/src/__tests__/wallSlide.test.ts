import { describe, expect, it } from "vitest";
import { clampVelocityToRemaining } from "../hooks/useClickToMoveController";
import { detectSlideBlock, NO_SLIDE_BLOCK } from "../hooks/wallSlide";

const DT = 1 / 60;

describe("detectSlideBlock", () => {
  it("without a previous position it does not block", () => {
    expect(detectSlideBlock(null, { x: 0, z: 0 }, { vx: 7, vz: 0 }, DT, NO_SLIDE_BLOCK)).toEqual(NO_SLIDE_BLOCK);
  });

  it("without a previous speed it does not block", () => {
    expect(
      detectSlideBlock({ x: 0, z: 0 }, { x: 0, z: 0 }, { vx: 0, vz: 0 }, DT, { x: true, z: true }),
    ).toEqual(NO_SLIDE_BLOCK);
  });

  it("moving freely does not block", () => {
    expect(
      detectSlideBlock({ x: 0, z: 0 }, { x: 7 * DT, z: 0 }, { vx: 7, vz: 0 }, DT, NO_SLIDE_BLOCK),
    ).toEqual({ x: false, z: false });
  });

  it("diagonally against a wall it only blocks the axis that was stopped", () => {
    expect(
      detectSlideBlock({ x: 0, z: 0 }, { x: 0.001, z: 7 * DT }, { vx: 7, vz: 7 }, DT, NO_SLIDE_BLOCK),
    ).toEqual({ x: true, z: false });
  });

  it("a frame without a physics step keeps the previous result", () => {
    const still = { x: 1, z: 2 };
    expect(detectSlideBlock(still, { ...still }, { vx: 7, vz: 0 }, DT, NO_SLIDE_BLOCK)).toEqual(NO_SLIDE_BLOCK);
    const blockedX = { x: true, z: false };
    expect(detectSlideBlock(still, { ...still }, { vx: 7, vz: 7 }, DT, blockedX)).toEqual(blockedX);
  });
});

describe("clampVelocityToRemaining", () => {
  it("far from the destination it does not change the speed", () => {
    expect(clampVelocityToRemaining({ x: 7, z: -21 }, { x: 5, z: -5 }, DT)).toEqual({ x: 7, z: -21 });
  });

  it("close to the destination it limits each axis so as not to go past it on a long frame", () => {
    const v = clampVelocityToRemaining({ x: 7, z: -21 }, { x: 0.07, z: -0.2 }, 0.07);
    expect(v.x).toBeCloseTo(1);
    expect(v.z).toBeCloseTo(-2.857, 2);
  });

  it("with delta 0 it leaves the speed alone", () => {
    expect(clampVelocityToRemaining({ x: 7, z: 0 }, { x: 0.01, z: 0 }, 0)).toEqual({ x: 7, z: 0 });
  });
});
