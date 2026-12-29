import { afterEach, expect, it } from "vitest";

import { act, getSceneState, type GameSceneConfig } from "../index";
import { createPlaythrough } from "../testing";

let game: ReturnType<typeof createPlaythrough> | null = null;
afterEach(() => { game?.dispose(); game = null; });

/** An L-shaped floor: the shortcut between its two tips goes outside. */
const ROOM = {
  id: "room", label: "room", background: "b.png", playerSpawn: [-8, 0, 8], walls: [], interactions: [],
  ground: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, y: -2, walkable: { outline: [[-10, -10], [-6, -10], [-6, 6], [10, 6], [10, 10], [-10, 10]], clearance: [0.2, 0.2] } },
} as unknown as GameSceneConfig;

it("with `straight` it goes straight outside the floor; with `through`, along the floor as far as it reaches", async () => {
  const steps = async (options: { through?: boolean; straight?: boolean }) => {
    game?.dispose();
    game = createPlaythrough({ scenes: [ROOM], items: [] }, { initialSceneId: "room" });
    getSceneState().placePlayer([-8, 0, -8]);
    let points = 0;
    const off = game.runtime.on("player:walkStarted", () => { points = getSceneState().playerWalkingState!.pathPoints.length; });
    game.runtime.runScript([act.walkTo([8, 0, 8], options)]);
    await game.settle(); off();
    const [x, , z] = getSceneState().playerPosition;
    return { points, at: [Math.round(x), Math.round(z)] };
  };
  expect(await steps({ straight: true })).toEqual({ points: 2, at: [8, 8] });
  const around = await steps({ through: true });
  expect(around.points).toBeGreaterThan(2);
  expect(around.at).toEqual([8, 8]);
});
