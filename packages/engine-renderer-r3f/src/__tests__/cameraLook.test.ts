import { describe, expect, it } from "vitest";
import { lookOffset, lookStep, type LookTravel } from "../scene/cameraLook";
import { createPixelCamera, type PixelCameraLook } from "../viewport/pixelCamera";

describe("the camera of a scene, led by a script", () => {
  it("what is far needs a longer way to be in the middle", () => {
    const [near] = lookOffset({ at: [0.6, 0.5], depth: 0 }, 16 / 9), [far] = lookOffset({ at: [0.6, 0.5], depth: -0.5 }, 16 / 9);
    expect(far).toBeCloseTo(near * 2);
  });
  it("it goes from where it was, sticks to what it looks at, and lets go when it is back", () => {
    const travel: { current: LookTravel | null } = { current: null }, look = { id: 1, at: "player", ms: 100 };
    expect(lookStep(travel, look, [0, 0], [10, 0], 1000)).toEqual([0, 0]);
    expect(lookStep(travel, look, [0, 0], [10, 0], 1050)).toEqual([5, 0]);
    expect(lookStep(travel, look, [5, 0], [14, 2], 1200)).toEqual([14, 2]);
    const back = { id: 2, at: null, ms: 100 };
    expect(lookStep(travel, back, [14, 2], [0, 0], 1300)).toEqual([14, 2]);
    expect(lookStep(travel, back, [14, 2], [0, 0], 1400)).toBeNull();
  });
});

describe("the window of a pixel art room, led by a script", () => {
  // A phone held upright: 80 of the 320 columns are seen.
  const mounted = () => { const camera = createPixelCamera({ grid: [320, 180], deadZone: 0 }); camera.resize([1280, 720], [400, 900], 2); camera.update(0, { target: [60, 90] }); return camera; };
  const middle = (camera: ReturnType<typeof mounted>) => { const { x, columns } = camera.view()!; return x + columns / 2; };
  const play = (camera: ReturnType<typeof mounted>, from: number, to: number, look: PixelCameraLook | null, target: [number, number] = [60, 90]) => { for (let now = from; now <= to; now += 16) camera.update(now, { target, look }); };

  it("it takes what matters to the middle in its time, without jumps, and comes back", () => {
    const camera = mounted();
    let before = middle(camera);
    for (let now = 16; now <= 816; now += 16) {
      camera.update(now, { target: [60, 90], look: { id: 1, at: [220, 60], ms: 800 } });
      expect(Math.abs(middle(camera) - before)).toBeLessThan(8);
      before = middle(camera);
    }
    expect(before).toBeCloseTo(220, 0);
    play(camera, 832, 1700, { id: 2, back: true, ms: 800 });
    expect(middle(camera)).toBeCloseTo(60, 0);
  });
  it("without time it is a cut, also the first thing that is seen", () => {
    const camera = createPixelCamera({ grid: [320, 180] });
    camera.resize([1280, 720], [400, 900], 2);
    camera.update(0, { target: [60, 90], look: { id: 1, at: [220, 60], ms: 0 } });
    expect(middle(camera)).toBeCloseTo(220, 0);
  });
  it("it does not lose who runs, however fast they go", () => {
    const camera = mounted();
    play(camera, 16, 420, { id: 1, ms: 400 });
    for (let now = 432, x = 60; x < 250; now += 16, x += 4) {
      camera.update(now, { target: [x, 90], look: { id: 1, ms: 400 } });
      expect(Math.abs(middle(camera) - x)).toBeLessThanOrEqual(1);
    }
  });
  it("it comes closer and goes back to the size it had; meanwhile the fingers do not move it", () => {
    const camera = mounted(), { scale } = camera.view()!;
    play(camera, 16, 600, { id: 1, at: [220, 60], ms: 500, zoom: 2 });
    expect(camera.view()!.scale).toBeCloseTo(scale * 2);
    camera.drag(200, 0, 600);
    camera.pinch({ scale: 1.5, x: 200, y: 450, dx: 0, dy: 0 }, 600);
    play(camera, 616, 700, { id: 1, at: [220, 60], ms: 500, zoom: 2 });
    expect(middle(camera)).toBeCloseTo(220, 0);
    play(camera, 716, 1400, { id: 2, back: true, ms: 500 });
    expect(camera.view()!.scale).toBeCloseTo(scale);
    camera.drag(-40, 0, 1500);
    expect(middle(camera)).toBeGreaterThan(61);
  });
  it("if the room changes halfway, it goes back to normal", () => {
    const camera = mounted(), { scale } = camera.view()!;
    play(camera, 16, 600, { id: 1, at: [220, 60], ms: 500, zoom: 2 });
    play(camera, 616, 4000, null);
    expect(camera.view()!.scale).toBeCloseTo(scale);
    expect(middle(camera)).toBeCloseTo(60, 0);
  });
});
