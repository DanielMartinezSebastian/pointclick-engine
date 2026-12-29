import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, getSceneState, getWorldState, otherwise, registerScene, validateContent, type GameSceneGround, type GameVec2, type GameVec3, type GroundArea, type PlanarBody, type WalkBox } from "../index";
import { groundRiseAt, planWalk, stepOnGround, stepPlanarBody, walkBoxes, onWalkBoxes } from "../advanced";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const box = (x0: number, z0: number, x1: number, z1: number): GameVec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** A dock on the right, with its ramp behind, and a walkway that leaves it towards the left, over the floor. */
const DOCK: GroundArea = { id: "dock", outline: box(4, -6, 10, 0), height: 2.4 };
const RAMP: GroundArea = { id: "ramp", outline: box(-1, -6, 4, -4), height: { from: [-1, 0], to: [4, 0], heights: [0, 2.4] } };
const BRIDGE: GroundArea = { id: "bridge", outline: box(-8, -2, 4, -0.5), height: 2.4, bridge: true };
const ground = (...areas: GroundArea[]): GameSceneGround => ({ minX: -10, maxX: 10, minZ: -8, maxZ: 8, y: 0, areas });
const G = ground(DOCK, RAMP, BRIDGE), LOW = 1.15, HIGH = 3.55;
const plan = (from: GameVec3, to: GameVec3, g = G) => planWalk({ ground: g, from, to, walls: [], interactions: [] })!;
/** The biggest drop between two consecutive points, and how long it is. */
const jump = (from: GameVec3, path: GameVec3[]) => Math.max(...path.map((p, i) => Math.abs(p[1] - (path[i - 1] ?? from)[1])));
const long = (from: GameVec3, path: GameVec3[]) => path.reduce((sum, p, i) => sum + Math.hypot(p[0] - (path[i - 1] ?? from)[0], p[2] - (path[i - 1] ?? from)[2]), 0);

describe("drops and climbs", () => {
  it("the route climbs by the ramp, not by the edge of the dock", () => {
    const from: GameVec3 = [6, LOW, 4], path = plan(from, [7, HIGH, -3]);
    expect(path.at(-1)).toEqual([7, HIGH, -3]);
    expect(jump(from, path)).toBeLessThan(0.7);
    expect(Math.min(...path.map(([x]) => x))).toBeLessThan(0.5);
  });

  it("without a ramp it stays at the foot", () => {
    expect(plan([6, LOW, 4], [7, HIGH, -3], ground(DOCK)).every(([, y]) => y === LOW)).toBe(true);
  });

  it("with the keyboard they neither climb nor fall, but slide along the edge", () => {
    expect(stepOnGround(G, [7, LOW, 0.4], [0, -0.3])).toEqual([0, 0]);
    expect(stepOnGround(G, [7, HIGH, -0.4], [0, 0.6])).toEqual([0, 0]);
    expect(stepOnGround(G, [7, LOW, 0.4], [0.1, -0.3])).toEqual([0.1, 0]);
    expect(stepOnGround(G, [1, LOW + 0.96, -5], [0.1, 0])).toEqual([0.1, 0]);
  });
});

describe("bridges", () => {
  it("the storey is the one closest to the feet", () => {
    const at = (near?: number) => groundRiseAt(G.areas!, -5, -1, near);
    expect([at(), at(0), at(0.9), at(2.4), at(1.5)]).toEqual([0, 0, 0, 2.4, 2.4]);
  });

  it("goes underneath in a straight line", () => {
    expect(plan([-5, LOW, 4], [-5, LOW, -6])).toHaveLength(1 + Math.ceil(10 / 0.5) - 1);
    expect(plan([-5, LOW, 4], [-5, LOW, -6]).every(([, y]) => y === LOW)).toBe(true);
  });

  it("to climb, it goes round by the ramp and the dock, and undoes it to come down", () => {
    const low: GameVec3 = [-6, LOW, 3], high: GameVec3 = [-6, HIGH, -1.2], up = plan(low, high), down = plan(high, low);
    expect(up.at(-1)![0]).toBeCloseTo(-6);
    expect(up.at(-1)![1]).toBeCloseTo(HIGH);
    expect(jump(low, up)).toBeLessThan(0.7);
    expect(long(low, up)).toBeGreaterThan(18);
    expect(down.at(-1)![1]).toBeCloseTo(LOW);
    expect(jump(high, down)).toBeLessThan(0.7);
  });

  it("from one bridge to another", () => {
    const second: GroundArea = { id: "second", outline: box(-8, -0.5, -6.5, 6), height: 2.4, bridge: true }, path = plan([-6, LOW, 7], [-7.2, HIGH, 5], ground(DOCK, RAMP, BRIDGE, second));
    expect(path.at(-1)![1]).toBeCloseTo(HIGH);
    expect(path.at(-1)![2]).toBeCloseTo(5);
  });

  it("if nothing joins it to the floor, they stay underneath", () => {
    expect(plan([-5, LOW, 4], [-6, HIGH, -1.2], ground(BRIDGE)).every(([, y]) => y === LOW)).toBe(true);
  });

  it("walking, they do not fall off the edge, and go from the dock to the bridge", () => {
    expect(stepOnGround(G, [-5, HIGH, -0.8], [0, 0.6])).toEqual([0, 0]);
    expect(stepOnGround(G, [4.2, HIGH, -1.25], [-0.3, 0])).toEqual([-0.3, 0]);
    expect(stepOnGround(G, [-5, LOW, 0.2], [0, -0.3])).toEqual([0, -0.3]);
  });

  it("the body follows the storey it is on", () => {
    const walk = (y: number) => {
      const body: PlanarBody = { position: { x: -5, y, z: 1 }, velocity: { x: 0, y: 0, z: -4 }, halfX: 0.5, halfY: 1, halfZ: 0.2, offsetY: 0 };
      if (y === HIGH) body.position.z = -0.7;
      for (let i = 0; i < 15; i++) stepPlanarBody(body, [], { dt: 1 / 60, restY: (x, z, now) => LOW + groundRiseAt(G.areas!, x, z, now - LOW), gravity: 24 });
      return body.position.y;
    };
    expect([walk(LOW), walk(HIGH)]).toEqual([LOW, HIGH]);
  });

  it("a walkway cut by a fence does not let through, and underneath it does", () => {
    const fence: GroundArea = { id: "fence", outline: box(-3, -2.2, -2, 0), blocked: true, on: "bridge" }, g = ground(DOCK, RAMP, BRIDGE, fence);
    expect(plan([3, HIGH, -1.2], [-7, HIGH, -1.2], g).at(-1)![0]).toBeGreaterThan(-2.1);
    expect(plan([-2.5, LOW, 4], [-2.5, LOW, -5], g).at(-1)).toEqual([-2.5, LOW, -5]);
  });

  let h: Harness;
  beforeEach(() => { resetStores(); h = setup(); });
  afterEach(() => { h.rt.dispose(); resetStores(); });
  it("a trap on the bridge does not go off underneath", async () => {
    const trap: GroundArea = { id: "trap", on: "bridge", outline: box(-6, -2, -4, -0.5), onEnter: [otherwise(act.setFlag("sprung"))] };
    registerScene({ id: "room", label: "room", background: "", playerSpawn: [-5, LOW, 4], ground: ground(DOCK, RAMP, BRIDGE, trap), walls: [], interactions: [] });
    h.rt.executeCommand({ type: "scene:set", sceneId: "room" });
    getSceneState().setPlayerPosition([-5, LOW, -1]);
    await flush();
    expect(getWorldState().flags.sprung).toBeUndefined();
    getSceneState().setPlayerPosition([-3, HIGH, -1]);
    getSceneState().setPlayerPosition([-5, HIGH, -1]);
    await flush();
    expect(getWorldState().flags.sprung).toBe(true);
  });

  it("it is validated", () => {
    const bad = { id: "bad", label: "", background: "", playerSpawn: [0, LOW, 0] as GameVec3, ground: ground({ id: "a", outline: box(0, 0, 1, 1), bridge: true }, { id: "b", outline: box(0, 0, 1, 1), on: "nope" }), walls: [], interactions: [] };
    expect(validateContent({ scenes: [bad], items: [] }).filter(({ code }) => code === "invalid-ground-area")).toHaveLength(2);
  });
});

describe("linked floor boxes", () => {
  const BOXES: WalkBox[] = [{ area: [0, 0, 100, 20], links: [1] }, { area: [40, 20, 60, 60], links: [0, 2] }, { area: [0, 60, 100, 80], links: [1] }, { area: [200, 0, 210, 10], links: [] }];
  it("goes from box to box through what they share", () => {
    expect(walkBoxes(BOXES, { x: 10, y: 10 }, { x: 90, y: 70 })).toEqual({ to: { x: 90, y: 70 }, via: [{ x: 50, y: 20 }, { x: 50, y: 60 }, { x: 90, y: 70 }] });
  });
  it("a closed one cuts the way, and says which one and on which stretch", () => {
    expect(walkBoxes(BOXES, { x: 10, y: 10 }, { x: 90, y: 70 }, (box) => box !== 1)).toMatchObject({ to: { x: 50, y: 20 }, closed: 1, step: 2 });
  });
  it("off the floor the closest counts, and without links there is no way", () => {
    expect(walkBoxes(BOXES, { x: 10, y: 10 }, { x: 30, y: -50 })!.to).toEqual({ x: 30, y: 0 });
    expect(walkBoxes(BOXES, { x: 10, y: 10 }, { x: 205, y: 5 })).toBeNull();
    expect(onWalkBoxes(BOXES, { x: 50, y: 45 }, (box) => box !== 1)).toEqual({ x: 50, y: 60 });
  });
});
