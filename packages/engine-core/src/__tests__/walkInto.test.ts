import { describe, expect, it } from "vitest";
import { createWalkIntoTracker, findWalkedInto, stepInsideWalkable } from "../advanced";
import { type GameSceneHotspot, type GameVec2, type GameVec3, type WalkIntoArea } from "../index";

const outline: GameVec2[] = [[-5, -5], [5, -5], [5, 5], [-5, 5]];
const area: WalkIntoArea = { minX: -5, maxX: 5, minZ: -5, maxZ: 5, walkable: { outline } };
const door = (id: string, approach: GameVec3, extra: Partial<GameSceneHotspot> = {}): GameSceneHotspot => ({
  id, label: id, position: [approach[0], 3, approach[2] - 2], halfSize: [1, 2, 0.5], approach, walkInto: true, ...extra,
});
const north = door("north", [0, 0, -4.8]);
const east = door("east", [4.8, 0, 0]);
type Direction = { x: number; z: number };
const UP: Direction = { x: 0, z: -1 };
const DOWN: Direction = { x: 0, z: 1 };
const RIGHT: Direction = { x: 1, z: 0 };

describe("findWalkedInto", () => {
  const find = (position: GameVec3, direction: Direction, hotspots = [north, east]) =>
    findWalkedInto(hotspots, position, direction, area)?.id ?? null;

  it("crosses on pushing off the floor at the threshold", () => {
    expect(find([0.5, 0, -4.6], UP)).toBe("north");
    expect(find([4.35, 0, 1], RIGHT)).toBe("east");
  });

  it("does not cross on passing by, on moving away or far from the door", () => {
    expect(find([0, 0, -4.6], RIGHT)).toBeNull();
    expect(find([0, 0, -4.6], DOWN)).toBeNull();
    expect(find([3.5, 0, -4.6], UP)).toBeNull();
  });

  it("crosses even past the door: the way out is towards its place of use", () => {
    const passed = door("passed", [4.8, 0, 0], { position: [3, 3, 0] });
    expect(find([4.35, 0, 0], RIGHT, [passed])).toBe("passed");
    expect(find([4.35, 0, 0], { x: -1, z: 0 }, [passed])).toBeNull();
  });

  it("the foot of the door will do, even if it is used from behind the frame", () => {
    const deep = door("deep", [-9, 0, 0], { position: [-5.5, 3, 0], halfSize: [0.5, 2, 0.5] });
    expect(find([-4.4, 0, 3], { x: -1, z: 0 }, [deep])).toBe("deep");
  });

  it("without a walkable area, the edge is that of the floor", () => {
    expect(findWalkedInto([north], [0, 0, -4.6], UP, { ...area, walkable: undefined })?.id).toBe("north");
  });

  it("respects its own threshold, reach and direction", () => {
    const inner = door("inner", [0, 0, 0], { walkInto: { at: [1, 0, 1], reach: [0.5, 0.5], facing: "north" } });
    expect(find([1.2, 0, 1.2], UP, [inner])).toBe("inner");
    expect(find([1.2, 0, 1.2], DOWN, [inner])).toBeNull();
    expect(find([0, 0, 0], UP, [inner])).toBeNull();
  });

  it("with the threshold off the floor, the edge counts", () => {
    expect(find([4.35, 0, 0], RIGHT, [door("outside", [9, 0, 0])])).toBe("outside");
  });

  it("ignores the hotspots without walkInto", () => {
    expect(find([0, 0, -4.6], UP, [{ ...north, walkInto: false }])).toBeNull();
  });
});

describe("createWalkIntoTracker", () => {
  const setup = () => {
    const tracker = createWalkIntoTracker();
    let now = 0;
    return (sceneId: string, position: GameVec3, direction: Direction | null, ms = 16) =>
      tracker.update({ sceneId, now: (now += ms), position, direction, hotspots: [north, east], area })?.id ?? null;
  };
  const AT_DOOR: GameVec3 = [0, 0, -4.6];

  it("crosses once per push, and again on letting go and pushing once more", () => {
    const step = setup();
    expect(step("a", AT_DOOR, UP)).toBe("north");
    expect(step("a", AT_DOOR, UP)).toBeNull();
    step("a", AT_DOOR, null);
    step("a", AT_DOOR, null, 300);
    expect(step("a", AT_DOOR, UP)).toBe("north");
  });

  it("arriving in a room with the key held down does not go back through the door", () => {
    const step = setup();
    step("a", [0, 0, 0], UP);
    expect(step("b", AT_DOOR, UP)).toBeNull();
    step("b", AT_DOOR, null); // changing room forgets the keys for an instant
    expect(step("b", AT_DOOR, UP)).toBeNull();
    step("b", [0, 0, 0], DOWN);
    expect(step("b", AT_DOOR, UP)).toBe("north");
  });
});

describe("stepInsideWalkable", () => {
  const step = (position: GameVec2, move: GameVec2, clearance?: GameVec2, shape = outline) =>
    stepInsideWalkable(position, move, { outline: shape, ...(clearance ? { clearance } : {}) });

  it("lets them walk inside and stops them at the four edges", () => {
    expect(step([0, 0], [0.1, 0.1])).toEqual([0.1, 0.1]);
    expect(step([4.3, 0], [0.1, 0])).toEqual([0, 0]);
    expect(step([-4.3, 0], [-0.1, 0])).toEqual([0, 0]);
    expect(step([0, -4.7], [0, -0.1])).toEqual([0, 0]);
    expect(step([0, 4.7], [0, 0.1])).toEqual([0, 0]);
  });

  it("slides along a straight edge and along a diagonal one", () => {
    expect(step([4.3, 0], [0.1, 0.1])).toEqual([0, 0.1]);
    const slope: GameVec2[] = [[-5, -5], [5, 5], [-5, 5]];
    const [x, z] = step([-0.05, 0], [0.1, 0], [0, 0], slope);
    expect(x).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(0);
  });

  it("turns a corner that is barely in the way, not a distant one", () => {
    const corner: GameVec2[] = [[-5, -5], [0, -5], [0, 0], [5, 0], [5, 5], [-5, 5]];
    expect(step([-0.1, -0.5], [0.1, 0], [0, 0], corner)).toEqual([0, 0.1]);
    expect(step([-0.1, -4.9], [0.1, 0], [0, 0], corner)).toEqual([0, 0]);
  });

  it("with the joystick slanted towards the wall it goes down the step and on, without getting stuck", () => {
    const stairs: GameVec2[] = [[-5, 3], [0, 3], [0, 0], [5, 0], [5, 8], [-5, 8]];
    let at: GameVec2 = [2, 0.05];
    for (let i = 0; i < 120; i++) { const [x, z] = step(at, [-0.1, -0.15], [0, 0], stairs); at = [at[0] + x, at[1] + z]; }
    expect(at[0]).toBeLessThan(-3);
  });

  it("off the floor it lets them come back, not go away", () => {
    expect(step([7, 0], [-0.1, 0])).toEqual([-0.1, 0]);
    expect(step([7, 0], [0.1, 0])).toEqual([0, 0]);
  });

  it("with less clearance they go through a narrow passage", () => {
    const neck: GameVec2[] = [[-5, 0], [-0.4, 0], [-0.4, -3], [0.4, -3], [0.4, 0], [5, 0], [5, 5], [-5, 5]];
    expect(step([0, 0.3], [0, -0.1], undefined, neck)).toEqual([0, 0]);
    expect(step([0, 0.3], [0, -0.1], [0.1, 0.1], neck)).toEqual([0, -0.1]);
  });
});
