import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, findPath, getSceneState, getWorldState, otherwise, registerScene, validateContent, type GameScene, type GameSceneConfig, type GameSceneGround, type GameVec2, type GroundArea } from "../index";
import { activeGroundAreas, activeWalkable, getConditionContext, groundRiseAt, isInsideWalkable, planNpcPath } from "../advanced";
import { liftPath } from "../game/logic";
import { flush, resetStores, setup, type Harness } from "./sequencerHarness";

const box = (x0: number, z0: number, x1: number, z1: number): GameVec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const RAMP: GroundArea = { id: "ramp", outline: box(2, -5, 6, 5), height: { from: [2, 0], to: [6, 0], heights: [0, 2] } };
const TOP: GroundArea = { id: "top", outline: box(6, -5, 10, 5), height: 2 };
const FENCE: GroundArea = { id: "fence", outline: box(-1, -10, 1, 6), blocked: true, when: { not: { flag: "open" } } };
const TRAP: GroundArea = { id: "trap", outline: box(-6, -2, -4, 2), onEnter: [{ when: { not: { flag: "sprung" } }, do: [act.setFlag("sprung")] }] };
const ground = (...areas: GroundArea[]): GameSceneGround => ({ minX: -10, maxX: 10, minZ: -10, maxZ: 10, y: 0, areas });
const scene = (id: string, ...areas: GroundArea[]): GameSceneConfig => ({ id, label: id, background: "", playerSpawn: [-8, 1.15, 0], ground: ground(...areas), walls: [], interactions: [] });

let h: Harness;
beforeEach(() => { resetStores(); h = setup(); });
afterEach(() => { h.rt.dispose(); resetStores(); });

describe("areas of the floor", () => {
  it("height: flat, on a ramp, and the last one wins where they overlap", () => {
    const rise = (x: number) => groundRiseAt([RAMP, TOP], x, 0);
    expect([rise(0), rise(3), rise(4), rise(8)]).toEqual([0, 0.5, 1, 2]);
    expect(groundRiseAt([TOP, { id: "pit", outline: box(7, -1, 9, 1), height: -1 }], 8, 0)).toBe(-1);
  });

  it("a route follows the relief without leaving its course; without relief it is the same", () => {
    const path = liftPath([0, 1.15, 0], [[8, 1.15, 0]], [RAMP, TOP]);
    expect(path.at(-1)).toEqual([8, 3.15, 0]);
    expect(path.find(([x]) => x === 4)?.[1]).toBeCloseTo(2.15);
    const flat: [number, number, number][] = [[8, 1.15, 0]];
    expect(liftPath([0, 1.15, 0], flat, [TRAP])).toBe(flat);
    const down = liftPath([8, 3.15, 0], [[0, 3.15, 0]], [RAMP, TOP]);
    expect(down.at(-1)![1]).toBeCloseTo(1.15);
  });

  it("a closed area blocks the way only while its condition holds", () => {
    const g = ground(FENCE), shut = activeWalkable(g, getConditionContext());
    expect(isInsideWalkable([0, 0], shut!)).toBe(false);
    expect(activeWalkable({ ...g }, getConditionContext())).toBe(shut);
    const route = findPath({ start: { x: -5, z: 0 }, goal: { x: 5, z: 0 }, bounds: g, walls: [], interactions: [], walkable: shut });
    expect(Math.max(...route!.map((p) => p.z))).toBeGreaterThan(6);
    getWorldState().setFlag("open", true);
    expect(activeWalkable(g)).toBeUndefined();
    expect(activeGroundAreas(g)).toEqual([]);
  });

  it("characters go around it and climb by the ramp", () => {
    const at = { ...scene("npc", RAMP, TOP), hotspots: [] } as unknown as GameScene;
    expect(planNpcPath(at, getConditionContext(), [0, 1.15, 0], [8, 1.15, 0], 0).at(-1)![1]).toBeCloseTo(3.15);
  });

  it("treading on it tells, cuts the walk and runs its script once per entrance", async () => {
    registerScene(scene("room", TRAP));
    h.rt.executeCommand({ type: "scene:set", sceneId: "room" });
    const seen: string[] = [];
    h.rt.on("ground:areaEntered", (e) => seen.push(`${e.areaId} ${e.interrupts}`));
    h.rt.on("ground:areaLeft", (e) => seen.push(`-${e.areaId}`));
    const walk = h.rt.runScript([act.wait(5000)]);
    getSceneState().setPlayerPosition([-5, 1.15, 0]);
    getSceneState().setPlayerPosition([-4.5, 1.15, 0]);
    await flush();
    expect(await walk.done).toBe("cancelled");
    expect(getWorldState().flags.sprung).toBe(true);
    getSceneState().setPlayerPosition([0, 1.15, 0]);
    getSceneState().setPlayerPosition([-5, 1.15, 0]);
    expect(seen).toEqual(["trap true", "-trap", "trap false"]);
  });

  it("appearing inside or with the input locked does not set it off", async () => {
    registerScene({ ...scene("room", TRAP), playerSpawn: [-5, 1.15, 0] });
    h.rt.executeCommand({ type: "scene:set", sceneId: "room" });
    getSceneState().setPlayerPosition([-4.9, 1.15, 0]);
    await flush();
    expect(getWorldState().flags.sprung).toBeUndefined();
    getSceneState().setPlayerPosition([0, 1.15, 0]);
    void h.rt.runScript([act.lockInput(true), act.wait(5000)]);
    await flush();
    getSceneState().setPlayerPosition([-5, 1.15, 0]);
    await flush();
    expect(getWorldState().flags.sprung).toBeUndefined();
  });

  it("it is validated: outline, repeated ids, script and spawn", () => {
    const bad: GameSceneConfig = { ...scene("bad", { id: "a", outline: [[0, 0], [1, 1]] }, { id: "a", outline: box(-9, -1, -7, 1), blocked: true, onEnter: [otherwise(act.giveItem("nope"))] }) };
    const codes = validateContent({ scenes: [bad], items: [] }).map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(["invalid-ground-area", "duplicate-id", "unknown-item", "spawn-outside-walkable"]));
  });
});
