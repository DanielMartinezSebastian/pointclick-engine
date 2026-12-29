import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, cond, createGameRuntime, dialogue, getSceneState, getWorldState, otherwise, useDialogStore, type GameEvent, type GameRuntime, type GameSceneNpc } from "../index";
import { getAvailableVerbs, getConditionContext, getDefaultVerb, isHotspotVisible, npcToHotspot, toRuntimeScene } from "../advanced";
import { HeadlessClock } from "../ports/headlessClock";
import { flush, makeScene, resetStores } from "./sequencerHarness";

const npc = (extra: Partial<GameSceneNpc> = {}): GameSceneNpc => ({
  id: "guard",
  name: "npc.guard",
  characterId: "guard-char",
  position: [2, 0, 3],
  ...extra,
});

let rt: GameRuntime | undefined;
beforeEach(resetStores);
afterEach(() => {
  rt?.dispose();
  rt = undefined;
  resetStores();
  vi.restoreAllMocks();
});

describe("npcToHotspot", () => {
  it("fits the box to a fixed height and keeps it anchored at the feet", () => {
    const h = npcToHotspot(npc({ height: 2.9 }));
    expect(h.halfSize).toEqual([0.55, 1.45, 0.5]);
    expect(h.position[1] - h.halfSize[1]).toBeCloseTo(-0.95);
    const custom = npcToHotspot(npc({ height: 2.9, clickBox: { halfSize: [1, 2, 3], offset: [0, 4, 0] } }));
    expect(custom.halfSize).toEqual([1, 2, 3]);
    expect(custom.position).toEqual([2, 4, 3]);
  });
  it("takes id, name, position and optional fields along", () => {
    const h = npcToHotspot(
      npc({ hasCollision: true, approach: [1, 0, 1], visibleWhen: cond.flag("x") }),
    );
    expect(h).toMatchObject({
      id: "guard",
      label: "npc.guard",
      position: [2, 2, 3],
      hasCollision: true,
      approach: [1, 0, 1],
      visibleWhen: { flag: "x" },
    });
    expect(h.halfSize).toHaveLength(3);
    expect(h.verbs).toBeUndefined();
  });

  it("clickableWhen limits the click and adds up with visibleWhen", () => {
    expect(npcToHotspot(npc({ clickableWhen: cond.flag("awake") })).visibleWhen).toEqual({ flag: "awake" });
    expect(npcToHotspot(npc({ visibleWhen: cond.flag("x"), clickableWhen: cond.flag("awake") })).visibleWhen).toEqual({
      all: [{ flag: "x" }, { flag: "awake" }],
    });
  });

  it("does not add missing optional keys", () => {
    expect(Object.keys(npcToHotspot(npc())).sort()).toEqual(["halfSize", "id", "label", "position"]);
  });

  it("dialogueId is the same as verbs.talk with startDialogue", () => {
    const h = npcToHotspot(npc({ dialogueId: "chat" }));
    expect(h.verbs?.talk).toEqual([{ do: [{ startDialogue: "chat" }] }]);
    expect(getDefaultVerb(h, getConditionContext())).toBe("talk");
  });

  it("dialogueId keeps its other verbs", () => {
    const look = [otherwise(act.emit("looked"))];
    const h = npcToHotspot(npc({ dialogueId: "chat", verbs: { look } }));
    expect(h.verbs?.look).toBe(look);
    expect(getAvailableVerbs(h, getConditionContext())).toEqual(["talk", "look"]);
  });

  it("an explicit verbs.talk comes before dialogueId", () => {
    const talk = [otherwise(act.emit("custom-talk"))];
    expect(npcToHotspot(npc({ dialogueId: "chat", verbs: { talk } })).verbs?.talk).toBe(talk);
  });

  it("does not mutate the NPC and keeps useItem", () => {
    const verbs = { look: [otherwise(act.emit("l"))] };
    const useItem = { key: [otherwise(act.emit("k"))] };
    const n = npc({ dialogueId: "chat", verbs, useItem });
    const h = npcToHotspot(n);
    expect(n.verbs).toBe(verbs);
    expect(verbs).not.toHaveProperty("talk");
    expect(h.useItem).toBe(useItem);
  });

  it("visibleWhen decides whether the resulting hotspot is visible", () => {
    const h = npcToHotspot(npc({ visibleWhen: cond.flag("shown") }));
    expect(isHotspotVisible(h, getConditionContext())).toBe(false);
    getWorldState().setFlag("shown", true);
    expect(isHotspotVisible(h, getConditionContext())).toBe(true);
  });
});

describe("toRuntimeScene with npcs", () => {
  it("moving an NPC shifts its box and approach without mutating the content", () => {
    const n = npc({ follow: {}, approach: [1, 0, 1] });
    const store = getSceneState();
    store.setScene("moving", toRuntimeScene({ ...makeScene("moving"), npcs: [n] }));
    getSceneState().setNpcPosition(n.id, [4, 0, 5]);
    expect(getSceneState().scene.hotspots?.find((h) => h.id === n.id)).toMatchObject({ position: [4, 2, 5], approach: [3, 0, 3] });
    expect(n.position).toEqual([2, 0, 3]);
    getSceneState().setNpcPosition(n.id, [5, 0, 6]);
    expect(getSceneState().scene.hotspots?.find((h) => h.id === n.id)?.position).toEqual([5, 2, 6]);
    store.setScene("other", toRuntimeScene(makeScene("other")));
    expect(getSceneState().npcPositions).toEqual({});
  });
  it("adds the NPCs to hotspots after its own and keeps npcs", () => {
    const hotspots = [
      { id: "door", label: "d", position: [0, 0, 0], halfSize: [1, 1, 1] },
    ] as never;
    const npcs = [npc()];
    const scene = toRuntimeScene(makeScene("s", { hotspots, npcs }));
    expect(scene.hotspots?.map((h) => h.id)).toEqual(["door", "guard"]);
    expect(scene.npcs).toBe(npcs);
    // With listOrder the order decides the click: characters come before the objects they cover.
    expect(toRuntimeScene(makeScene("s", { hotspots, npcs, hotspotPick: "listOrder" })).hotspots?.map((h) => h.id)).toEqual(["guard", "door"]);
  });

  it("without npcs, hotspots is the same reference and npcs does not exist", () => {
    const hotspots = [] as never;
    const scene = toRuntimeScene(makeScene("s", { hotspots }));
    expect(scene.hotspots).toBe(hotspots);
    expect(scene.npcs).toBeUndefined();
    expect(toRuntimeScene(makeScene("plain")).hotspots).toBeUndefined();
  });
});

describe("hotspot:interact with an NPC", () => {
  function start(npcs: GameSceneNpc[]) {
    rt = createGameRuntime({
      scenes: [makeScene("npc-a", { npcs })],
      clock: new HeadlessClock(),
      instantWalk: true,
    });
    rt.executeCommand({ type: "scene:set", sceneId: "npc-a" });
    const events: GameEvent[] = [];
    rt.on("hotspot:interacted", (e) => events.push(e as GameEvent));
    rt.on("hotspot:noAction", (e) => events.push(e as GameEvent));
    rt.on("custom", (e) => events.push(e as GameEvent));
    return events;
  }

  it("the active scene has the NPC as a hotspot", () => {
    start([npc()]);
    expect(getSceneState().scene.hotspots?.map((h) => h.id)).toEqual(["guard"]);
  });

  it("runs the verbs of the NPC", async () => {
    const events = start([npc({ verbs: { look: [otherwise(act.emit("looked"))] } })]);
    rt!.executeCommand({ type: "hotspot:interact", hotspotId: "guard", verb: "look" });
    await flush();
    expect(events.map((e) => e.type)).toEqual(["hotspot:interacted", "custom"]);
  });

  it("an NPC with a false visibleWhen answers hidden", async () => {
    const events = start([npc({ visibleWhen: cond.flag("shown"), verbs: { look: [otherwise()] } })]);
    rt!.executeCommand({ type: "hotspot:interact", hotspotId: "guard", verb: "look" });
    await flush();
    expect(events).toEqual([
      { type: "hotspot:noAction", hotspotId: "guard", verb: "look", reason: "hidden" },
    ]);
  });

  it("talk with dialogueId starts the dialogue of the NPC", async () => {
    rt = createGameRuntime({
      scenes: [makeScene("npc-d", { npcs: [npc({ dialogueId: "guard-chat" })] })],
      dialogues: [
        dialogue.define("guard-chat", "n1", dialogue.node("n1", { speaker: "guard", line: "guard.hi" })),
      ],
      clock: new HeadlessClock(),
      instantWalk: true,
    });
    rt.executeCommand({ type: "scene:set", sceneId: "npc-d" });
    rt.executeCommand({ type: "hotspot:interact", hotspotId: "guard", verb: "talk" });
    await flush();
    expect(useDialogStore.getState().visible).toBe(true);
    expect(useDialogStore.getState().key).toBe("guard.hi");
    expect(useDialogStore.getState().speaker).toBe("guard");
    rt.executeCommand({ type: "dialog:dismiss" });
    await flush();
  });
  it("takes useItemDefault along for the items without a rule of their own", () => {
    const fallback = [{ do: [{ emit: "nope" }] }];
    const h = npcToHotspot({ id: "n", name: "n", characterId: "c", position: [0, 0, 0], useItemDefault: fallback });
    expect(h.useItemDefault).toBe(fallback);
  });
});
