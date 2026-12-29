import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import {
  createGameRuntime,
  getWorldState,
  useWorldStateStore,
  useSceneStore,
  type GameRuntime,
  type GameSceneConfig,
} from "../index";

function makeScene(id: string): GameSceneConfig {
  return {
    id,
    label: `Scene ${id}`,
    background: "/bg.png",
    playerSpawn: [0, 0, 0],
    ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 },
    walls: [],
    interactions: [],
  };
}

const resetAll = () => {
  getWorldState().reset();
  useSceneStore.setState({ sceneId: "" });
};

let rt: GameRuntime | null = null;
beforeEach(resetAll);
afterEach(() => {
  rt?.dispose();
  rt = null;
  resetAll();
  vi.restoreAllMocks();
});

describe("worldStateStore (without a runtime)", () => {
  it("setFlag guarda y clearFlag borra", () => {
    getWorldState().setFlag("a", true);
    getWorldState().setFlag("n", 3);
    getWorldState().setFlag("s", "x");
    expect(getWorldState().flags).toEqual({ a: true, n: 3, s: "x" });
    getWorldState().clearFlag("n");
    expect(getWorldState().flags).toEqual({ a: true, s: "x" });
  });

  it("setFlag with the same value does not notify subscribers", () => {
    getWorldState().setFlag("a", 1);
    const spy = vi.fn();
    const unsub = useWorldStateStore.subscribe(spy);
    getWorldState().setFlag("a", 1);
    expect(spy).not.toHaveBeenCalled();
    unsub();
  });

  it("clearFlag of a missing flag does not notify", () => {
    const spy = vi.fn();
    const unsub = useWorldStateStore.subscribe(spy);
    getWorldState().clearFlag("nope");
    expect(spy).not.toHaveBeenCalled();
    unsub();
  });

  it("markSceneVisited does not duplicate and keeps the order", () => {
    const w = getWorldState();
    w.markSceneVisited("b");
    w.markSceneVisited("a");
    w.markSceneVisited("b");
    expect(getWorldState().visitedSceneIds).toEqual(["b", "a"]);
  });

  it("setAll replaces flags and scenes (without duplicates)", () => {
    getWorldState().setFlag("old", 1);
    getWorldState().setAll({ flags: { k: "v" }, visitedSceneIds: ["x", "y", "x"] });
    expect(getWorldState().flags).toEqual({ k: "v" });
    expect(getWorldState().visitedSceneIds).toEqual(["x", "y"]);
  });

  it("reset empties everything", () => {
    getWorldState().setFlag("a", true);
    getWorldState().markSceneVisited("s");
    getWorldState().reset();
    expect(getWorldState().flags).toEqual({});
    expect(getWorldState().visitedSceneIds).toEqual([]);
  });
});

describe("runtime: commands and event state:flagChanged", () => {
  it("state:setFlag writes, and emits without previous the first time", () => {
    rt = createGameRuntime();
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    rt.executeCommand({ type: "state:setFlag", name: "door", value: true });
    expect(getWorldState().flags.door).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    const ev = spy.mock.calls[0]![0];
    expect(ev).toEqual({ type: "state:flagChanged", name: "door", value: true });
    expect("previous" in ev).toBe(false);
  });

  it("the event has previous when the value changes", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "state:setFlag", name: "n", value: 1 });
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    rt.executeCommand({ type: "state:setFlag", name: "n", value: 2 });
    expect(spy).toHaveBeenCalledWith({ type: "state:flagChanged", name: "n", value: 2, previous: 1 });
  });

  it("the same value does not emit", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "state:setFlag", name: "n", value: 1 });
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    rt.executeCommand({ type: "state:setFlag", name: "n", value: 1 });
    expect(spy).not.toHaveBeenCalled();
  });

  it("state:clearFlag emits with previous and without value", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "state:setFlag", name: "s", value: "x" });
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    rt.executeCommand({ type: "state:clearFlag", name: "s" });
    expect(getWorldState().flags).toEqual({});
    expect(spy).toHaveBeenCalledWith({ type: "state:flagChanged", name: "s", previous: "x" });
  });

  it("clearFlag of a missing flag does not emit", () => {
    rt = createGameRuntime();
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    rt.executeCommand({ type: "state:clearFlag", name: "zz" });
    expect(spy).not.toHaveBeenCalled();
  });

  it("emits with getWorldState().setFlag directly too", () => {
    rt = createGameRuntime();
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    getWorldState().setFlag("direct", 7);
    expect(spy).toHaveBeenCalledWith({ type: "state:flagChanged", name: "direct", value: 7 });
  });

  it("setAll emits one event for each flag that differs", () => {
    rt = createGameRuntime();
    getWorldState().setFlag("a", 1);
    getWorldState().setFlag("b", 1);
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    getWorldState().setAll({ flags: { b: 1, c: 2 }, visitedSceneIds: [] });
    const names = spy.mock.calls.map((c) => c[0].name).sort();
    expect(names).toEqual(["a", "c"]);
  });
});

describe("runtime: visited scenes and dispose", () => {
  it("scene:set marks scenes as visited, without duplicates and in order", () => {
    rt = createGameRuntime({ scenes: [makeScene("w-a"), makeScene("w-b")] });
    rt.executeCommand({ type: "scene:set", sceneId: "w-a" });
    rt.executeCommand({ type: "scene:set", sceneId: "w-b" });
    rt.executeCommand({ type: "scene:set", sceneId: "w-a" });
    expect(getWorldState().visitedSceneIds).toEqual(["w-a", "w-b"]);
  });

  it("marks the scene that is already active on creating the runtime", () => {
    useSceneStore.setState({ sceneId: "pre-active" });
    rt = createGameRuntime();
    expect(getWorldState().visitedSceneIds).toEqual(["pre-active"]);
  });

  it("after dispose nothing is emitted or marked", () => {
    rt = createGameRuntime({ scenes: [makeScene("w-c")] });
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    const scene = rt.getScenes()["w-c"]!;
    rt.dispose();
    getWorldState().setFlag("late", true);
    useSceneStore.getState().setScene("w-c", scene as never);
    expect(spy).not.toHaveBeenCalled();
    expect(getWorldState().visitedSceneIds).toEqual([]);
    rt = null;
  });

  it("a second runtime after dispose does not duplicate events", () => {
    const first = createGameRuntime();
    first.dispose();
    rt = createGameRuntime();
    const spy = vi.fn();
    rt.on("state:flagChanged", spy);
    getWorldState().setFlag("once", true);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
