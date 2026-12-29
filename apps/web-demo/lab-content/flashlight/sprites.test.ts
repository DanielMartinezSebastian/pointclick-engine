import { describe, expect, it } from "vitest";
import anchors from "./hand-anchors.json";
import { ART_PIXEL_SCALE, frameGrip, handLocal, imagePlacement, VIEWS } from "./sprites";
describe("grip of the asset over the original frames", () => {
  it("covers the 27 frames of idle and movement, hands hidden for a while included", () => {
    expect(Object.keys(anchors)).toHaveLength(27);
    for (const name of Object.keys(anchors)) {
      const direction = name.includes("north") ? "north" : name.includes("west") ? "east" : "south";
      const grip = frameGrip(name, direction);
      expect(grip).not.toBeNull();
      expect(grip!.uv.every((v) => v > 0 && v < 1)).toBe(true);
    }
    expect(frameGrip("david-walk-north_0004.png", "north")!.visible).toBe(false);
  });
  it("follows the hand as it swings, instead of keeping a fixed offset", () => {
    const first = frameGrip("david-walk-west_0001.png", "east")!, next = frameGrip("david-walk-west_0007.png", "east")!;
    expect(first.uv).not.toEqual(next.uv);
    expect(handLocal(first.uv, first.frame.width / first.frame.height)).not.toEqual(handLocal(next.uv, next.frame.width / next.frame.height));
  });
  it("keeps the common grip and makes up for the mirroring without inverting the west view again", () => {
    for (const facing of ["north", "south", "east", "west"] as const) {
      expect(imagePlacement(facing, true).center).toEqual([0, 0]);
      expect(imagePlacement(facing, false).tip[0]).toBe(-imagePlacement(facing, true).tip[0]);
      const view = VIEWS[facing];
      expect(Math.hypot(view.tip[0] - view.grip[0], view.tip[1] - view.grip[1]) * ART_PIXEL_SCALE).toBeLessThan(0.2);
    }
  });
});
