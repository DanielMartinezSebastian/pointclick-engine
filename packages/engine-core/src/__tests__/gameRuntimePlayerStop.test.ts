import { describe, it, expect, vi, afterEach } from "vitest";
import {
  createGameRuntime,
  registerScene,
  useSceneStore,
  type GameRuntime,
  type GameSceneConfig,
} from "../index";

function makeScene(id: string, extra: Partial<GameSceneConfig> = {}): GameSceneConfig {
  return {
    id,
    label: `Scene ${id}`,
    background: "/bg.png",
    playerSpawn: [0, 0, 0],
    ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 },
    walls: [],
    interactions: [],
    ...extra,
  };
}

let rt: GameRuntime | null = null;
afterEach(() => {
  rt?.dispose();
  rt = null;
  vi.restoreAllMocks();
});

describe("player:stop", () => {
  it("tras player:walkTo a destino alcanzable, player:stop deja playerWalkingState inactivo o nulo", () => {
    rt = createGameRuntime({ scenes: [makeScene("rt-stop-1")] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-stop-1" });
    useSceneStore.getState().setPlayerWalkingState(null);

    // Start a walk
    rt.executeCommand({ type: "player:walkTo", position: [3, 0, 3] });
    const walking = useSceneStore.getState().playerWalkingState;
    expect(walking?.isActive).toBe(true);

    // Stop the walk
    rt.executeCommand({ type: "player:stop" });
    const stopped = useSceneStore.getState().playerWalkingState;
    expect(stopped).toBeNull();
  });

  it("emits player:walkAborted with reason: 'user-input' exactly once", () => {
    rt = createGameRuntime({ scenes: [makeScene("rt-stop-2")] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-stop-2" });
    useSceneStore.getState().setPlayerWalkingState(null);

    const aborted = vi.fn();
    rt.on("player:walkAborted", aborted);

    // Start a walk
    rt.executeCommand({ type: "player:walkTo", position: [3, 0, 3] });

    // Stop the walk
    rt.executeCommand({ type: "player:stop" });

    expect(aborted).toHaveBeenCalledTimes(1);
    expect(aborted).toHaveBeenCalledWith({
      type: "player:walkAborted",
      reason: "user-input",
    });
  });

  it("player:walkTo keeps the y of the player on the route (not that of the floor)", () => {
    // An `approach` is written with the y of the floor; the renderer uses the y of the route as the middle of the body, and with that of the floor it
    // sank it and sent it back to the spawn.
    rt = createGameRuntime({
      scenes: [makeScene("rt-walk-y", { playerSpawn: [0, -1.1, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: -2.15 } })],
    });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-walk-y" });
    useSceneStore.getState().setPlayerWalkingState(null);

    rt.executeCommand({ type: "player:walkTo", position: [3, -2.15, 3] });
    const points = useSceneStore.getState().playerWalkingState?.pathPoints ?? [];
    expect(points.length).toBeGreaterThanOrEqual(2);
    expect(points.every((p) => p[1] === -1.1)).toBe(true);
    const end = points[points.length - 1]!;
    expect([end[0], end[2]]).toEqual([3, 3]);
  });

  it("player:stop without a walk under way emits nothing", () => {
    rt = createGameRuntime({ scenes: [makeScene("rt-stop-3")] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-stop-3" });
    useSceneStore.getState().setPlayerWalkingState(null);

    const aborted = vi.fn();
    rt.on("player:walkAborted", aborted);

    // Try to stop without a walk
    rt.executeCommand({ type: "player:stop" });

    expect(aborted).not.toHaveBeenCalled();
    expect(useSceneStore.getState().playerWalkingState).toBeNull();
  });
});
