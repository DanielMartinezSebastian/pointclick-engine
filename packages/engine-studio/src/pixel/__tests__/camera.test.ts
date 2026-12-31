import { describe, expect, it } from "vitest";
import { clampSpan, formatOf, heightIn, lookAt, pan, turned, zoomAt, type CameraView } from "../camera";

const VIEW: CameraView = { angle: 0, elevation: 0, span: 4, targetX: 0, targetY: 1, targetZ: 0 };
/** Where a place of the model is seen, in units from the middle of the picture. */
const seen = (view: CameraView, [x, y, z]: [number, number, number]) => {
  const [wx, wz] = turned(x - view.targetX, z - view.targetZ, view.angle), tilt = view.elevation * Math.PI / 180;
  return [wx / view.span, ((y - view.targetY) * Math.cos(tilt) - wz * Math.sin(tilt)) / view.span];
};

describe("the camera of a model", () => {
  it("moves as it sees", () => {
    expect(pan(VIEW, 1, .5)).toEqual({ targetX: 1, targetY: 1.5, targetZ: 0 });
    // Seen from its side, to the right is along the model.
    const side = pan({ ...VIEW, angle: 90 }, 1, 0); expect(side.targetX).toBeCloseTo(0); expect(Math.abs(side.targetZ)).toBeCloseTo(1);
  });
  it("from any side, what is dragged follows the pointer", () => {
    for (const angle of [0, 37, 200]) for (const elevation of [0, 30, 75]) {
      const view = { ...VIEW, angle, elevation }, place: [number, number, number] = [.4, 1.2, -.7], [x, y] = seen(view, place), [nx, ny] = seen({ ...view, ...pan(view, -.8, .4) }, place);
      expect(nx! - x!).toBeCloseTo(.2, 3); expect(ny! - y!).toBeCloseTo(-.1, 3);
    }
  });
  it("comes closer without moving what is under the pointer", () => {
    const view = { ...VIEW, angle: 30, elevation: 25 }, closer = { ...view, ...zoomAt(view, .5, .3, -.2, .5) }; expect(closer.span).toBe(2);
    // The place that was under the pointer, on the plane of the target.
    const [x, z] = [pan(view, .3 * 4, -.2 * 4 * .5)].flatMap(({ targetX, targetZ }) => [targetX, targetZ]) as [number, number], y = pan(view, 0, -.2 * 4 * .5).targetY, [u, v] = seen(closer, [x, y, z]);
    expect(u).toBeCloseTo(.3, 3); expect(v).toBeCloseTo(-.1, 3);
  });
  it("does not go through the model, nor to the end of the world", () => { expect(clampSpan(0)).toBe(.01); expect(clampSpan(1e6)).toBe(2000); });
  it("looks at a place, and goes on looking at it when it turns", () => {
    const view = { ...VIEW, angle: 50, elevation: 20 }, [wx, wz] = turned(.8, -.3, 50), at = { ...view, ...lookAt(view, [wx, 2, wz]) };
    expect(at).toMatchObject({ targetX: .8, targetY: 2, targetZ: -.3 }); const [u, v] = seen({ ...at, angle: 170 }, [.8, 2, -.3]); expect(u).toBeCloseTo(0); expect(v).toBeCloseTo(0);
  });
  it("knows the shapes of the canvas", () => {
    expect(heightIn("wide", 320)).toBe(180); expect(heightIn("square", 96)).toBe(0);
    expect(formatOf({ size: 320, height: 180 })).toBe("wide"); expect(formatOf({ size: 96, height: 0 })).toBe("square"); expect(formatOf({ size: 96, height: 96 })).toBe("square"); expect(formatOf({ size: 320, height: 111 })).toBeNull();
  });
});
