import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, branch, cond, createGameRuntime, getInventoryState, getPlacedItemsState, getWorldState, otherwise, type ConditionContext, type GameEvent, type GameRuntime, type GameSceneConfig, type PlacedSceneItem, type SceneInitialItem } from "../index";
import { evaluateTransitionGate, getConditionContext, getDeclaredScene, getSceneRuleContext, resolveEnterScript, resolveInitialItems, toRuntimeScene } from "../advanced";
import { HeadlessClock } from "../ports/headlessClock";
import { flush, makeItem, makeScene, resetStores } from "./sequencerHarness";

const placed = (itemId: string, extra: Partial<PlacedSceneItem> = {}): PlacedSceneItem => ({
  id: `p-${itemId}`,
  itemId,
  interactionId: "spot",
  name: itemId,
  spriteUrl: `/${itemId}.png`,
  worldPosition: [0, 0, 0],
  canPickup: true,
  ...extra,
});

const ctx = (extra: Partial<ConditionContext> = {}): ConditionContext => ({
  flags: {},
  inventory: [],
  placedItems: [],
  sceneId: "room",
  visitedSceneIds: [],
  ...extra,
});

const trophyRule = cond.all(cond.not(cond.itemPlaced("trophy")), cond.not(cond.hasItem("trophy")));

beforeEach(resetStores);

describe("resolveInitialItems", () => {
  it("returns null without initialItems", () => {
    expect(resolveInitialItems("room", undefined, ctx())).toBeNull();
  });
  it("returns [] with an empty initialItems", () => {
    expect(resolveInitialItems("room", [], ctx())).toEqual([]);
  });
  it("includes items without when", () => {
    const out = resolveInitialItems("room", [{ item: placed("a") }, { item: placed("b") }], ctx());
    expect(out?.map((i) => i.itemId)).toEqual(["a", "b"]);
  });
  it("filters by when", () => {
    const entries: SceneInitialItem[] = [
      { item: placed("a"), when: cond.flag("on") },
      { item: placed("b"), when: cond.flag("off") },
    ];
    const out = resolveInitialItems("room", entries, ctx({ flags: { on: true } }));
    expect(out?.map((i) => i.itemId)).toEqual(["a"]);
  });
  it("gives a sceneId only if it is missing", () => {
    const out = resolveInitialItems(
      "room",
      [{ item: placed("a") }, { item: placed("b", { sceneId: "other" }) }],
      ctx(),
    );
    expect(out?.map((i) => i.sceneId)).toEqual(["room", "other"]);
  });
  it("does not mutate the original item", () => {
    const item = placed("a");
    resolveInitialItems("room", [{ item }], ctx());
    expect(item.sceneId).toBeUndefined();
  });
  it("rule of the trophy: it is added if it is in no scene and not in the inventory", () => {
    const entries: SceneInitialItem[] = [{ item: placed("trophy"), when: trophyRule }];
    expect(resolveInitialItems("room", entries, ctx())).toHaveLength(1);
  });
  it("rule of the trophy: it is not added if it is already placed in another scene", () => {
    const entries: SceneInitialItem[] = [{ item: placed("trophy"), when: trophyRule }];
    const placedElsewhere = [placed("trophy", { sceneId: "other" })];
    expect(resolveInitialItems("room", entries, ctx({ placedItems: placedElsewhere }))).toEqual([]);
  });
  it("rule of the trophy: it is not added if the player carries it", () => {
    const entries: SceneInitialItem[] = [{ item: placed("trophy"), when: trophyRule }];
    const inventory = [{ id: "trophy", name: "t", spriteUrl: "/t.png", quantity: 1 }];
    expect(resolveInitialItems("room", entries, ctx({ inventory }))).toEqual([]);
  });
  it("ignores malformed entries", () => {
    const bad = [null, {}, { item: placed("a") }] as unknown as SceneInitialItem[];
    expect(resolveInitialItems("room", bad, ctx())?.map((i) => i.itemId)).toEqual(["a"]);
  });
});

describe("resolveEnterScript", () => {
  it("null without onEnter", () => {
    expect(resolveEnterScript(undefined, ctx())).toBeNull();
  });
  it("picks the first branch that holds", () => {
    const script = resolveEnterScript(
      [branch(cond.flag("x"), act.emit("x")), otherwise(act.emit("default"))],
      ctx(),
    );
    expect(script).toEqual([act.emit("default")]);
  });
  it("null if no branch holds", () => {
    expect(resolveEnterScript([branch(cond.flag("x"), act.emit("x"))], ctx())).toBeNull();
  });
  it("only the first time, with not(visited)", () => {
    const onEnter = [branch(cond.not(cond.visited("room")), act.emit("welcome"))];
    expect(resolveEnterScript(onEnter, ctx())).not.toBeNull();
    expect(resolveEnterScript(onEnter, ctx({ visitedSceneIds: ["room"] }))).toBeNull();
  });
});

describe("evaluateTransitionGate", () => {
  it("allows without when", () => {
    expect(evaluateTransitionGate({}, ctx())).toEqual({ allowed: true });
  });
  it("allows if when holds", () => {
    expect(evaluateTransitionGate({ when: cond.flag("ok") }, ctx({ flags: { ok: true } }))).toEqual({
      allowed: true,
    });
  });
  it("blocks with the script blocked if when does not hold", () => {
    const blocked = [act.emit("nope")];
    expect(evaluateTransitionGate({ when: cond.flag("ok"), blocked }, ctx())).toEqual({
      allowed: false,
      blocked,
    });
  });
  it("blocks with an empty script if there is no blocked", () => {
    expect(evaluateTransitionGate({ when: cond.flag("ok") }, ctx())).toEqual({
      allowed: false,
      blocked: [],
    });
  });
});

describe("with the runtime", () => {
  let rt: GameRuntime;
  afterEach(() => {
    rt?.dispose();
    resetStores();
    vi.restoreAllMocks();
  });

  const start = (scenes: GameSceneConfig[]) => {
    rt = createGameRuntime({
      scenes,
      items: [makeItem("trophy")],
      clock: new HeadlessClock(),
      instantWalk: true,
    });
  };

  it("toRuntimeScene keeps initialItems and onEnter", () => {
    const cfg = makeScene("r", {
      initialItems: [{ item: placed("a") }],
      onEnter: [otherwise(act.emit("hi"))],
    });
    const scene = toRuntimeScene(cfg);
    expect(scene.initialItems).toEqual(cfg.initialItems);
    expect(scene.onEnter).toEqual(cfg.onEnter);
  });

  it("a scene without the new fields does not define them", () => {
    const scene = toRuntimeScene(makeScene("plain"));
    expect(scene.initialItems).toBeUndefined();
    expect(scene.onEnter).toBeUndefined();
    expect(scene.transitions).toBeUndefined();
  });

  it("getDeclaredScene returns the active scene or the registered one", () => {
    start([
      makeScene("sr-a", { onEnter: [otherwise(act.emit("a"))] }),
      makeScene("sr-b", { initialItems: [{ item: placed("a") }] }),
    ]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-a" });
    expect(getDeclaredScene("sr-a")?.onEnter).toHaveLength(1);
    expect(getDeclaredScene("sr-b")?.initialItems).toHaveLength(1);
    expect(getDeclaredScene("sr-missing")).toBeUndefined();
  });

  it("the active scene in the store has the declarative fields", () => {
    start([makeScene("sr-c", { initialItems: [{ item: placed("a") }], onEnter: [otherwise([])] })]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-c" });
    const declared = getDeclaredScene("sr-c");
    expect(declared?.initialItems).toHaveLength(1);
    expect(declared?.onEnter).toHaveLength(1);
  });

  it("getSceneRuleContext replaces sceneId and placedItems", () => {
    start([makeScene("sr-d")]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-d" });
    const c = getSceneRuleContext("other", [placed("z")]);
    expect(c.sceneId).toBe("other");
    expect(c.placedItems.map((i) => i.itemId)).toEqual(["z"]);
    expect(getSceneRuleContext("other").placedItems).toEqual(getConditionContext().placedItems);
  });

  it("the script of onEnter runs with runScript", async () => {
    start([makeScene("sr-e", { onEnter: [otherwise(act.setFlag("entered"))] })]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-e" });
    const script = resolveEnterScript(getDeclaredScene("sr-e")?.onEnter, getSceneRuleContext("sr-e"));
    rt.runScript(script ?? []);
    await flush();
    expect(getWorldState().flags.entered).toBe(true);
  });

  it("the script blocked runs with runScript", async () => {
    start([makeScene("sr-f")]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-f" });
    const events: GameEvent[] = [];
    rt.on("custom", (e) => events.push(e as GameEvent));
    const gate = evaluateTransitionGate(
      { when: cond.hasItem("trophy"), blocked: [act.emit("locked")] },
      getSceneRuleContext("sr-f"),
    );
    expect(gate.allowed).toBe(false);
    if (!gate.allowed) rt.runScript(gate.blocked);
    await flush();
    expect(events.map((e) => (e as { name: string }).name)).toEqual(["locked"]);
  });

  it("the exit is allowed once when holds with the real state", () => {
    start([makeScene("sr-g")]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-g" });
    const t = { when: cond.hasItem("trophy") };
    expect(evaluateTransitionGate(t, getSceneRuleContext("sr-g")).allowed).toBe(false);
    getInventoryState().addItem({ id: "trophy", name: "t", spriteUrl: "/t.png" });
    expect(evaluateTransitionGate(t, getSceneRuleContext("sr-g")).allowed).toBe(true);
  });

  it("the rule of the trophy uses the real state of the stores", () => {
    start([makeScene("sr-h")]);
    rt.executeCommand({ type: "scene:set", sceneId: "sr-h" });
    const entries: SceneInitialItem[] = [{ item: placed("trophy"), when: trophyRule }];
    const seed = () =>
      resolveInitialItems("sr-h", entries, getSceneRuleContext("sr-h", getPlacedItemsState().items));
    expect(seed()).toHaveLength(1);
    getPlacedItemsState().setItems([placed("trophy", { sceneId: "sr-other" })]);
    expect(seed()).toEqual([]);
  });
});
