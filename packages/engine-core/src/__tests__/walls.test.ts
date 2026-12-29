import { afterEach, describe, expect, it } from "vitest";
import { activeWalls } from "../game/logic/walls";
import { validateContent } from "../game/narrative/validateContent";
import { resetGameState, useSceneStore } from "../game/state";
import { toRuntimeScene } from "../game/runtime/registry";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameSceneWall } from "../game/types";

const wall = (x: number, extra: Partial<GameSceneWall> = {}): GameSceneWall => ({
  position: [x, 0, 0], halfSize: [1, 1, 1], rotationY: 0, ...extra,
});
const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

describe("activeWalls (walls with when)", () => {
  it("without when, the same array", () => {
    const walls = [wall(0), wall(1)];
    expect(activeWalls(walls, ctx)).toBe(walls);
  });
  it("a wall with when only exists while it holds: the gap of the door", () => {
    const gap = wall(2, { when: { not: { flag: "door.fixed" } } });
    const walls = [wall(0), gap];
    expect(activeWalls(walls, ctx)).toEqual([wall(0), gap]);
    expect(activeWalls(walls, { ...ctx, flags: { "door.fixed": true } })).toEqual([wall(0)]);
  });
});

describe("walls with when in the state and in the validation", () => {
  afterEach(() => resetGameState());
  const scene = (walls: GameSceneWall[]): GameSceneConfig => ({
    id: "a", label: "a", background: "", playerSpawn: [0, 0, 0],
    ground: { minX: -1, maxX: 1, minZ: -1, maxZ: 1, y: 0 }, walls, interactions: [],
  });
  it("setScene keeps the when of the wall", () => {
    const config = scene([wall(0, { when: { flag: "x" } })]);
    useSceneStore.getState().setScene("a", toRuntimeScene(config));
    expect(useSceneStore.getState().scene.walls[0]!.when).toEqual({ flag: "x" });
  });
  it("validateContent checks the condition of the wall", () => {
    const issues = validateContent({ scenes: [scene([wall(0, { when: { wat: 1 } as never })])], items: [] });
    expect(issues.some((i) => i.where.includes("walls[0].when"))).toBe(true);
  });
});
