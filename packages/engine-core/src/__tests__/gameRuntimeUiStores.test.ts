import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import {
  createGameRuntime,
  getGameState,
  getDialogState,
  getInventoryUiState,
  useDialogStore,
  useInventoryUiStore,
  type GameRuntime,
  type GameSceneConfig,
} from "../index";

function makeScene(id: string, extra: Partial<GameSceneConfig> = {}): GameSceneConfig {
  return {
    id,
    label: `Scene ${id}`,
    background: "/bg.png",
    playerSpawn: [1, 0, 1],
    ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 },
    walls: [],
    interactions: [],
    ...extra,
  };
}

const resetStores = () => {
  useDialogStore.setState({ text: "", key: undefined, visible: false, triggerCount: 0 });
  useInventoryUiStore.setState({ isOpen: false });
};

let rt: GameRuntime | null = null;
beforeEach(resetStores);
afterEach(() => {
  rt?.dispose();
  rt = null;
  resetStores();
  vi.restoreAllMocks();
});

describe("scene:set / transition:activate with spawn", () => {
  it("scene:set without spawnPosition uses the playerSpawn of the scene", () => {
    rt = createGameRuntime({ scenes: [makeScene("ui-a")] });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-a" });
    expect(getGameState().playerPosition).toEqual([1, 0, 1]);
  });

  it("scene:set with spawnPosition places the player there", () => {
    rt = createGameRuntime({ scenes: [makeScene("ui-a")] });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-a", spawnPosition: [3, 0, -2] });
    expect(getGameState().playerPosition).toEqual([3, 0, -2]);
  });

  const withTransition = (spawnPosition?: [number, number, number]) => [
    makeScene("ui-from", {
      transitions: [
        {
          id: "ui-go",
          kind: "collision",
          targetSceneId: "ui-to",
          position: [0, 0, 0],
          halfSize: [1, 1, 1],
          ...(spawnPosition ? { spawnPosition } : {}),
        },
      ],
    }),
    makeScene("ui-to", { playerSpawn: [9, 0, 9] }),
  ];

  it("transition:activate with spawnPosition uses it", () => {
    rt = createGameRuntime({ scenes: withTransition([2, 0, 4]) });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-from" });
    rt.executeCommand({ type: "transition:activate", transitionId: "ui-go" });
    expect(getGameState().sceneId).toBe("ui-to");
    expect(getGameState().playerPosition).toEqual([2, 0, 4]);
  });

  it("transition:activate without spawnPosition uses the playerSpawn of the destination", () => {
    rt = createGameRuntime({ scenes: withTransition() });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-from" });
    rt.executeCommand({ type: "transition:activate", transitionId: "ui-go" });
    expect(getGameState().playerPosition).toEqual([9, 0, 9]);
  });
});

describe("dialog without an adapter (store of the core)", () => {
  it("dialog:trigger writes to the store of the core", () => {
    rt = createGameRuntime({ rules: [{ key: "ui.d", phrases: ["hola"] }] });
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "ui.d" });
    expect(getDialogState()).toMatchObject({ text: "hola", key: "ui.d", visible: true });
  });

  it("dialog:dismiss hides the line", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "ui.x" });
    rt.executeCommand({ type: "dialog:dismiss" });
    expect(getDialogState().visible).toBe(false);
  });

  it("triggerCount goes up on every trigger and not on dismiss", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "a" });
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "a" });
    expect(getDialogState().triggerCount).toBe(2);
    rt.executeCommand({ type: "dialog:dismiss" });
    expect(getDialogState().triggerCount).toBe(2);
  });

  it("with dialogAdapter the store of the core is not touched", () => {
    const adapter = { show: vi.fn(), hide: vi.fn() };
    rt = createGameRuntime({ dialogAdapter: adapter });
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "k" });
    rt.executeCommand({ type: "dialog:dismiss" });
    expect(adapter.show).toHaveBeenCalledWith("k", "k");
    expect(adapter.hide).toHaveBeenCalled();
    expect(getDialogState()).toMatchObject({ visible: false, triggerCount: 0, text: "" });
  });

  it("changing scene closes the open bubble and emits dialog:dismissed", () => {
    rt = createGameRuntime({ scenes: [makeScene("ui-a"), makeScene("ui-b")] });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-a" });
    const dismissed = vi.fn();
    rt.on("dialog:dismissed", dismissed);
    rt.executeCommand({ type: "dialog:trigger", dialogKey: "npc.line", speaker: "npc" });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-b" });
    expect(getDialogState().visible).toBe(false);
    expect(dismissed).toHaveBeenCalledWith(expect.objectContaining({ dialogKey: "npc.line" }));
  });

  it("changing scene also closes a bubble shown directly in the store", () => {
    rt = createGameRuntime({ scenes: [makeScene("ui-a"), makeScene("ui-b")] });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-a" });
    useDialogStore.getState().show("mirar");
    rt.executeCommand({ type: "scene:set", sceneId: "ui-b" });
    expect(getDialogState().visible).toBe(false);
  });

  it("without an open bubble, changing scene does not emit dialog:dismissed", () => {
    rt = createGameRuntime({ scenes: [makeScene("ui-a"), makeScene("ui-b")] });
    const dismissed = vi.fn();
    rt.on("dialog:dismissed", dismissed);
    rt.executeCommand({ type: "scene:set", sceneId: "ui-a" });
    rt.executeCommand({ type: "scene:set", sceneId: "ui-b" });
    expect(dismissed).not.toHaveBeenCalled();
  });

  it("show of the store keeps its shape (key is optional)", () => {
    useDialogStore.getState().show("t");
    expect(getDialogState()).toMatchObject({ text: "t", key: undefined, visible: true, triggerCount: 1 });
  });
});

describe("inventory without an adapter (store of the core)", () => {
  it("inventory:toggle toggles the store", () => {
    rt = createGameRuntime();
    rt.executeCommand({ type: "inventory:toggle" });
    expect(getInventoryUiState().isOpen).toBe(true);
    rt.executeCommand({ type: "inventory:toggle" });
    expect(getInventoryUiState().isOpen).toBe(false);
  });

  it("with inventoryAdapter the store of the core is not touched", () => {
    const adapter = { toggle: vi.fn(), isOpen: () => false };
    rt = createGameRuntime({ inventoryAdapter: adapter });
    rt.executeCommand({ type: "inventory:toggle" });
    expect(adapter.toggle).toHaveBeenCalledTimes(1);
    expect(getInventoryUiState().isOpen).toBe(false);
  });

  it("open/close of the store work", () => {
    getInventoryUiState().open();
    expect(getInventoryUiState().isOpen).toBe(true);
    getInventoryUiState().close();
    expect(getInventoryUiState().isOpen).toBe(false);
  });
});
