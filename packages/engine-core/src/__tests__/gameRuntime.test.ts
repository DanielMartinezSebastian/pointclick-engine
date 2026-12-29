import { describe, it, expect, vi, afterEach } from "vitest";
import { createGameRuntime, getGameRuntime, getGameState, getGameActions, registerScene, registerItem, registerRule, useSceneStore, type GameRuntime, type GameSceneConfig, type GameItemConfig, type GameRuleConfig } from "../index";
import { HeadlessClock, systemClock, toRuntimeScene } from "../advanced";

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

function makeItem(id: string): GameItemConfig {
  return {
    id,
    name: id,
    spriteUrl: "/i.png",
    interactionRules: {},
    defaultRule: { outcome: "return" },
  };
}

const makeRule = (key: string): GameRuleConfig => ({ key, phrases: ["hola"] });

let rt: GameRuntime | null = null;
afterEach(() => {
  rt?.dispose();
  rt = null;
  vi.restoreAllMocks();
});

describe("registry", () => {
  it("createGameRuntime returns the registered scenes/items/rules", () => {
    rt = createGameRuntime({
      scenes: [makeScene("rt-a")],
      items: [makeItem("rt-item")],
      rules: [makeRule("rt.rule")],
    });
    expect(rt.getScenes()["rt-a"]).toMatchObject({ id: "rt-a" });
    expect(rt.getItems()["rt-item"]).toMatchObject({ id: "rt-item" });
    expect(rt.getRules()["rt.rule"]).toMatchObject({ key: "rt.rule" });
  });

  it("registering again replaces by id/key", () => {
    registerScene(makeScene("rt-over", { label: "v1" }));
    registerScene(makeScene("rt-over", { label: "v2" }));
    registerItem({ ...makeItem("rt-over-i"), name: "v1" });
    registerItem({ ...makeItem("rt-over-i"), name: "v2" });
    registerRule({ key: "rt.over", phrases: ["v1"] });
    registerRule({ key: "rt.over", phrases: ["v2"] });
    rt = createGameRuntime();
    expect(rt.getScenes()["rt-over"]!.label).toBe("v2");
    expect(rt.getItems()["rt-over-i"]!.name).toBe("v2");
    expect(rt.getRules()["rt.over"]!.phrases).toEqual(["v2"]);
  });

  it("toRuntimeScene keeps transitions and music", () => {
    const cfg = makeScene("rt-conv", {
      music: { trackUrl: "/m.mp3" },
      transitions: [
        { id: "t", kind: "collision", targetSceneId: "x", position: [0, 0, 0], halfSize: [1, 1, 1] },
      ],
    });
    const scene = toRuntimeScene(cfg);
    expect(scene.music).toEqual({ trackUrl: "/m.mp3" });
    expect(scene.transitions).toHaveLength(1);
  });

  it("toRuntimeScene keeps overlays (and without them, undefined)", () => {
    const overlays = [{ id: "door", image: "/door.png", when: { flag: "door.fixed" } }];
    expect(toRuntimeScene(makeScene("rt-over-a", { overlays })).overlays).toBe(overlays);
    expect(toRuntimeScene(makeScene("rt-over-b")).overlays).toBeUndefined();
  });

  it("getPlayerLight returns the playerLight of the config (or undefined)", () => {
    const torch = { id: "torch", kind: "spot" as const, color: "#fff", intensity: 1, radius: 6, flicker: 0.2 };
    rt = createGameRuntime({ scenes: [makeScene("rt-pl-a")], playerLight: torch });
    expect(rt.getPlayerLight()).toBe(torch);
    rt.dispose();
    rt = createGameRuntime({ scenes: [makeScene("rt-pl-b")] });
    expect(rt.getPlayerLight()).toBeUndefined();
    expect(Math.abs(rt.getClock().now() - systemClock.now())).toBeLessThan(50);
    rt.dispose();
    const clock = new HeadlessClock();
    rt = createGameRuntime({ scenes: [makeScene("rt-pl-c")], clock });
    clock.advance(70);
    expect(rt.getClock().now()).toBe(70);
  });

  it("toRuntimeScene keeps lighting and camera (and without them, undefined)", () => {
    const lighting = { ambient: { color: "#000", intensity: 0.1 }, dark: "/dark.png", lights: [] };
    const camera = { effects: { vignette: 0.3, focus: { mode: "layers" as const, background: 4 } } };
    const scene = toRuntimeScene(makeScene("rt-light-a", { lighting, camera }));
    expect(scene.lighting).toBe(lighting);
    expect(scene.camera).toBe(camera);
    const plain = toRuntimeScene(makeScene("rt-light-b"));
    expect(plain.lighting).toBeUndefined();
    expect(plain.camera).toBeUndefined();
  });
});

describe("scene commands", () => {
  it("scene:set keeps transitions and music in the store", () => {
    rt = createGameRuntime({
      scenes: [
        makeScene("rt-full", {
          music: { trackUrl: "/m.mp3", persistAcrossScenes: true },
          transitions: [
            { id: "t1", kind: "collision", targetSceneId: "rt-b", position: [1, 0, 1], halfSize: [1, 1, 1] },
          ],
        }),
      ],
    });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-full" });
    const { scene, sceneId } = useSceneStore.getState();
    expect(sceneId).toBe("rt-full");
    expect(scene.music).toEqual({ trackUrl: "/m.mp3", persistAcrossScenes: true });
    expect(scene.transitions?.map((t) => t.id)).toEqual(["t1"]);
  });

  it("scene:set emits scene:changed", () => {
    rt = createGameRuntime({ scenes: [makeScene("rt-ev")] });
    const handler = vi.fn();
    rt.on("scene:changed", handler);
    rt.executeCommand({ type: "scene:set", sceneId: "rt-ev" });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]![0]).toMatchObject({ sceneId: "rt-ev" });
  });

  it("scene:set with an unregistered scene warns and changes nothing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    rt = createGameRuntime({ scenes: [makeScene("rt-keep")] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-keep" });
    rt.executeCommand({ type: "scene:set", sceneId: "missing" });
    expect(warn).toHaveBeenCalled();
    expect(getGameState().sceneId).toBe("rt-keep");
  });

  it("scene:respawn increases respawnSignal", () => {
    rt = createGameRuntime();
    const before = getGameState().respawnSignal;
    rt.executeCommand({ type: "scene:respawn" });
    expect(getGameState().respawnSignal).toBe(before + 1);
  });

  it("player:move updates the position", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "player:move", position: [2, 0, 3] });
    expect(getGameState().playerPosition).toEqual([2, 0, 3]);
  });
});

describe("transition commands", () => {
  const scenes = () => [
    makeScene("rt-from", {
      transitions: [
        { id: "go", kind: "collision", targetSceneId: "rt-to", position: [3, 0, 3], halfSize: [1, 1, 1] },
        { id: "bad", kind: "collision", targetSceneId: "rt-missing", position: [3, 0, 3], halfSize: [1, 1, 1] },
      ],
    }),
    makeScene("rt-to"),
  ];

  it("transition:activate changes scene and emits started + completed", () => {
    rt = createGameRuntime({ scenes: scenes() });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-from" });
    const started = vi.fn();
    const completed = vi.fn();
    rt.on("transition:started", started);
    rt.on("transition:completed", completed);
    rt.executeCommand({ type: "transition:activate", transitionId: "go" });
    expect(getGameState().sceneId).toBe("rt-to");
    expect(started).toHaveBeenCalledWith({ type: "transition:started", transitionId: "go" });
    expect(completed).toHaveBeenCalledWith({
      type: "transition:completed",
      fromSceneId: "rt-from",
      toSceneId: "rt-to",
    });
  });

  it("an unknown transition:activate warns and does not change scene", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    rt = createGameRuntime({ scenes: scenes() });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-from" });
    rt.executeCommand({ type: "transition:activate", transitionId: "nope" });
    expect(warn).toHaveBeenCalled();
    expect(getGameState().sceneId).toBe("rt-from");
  });

  it("transition:activate to an unregistered scene emits started but not completed", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    rt = createGameRuntime({ scenes: scenes() });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-from" });
    const started = vi.fn();
    const completed = vi.fn();
    rt.on("transition:started", started);
    rt.on("transition:completed", completed);
    rt.executeCommand({ type: "transition:activate", transitionId: "bad" });
    expect(started).toHaveBeenCalledTimes(1);
    expect(completed).not.toHaveBeenCalled();
    expect(getGameState().sceneId).toBe("rt-from");
  });
});

describe("player:walkTo", () => {
  it("a reachable destination sets playerWalkingState and emits walkStarted", () => {
    rt = createGameRuntime({ scenes: [makeScene("rt-walk")] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-walk" });
    useSceneStore.getState().setPlayerWalkingState(null);
    const started = vi.fn();
    rt.on("player:walkStarted", started);
    rt.executeCommand({ type: "player:walkTo", position: [3, 0, 3] });
    const walking = useSceneStore.getState().playerWalkingState;
    expect(walking?.isActive).toBe(true);
    expect(walking!.pathPoints.length).toBeGreaterThanOrEqual(2);
    expect(walking!.targetPosition).toEqual([3, 0, 3]);
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("an unreachable destination emits walkAborted and does not use console.log", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    // A solid block over the whole floor leaves the player without a route.
    const blocker = {
      id: "blocker",
      position: [0, 0, 0],
      halfSize: [20, 1, 20],
      hasCollision: true,
    } as unknown as GameSceneConfig["interactions"][number];
    rt = createGameRuntime({ scenes: [makeScene("rt-walk2", { interactions: [blocker] })] });
    rt.executeCommand({ type: "scene:set", sceneId: "rt-walk2" });
    useSceneStore.getState().setPlayerWalkingState(null);
    const aborted = vi.fn();
    rt.on("player:walkAborted", aborted);
    rt.executeCommand({ type: "player:walkTo", position: [99, 0, 99] });
    expect(aborted).toHaveBeenCalledWith({ type: "player:walkAborted", reason: "unreachable" });
    expect(useSceneStore.getState().playerWalkingState).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });
});

describe("dialog / inventory commands", () => {
  it("dialog:trigger without an adapter does not throw and emits the event", () => {
    rt = createGameRuntime({ rules: [makeRule("rt.dlg")] });
    const handler = vi.fn();
    rt.on("dialog:triggered", handler);
    expect(() => rt!.executeCommand({ type: "dialog:trigger", dialogKey: "rt.dlg" })).not.toThrow();
    expect(handler).toHaveBeenCalledWith({
      type: "dialog:triggered",
      text: "hola",
      dialogKey: "rt.dlg",
      source: "command",
      voice: "rt.dlg",
    });
  });

  it("dialog:trigger with a key without a rule uses the key as text and calls the adapter", () => {
    const adapter = { show: vi.fn(), hide: vi.fn() };
    rt = createGameRuntime({ dialogAdapter: adapter });
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "rt.no.rule" });
    expect(adapter.show).toHaveBeenCalledWith("rt.no.rule", "rt.no.rule");
  });

  it("dialog:dismiss includes the active key and calls hide", () => {
    const adapter = { show: vi.fn(), hide: vi.fn() };
    rt = createGameRuntime({ dialogAdapter: adapter });
    const handler = vi.fn();
    rt.on("dialog:dismissed", handler);
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "k" });
    rt.executeCommand({ type: "dialog:dismiss" });
    expect(adapter.hide).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ type: "dialog:dismissed", dialogKey: "k" });
  });

  it("inventory:toggle delegates to the adapter and is a no-op without it", () => {
    const adapter = { toggle: vi.fn(), isOpen: () => false };
    rt = createGameRuntime({ inventoryAdapter: adapter });
    rt.executeCommand({ type: "inventory:toggle" });
    expect(adapter.toggle).toHaveBeenCalledTimes(1);
    rt.dispose();
    rt = createGameRuntime();
    expect(() => rt!.executeCommand({ type: "inventory:toggle" })).not.toThrow();
  });
});

describe("accessors, bus and dispose", () => {
  it("getGameState / getGameActions.setScene work without hooks", () => {
    registerScene(makeScene("rt-acc"));
    getGameActions().setScene("rt-acc");
    expect(getGameState().sceneId).toBe("rt-acc");
  });

  it("getGameActions.setScene keeps transitions and music", () => {
    registerScene(
      makeScene("rt-acc2", {
        music: { trackUrl: "/x.mp3" },
        transitions: [
          { id: "q", kind: "collision", targetSceneId: "a", position: [0, 0, 0], halfSize: [1, 1, 1] },
        ],
      }),
    );
    getGameActions().setScene("rt-acc2");
    const { scene } = getGameState();
    expect(scene.music?.trackUrl).toBe("/x.mp3");
    expect(scene.transitions).toHaveLength(1);
  });

  it("getGameActions.setScene with an unregistered scene warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    getGameActions().setScene("rt-ghost");
    expect(warn).toHaveBeenCalled();
  });

  it("emit and on work, and unsubscribe drops the subscription", () => {
    rt = createGameRuntime();
    const handler = vi.fn();
    const off = rt.on("dialog:dismissed", handler);
    rt.emit({ type: "dialog:dismissed" });
    off();
    rt.emit({ type: "dialog:dismissed" });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("getGameRuntime returns the active handle", () => {
    rt = createGameRuntime();
    expect(getGameRuntime()).toBe(rt);
  });

  it("dispose cleans bus, commands and singleton", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    rt = createGameRuntime({ scenes: [makeScene("rt-disp")] });
    const handler = vi.fn();
    rt.on("scene:changed", handler);
    rt.dispose();
    expect(getGameRuntime()).toBeNull();
    // commands cleared: it no longer changes scene
    const before = getGameState().sceneId;
    rt.executeCommand({ type: "scene:set", sceneId: "rt-disp" });
    expect(getGameState().sceneId).toBe(before);
    // emitter of the store off and bus empty
    useSceneStore.getState().setScene("rt-disp", toRuntimeScene(makeScene("rt-disp")));
    expect(handler).not.toHaveBeenCalled();
    rt = null;
  });

  it("disposing of an old runtime does not delete the singleton of the new one", () => {
    const first = createGameRuntime();
    const second = createGameRuntime();
    first.dispose();
    expect(getGameRuntime()).toBe(second);
    rt = second;
  });
});
