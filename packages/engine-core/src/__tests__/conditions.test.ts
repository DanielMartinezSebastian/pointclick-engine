import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cond, evaluateCondition as ev, getWorldState, getInventoryState, getPlacedItemsState, useSceneStore, type Condition, type ConditionContext, type PlacedSceneItem } from "../index";
import { getConditionContext } from "../advanced";

const stack = (id: string, quantity: number) => ({ id, name: id, spriteUrl: "", quantity });
const placed = (itemId: string, sceneId: string | undefined, interactionId: string): PlacedSceneItem => ({
  id: `${itemId}-${interactionId}`, itemId, interactionId, name: itemId, spriteUrl: "",
  worldPosition: [0, 0, 0], canPickup: false, sceneId,
});
const ctx = (over: Partial<ConditionContext> = {}): ConditionContext => ({
  flags: {},
  inventory: [],
  placedItems: [],
  sceneId: "room",
  visitedSceneIds: [],
  ...over,
});

describe("evaluateCondition: flag", () => {
  it("undefined is true", () => expect(ev(undefined, ctx())).toBe(true));
  it("a missing flag is false", () => expect(ev(cond.flag("x"), ctx())).toBe(false));
  it("true / a number != 0 / a non-empty string are true", () => {
    expect(ev(cond.flag("x"), ctx({ flags: { x: true } }))).toBe(true);
    expect(ev(cond.flag("x"), ctx({ flags: { x: 2 } }))).toBe(true);
    expect(ev(cond.flag("x"), ctx({ flags: { x: "a" } }))).toBe(true);
  });
  it("false / 0 / an empty string are false", () => {
    for (const v of [false, 0, ""]) expect(ev(cond.flag("x"), ctx({ flags: { x: v } }))).toBe(false);
  });
  it("equals compares strictly", () => {
    const c = ctx({ flags: { x: 3, s: "a" } });
    expect(ev(cond.flag("x", { equals: 3 }), c)).toBe(true);
    expect(ev(cond.flag("x", { equals: "3" }), c)).toBe(false);
    expect(ev(cond.flag("s", { equals: "a" }), c)).toBe(true);
  });
  it("equals against undefined with a missing flag", () => {
    expect(ev({ flag: "x", equals: undefined }, ctx())).toBe(true);
    expect(ev(cond.flag("x", { equals: false }), ctx())).toBe(false);
  });
  it("gte / lte", () => {
    const c = ctx({ flags: { n: 3 } });
    expect(ev(cond.flag("n", { gte: 3 }), c)).toBe(true);
    expect(ev(cond.flag("n", { gte: 4 }), c)).toBe(false);
    expect(ev(cond.flag("n", { lte: 3 }), c)).toBe(true);
    expect(ev(cond.flag("n", { lte: 2 }), c)).toBe(false);
  });
  it("gte / lte are false if the value is not a number", () => {
    const c = ctx({ flags: { s: "5", b: true } });
    expect(ev(cond.flag("s", { gte: 0 }), c)).toBe(false);
    expect(ev(cond.flag("b", { lte: 10 }), c)).toBe(false);
    expect(ev(cond.flag("none", { gte: 0 }), c)).toBe(false);
  });
  it("several operators all have to hold", () => {
    const c = ctx({ flags: { n: 5 } });
    expect(ev(cond.flag("n", { gte: 3, lte: 7 }), c)).toBe(true);
    expect(ev(cond.flag("n", { gte: 3, lte: 4 }), c)).toBe(false);
    expect(ev(cond.flag("n", { equals: 5, gte: 6 }), c)).toBe(false);
  });
  it("a flag with the string 'false' is true (a non-empty string)", () => {
    expect(ev(cond.flag("x"), ctx({ flags: { x: "false" } }))).toBe(true);
  });
  it("names like those of the prototype are not inherited", () => {
    expect(ev(cond.flag("toString"), ctx())).toBe(false);
  });
});

describe("evaluateCondition: inventory, items, scenes", () => {
  const inv = [stack("key", 1), null, stack("coin", 2), stack("coin", 3)];
  it("hasItem is atLeast 1 by default", () => {
    expect(ev(cond.hasItem("key"), ctx({ inventory: inv }))).toBe(true);
    expect(ev(cond.hasItem("gem"), ctx({ inventory: inv }))).toBe(false);
    expect(ev(cond.hasItem("key"), ctx())).toBe(false);
  });
  it("hasItem ignores the amounts of other ids, and atLeast 0 is true", () => {
    expect(ev(cond.hasItem("key", { atLeast: 2 }), ctx({ inventory: inv }))).toBe(false);
    expect(ev(cond.hasItem("gem", { atLeast: 0 }), ctx({ inventory: inv }))).toBe(true);
  });
  it("hasItem atLeast adds up the amounts of every slot", () => {
    expect(ev(cond.hasItem("coin", { atLeast: 5 }), ctx({ inventory: inv }))).toBe(true);
    expect(ev(cond.hasItem("coin", { atLeast: 6 }), ctx({ inventory: inv }))).toBe(false);
  });
  const items = [placed("trophy", "room", "shelf"), placed("vase", undefined, "table")];
  it("itemPlaced without restrictions: in any scene", () => {
    expect(ev(cond.itemPlaced("trophy"), ctx({ placedItems: items }))).toBe(true);
    expect(ev(cond.itemPlaced("vase"), ctx({ placedItems: items }))).toBe(true);
    expect(ev(cond.itemPlaced("nope"), ctx({ placedItems: items }))).toBe(false);
  });
  it("itemPlaced inScene / at, both together", () => {
    const c = ctx({ placedItems: items });
    expect(ev(cond.itemPlaced("trophy", { inScene: "room" }), c)).toBe(true);
    expect(ev(cond.itemPlaced("trophy", { inScene: "town" }), c)).toBe(false);
    expect(ev(cond.itemPlaced("trophy", { at: "shelf" }), c)).toBe(true);
    expect(ev(cond.itemPlaced("trophy", { at: "table" }), c)).toBe(false);
    expect(ev(cond.itemPlaced("trophy", { inScene: "room", at: "shelf" }), c)).toBe(true);
    expect(ev(cond.itemPlaced("trophy", { inScene: "town", at: "shelf" }), c)).toBe(false);
    expect(ev(cond.itemPlaced("vase", { inScene: "room" }), c)).toBe(false);
  });
  it("inScene and visited", () => {
    const c = ctx({ visitedSceneIds: ["town"] });
    expect(ev(cond.inScene("room"), c)).toBe(true);
    expect(ev(cond.inScene("town"), c)).toBe(false);
    expect(ev(cond.visited("town"), c)).toBe(true);
    expect(ev(cond.visited("cave"), c)).toBe(false);
  });
});

describe("evaluateCondition: combinators", () => {
  const c = ctx({ flags: { a: true, n: 2 }, visitedSceneIds: ["town"] });
  it("an empty all is true, an empty any is false", () => {
    expect(ev(cond.all(), c)).toBe(true);
    expect(ev(cond.any(), c)).toBe(false);
  });
  it("all / any / not", () => {
    expect(ev(cond.all(cond.flag("a"), cond.visited("town")), c)).toBe(true);
    expect(ev(cond.all(cond.flag("a"), cond.visited("cave")), c)).toBe(false);
    expect(ev(cond.any(cond.flag("zz"), cond.visited("town")), c)).toBe(true);
    expect(ev(cond.any(cond.flag("zz"), cond.visited("cave")), c)).toBe(false);
    expect(ev(cond.not(cond.flag("zz")), c)).toBe(true);
    expect(ev(cond.not(cond.flag("a")), c)).toBe(false);
  });
  it("nesting", () => {
    const nested = cond.all(
      cond.not(cond.any(cond.flag("zz"), cond.visited("cave"))),
      cond.any(cond.flag("n", { gte: 2 }), cond.inScene("x")),
    );
    expect(ev(nested, c)).toBe(true);
    expect(ev(cond.not(nested), c)).toBe(false);
  });
  it("all / any with unknown children do not throw", () => {
    const bad = { zzz: 1 } as unknown as Condition;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(ev(cond.all(bad), c)).toBe(false);
    expect(ev(cond.any(bad, cond.flag("a")), c)).toBe(true);
  });
  it("not of undefined (true) is false", () => {
    expect(ev({ not: undefined as unknown as Condition }, c)).toBe(false);
  });
});

describe("constructors", () => {
  it("they make the expected plain objects", () => {
    expect(cond.flag("x")).toEqual({ flag: "x" });
    expect(cond.flag("n", { gte: 3 })).toEqual({ flag: "n", gte: 3 });
    expect(cond.hasItem("key")).toEqual({ hasItem: "key" });
    expect(cond.hasItem("coin", { atLeast: 2 })).toEqual({ hasItem: "coin", atLeast: 2 });
    expect(cond.itemPlaced("trophy", { inScene: "room" })).toEqual({ itemPlaced: "trophy", inScene: "room" });
    expect(cond.inScene("room")).toEqual({ inScene: "room" });
    expect(cond.visited("town")).toEqual({ visited: "town" });
    expect(cond.all(cond.flag("a"), cond.flag("b"))).toEqual({ all: [{ flag: "a" }, { flag: "b" }] });
    expect(cond.any(cond.flag("a"))).toEqual({ any: [{ flag: "a" }] });
    expect(cond.not(cond.flag("a"))).toEqual({ not: { flag: "a" } });
  });
  it("they can be serialised to JSON", () => {
    const c = cond.all(cond.flag("n", { gte: 1 }), cond.not(cond.visited("x")));
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });
});
describe("unknown shape", () => {
  afterEach(() => vi.restoreAllMocks());
  it("gives false and warns only once, without throwing", async () => {
    vi.resetModules();
    const mod = await import("../game/narrative/conditions");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(mod.evaluateCondition({ foo: 1 } as unknown as Condition, ctx())).toBe(false);
    expect(mod.evaluateCondition({ bar: 2 } as unknown as Condition, ctx())).toBe(false);
    expect(mod.evaluateCondition(null as unknown as Condition, ctx())).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("getConditionContext", () => {
  beforeEach(() => {
    getWorldState().reset();
    getInventoryState().reset();
    getPlacedItemsState().reset();
    useSceneStore.setState({ sceneId: "" });
  });
  it("reads the current stores", () => {
    getWorldState().setFlag("seen", true);
    getWorldState().markSceneVisited("town");
    getPlacedItemsState().addItem(placed("trophy", "room", "shelf"));
    useSceneStore.setState({ sceneId: "room" });
    getInventoryState().addItem({ id: "key", name: "key", spriteUrl: "" });
    const c = getConditionContext();
    expect(c.flags).toEqual({ seen: true });
    expect(c.visitedSceneIds).toEqual(["town"]);
    expect(c.sceneId).toBe("room");
    expect(ev(cond.all(cond.flag("seen"), cond.hasItem("key"), cond.itemPlaced("trophy", { at: "shelf" })), c)).toBe(true);
  });
});
