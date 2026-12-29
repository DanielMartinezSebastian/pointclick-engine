import { describe, expect, it } from "vitest";

import { createPixelCamera, type PixelCamera } from "../viewport/pixelCamera";

// A 320x192 game painted at 1600x1152, on a phone held upright.
const SPACE: [number, number] = [400, 800];
const mounted = () => {
  const camera = createPixelCamera({ grid: [320, 192] });
  camera.resize([1600, 1152], SPACE, 2);
  camera.update(0, { target: [160, 96], jump: true });
  return camera;
};
/** The point of the game seen at (x, y) of the screen, given what was painted. */
const under = (camera: PixelCamera, x: number, y: number) => {
  const { transform, scale, width, height } = camera.view()!;
  const [left, top] = transform.match(/-?[\d.]+(?=px)/g)!.map(Number);
  return [(x - (SPACE[0] - width) / 2 - left!) / (5 * scale), (y - (SPACE[1] - height) / 2 - top!) / (6 * scale)] as const;
};

it("on pinching, what is between the fingers does not move at any step", () => {
  const camera = mounted();
  // From the first hold: the camera starts from what is seen.
  const [x0, y0] = under(camera, 220, 380);
  for (let i = 0; i < 60; i++) {
    camera.pinch({ scale: 1.012 + 0.01 * Math.sin(i), x: 220, y: 380, dx: 0, dy: 0 }, i * 16);
    camera.update(i * 16, { target: [20, 20] });
    const [x, y] = under(camera, 220, 380), { pixel } = camera.view()!;
    // At most, the rounding to a pixel of the screen.
    expect(Math.abs(x - x0) * pixel[0]).toBeLessThanOrEqual(0.51);
    expect(Math.abs(y - y0) * pixel[1]).toBeLessThanOrEqual(0.51);
  }
  expect(camera.zoom).toBeGreaterThan(1.9);
});

it("the two fingers can tell separately: the result is the same", () => {
  const [one, two] = [mounted(), mounted()];
  one.pinch({ scale: 1.21, x: 200, y: 400, dx: 0, dy: 0 }, 0);
  two.pinch({ scale: 1.1, x: 205, y: 400, dx: 5, dy: 0 }, 0);
  two.pinch({ scale: 1.1, x: 200, y: 400, dx: -5, dy: 0 }, 1);
  expect(two.view()!.scale).toBeCloseTo(one.view()!.scale, 6);
  // The middle went and came back: only what the zoom moved it apart in between is left.
  expect(Math.abs(two.view()!.x - one.view()!.x) * one.view()!.pixel[0]).toBeLessThan(1);
});

it("after being let go it stays still for a while; on following again it goes back to the grid without jumps", () => {
  const camera = mounted();
  camera.drag(33.3, 0, 1000);
  const held = camera.view()!.x;
  for (let now = 1000; now < 4000; now += 16) camera.update(now, { target: [190, 96] });
  expect(camera.view()!.x).toBe(held);
  let before = held;
  for (let now = 4000; now < 9000; now += 16) {
    camera.update(now, { target: [190, 96] });
    const { x } = camera.view()!;
    expect(Math.abs(x - before)).toBeLessThan(12);
    before = x;
  }
  expect(Number.isInteger(before)).toBe(true);
  expect(before).toBeGreaterThan(held + 10);
});

it("it does not zoom out beyond the whole frame or in without a limit, and from the whole one it can zoom in again", () => {
  const camera = mounted();
  camera.pinch({ scale: 0.01, x: 200, y: 400, dx: 0, dy: 0 }, 0);
  expect(camera.view()).toMatchObject({ x: 0, y: 0, columns: 320, rows: 192 });
  camera.setZoom(0);
  camera.pinch({ scale: 2, x: 200, y: 400, dx: 0, dy: 0 }, 1);
  expect(camera.view()!.columns).toBeCloseTo(160);
  camera.pinch({ scale: 100, x: 200, y: 400, dx: 0, dy: 0 }, 2);
  expect(camera.zoom).toBe(3);
});

it("without measuring the space there is nothing to paint", () => {
  const camera = createPixelCamera({ grid: [320, 192] });
  camera.update(0, { target: [1, 1] });
  camera.drag(5, 5, 0);
  expect(camera.view()).toBeNull();
});

describe("the camera in a conversation", () => {
  const JOE: [number, number] = [40, 100], ANA: [number, number] = [280, 100];
  /** Lets \`ms\` go by with the same input, and says which column ends up in the middle. */
  const film = () => {
    const camera = createPixelCamera({ grid: [320, 200], deadZone: 0 });
    camera.resize([1600, 1200], [400, 800]);
    let now = 1000;
    camera.update(now, { target: JOE, jump: true });
    return (ms: number, follow: Partial<Parameters<typeof camera.update>[1]> = {}) => {
      for (const end = now + ms; now < end;) camera.update((now += 16), { target: JOE, ...follow });
      const { x, columns } = camera.view()!;
      return Math.round(x + columns / 2);
    };
  };

  it("between two phrases of the same person it does not move; at the end, it goes back", () => {
    const pass = film(), start = pass(500), talking = pass(2000, { speaker: ANA, conversation: true });
    expect(talking).toBeGreaterThan(start + 100);
    for (let i = 0; i < 40; i++) expect(pass(16, { conversation: true })).toBe(talking);
    expect(pass(1000, { speaker: ANA, conversation: true })).toBe(talking);
    expect(pass(2000, { conversation: false })).toBe(start);
  });

  it("if someone else speaks, it goes with them; if the player has to choose, it waits", () => {
    const pass = film(), start = pass(500), ana = pass(2000, { speaker: ANA, conversation: true });
    expect(pass(9000, { conversation: "waiting" })).toBe(ana);
    expect(pass(2000, { speaker: JOE, conversation: true })).toBe(start);
  });

  it("a scene that goes on without anyone speaking, or in which the main character starts walking, lets it go", () => {
    const pass = film(), start = pass(500);
    pass(2000, { speaker: ANA, conversation: true });
    expect(pass(6000, { conversation: true })).toBe(start);
    pass(2000, { speaker: ANA, conversation: true });
    expect(pass(1500, { target: [60, 100], conversation: true })).toBeLessThan(120);
  });
});
