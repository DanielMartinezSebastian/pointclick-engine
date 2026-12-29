import { beforeEach, describe, expect, it, vi } from "vitest";
import { getInventoryState, getPlacedItemsState, type PlacedSceneItem } from "@pointclick-engine/engine-core";
import { createInventoryRuleContext } from "@pointclick-engine/engine-core/advanced";

import { seedSceneItems } from "../inventory/seedScene";
import { applyPickup, releaseStaleLocks } from "../inventory/pickupHandlers";
import { applyDropMiss } from "../inventory/dropHandlers";
import type { InventoryHandlerEnv } from "../inventory/inventoryRuntimeTypes";

const placed = (id: string, extra: Partial<PlacedSceneItem> = {}): PlacedSceneItem => ({
  id,
  itemId: "thing",
  name: "Thing",
  spriteUrl: "/thing.png",
  worldPosition: [0, 0, 0],
  canPickup: true,
  hasCollision: false,
  collisionHalfSize: [0.5, 0.5, 0.5],
  ...extra,
});

beforeEach(() => {
  getPlacedItemsState().reset();
  getInventoryState().setSlots(Array.from({ length: 3 }, () => null));
});

describe("seedSceneItems", () => {
  it("without the callback it does nothing and does not mark the scene", () => {
    expect(seedSceneItems("room", undefined)).toBe(false);
    expect(getPlacedItemsState().isSceneSeeded("room")).toBe(false);
  });

  it("a scene that already had its items: the callback is not called", () => {
    getPlacedItemsState().markSceneSeeded("room");
    const cb = vi.fn(() => [placed("a")]);
    expect(seedSceneItems("room", cb)).toBe(false);
    expect(cb).not.toHaveBeenCalled();
    expect(getPlacedItemsState().items).toHaveLength(0);
  });

  it("one that did not: adds what is returned and marks the scene only once", () => {
    const cb = vi.fn((_id: string, all: PlacedSceneItem[]) => [placed("a", { sceneId: "room" }), ...all.slice(0, 0)]);
    expect(seedSceneItems("room", cb)).toBe(true);
    expect(getPlacedItemsState().items.map((i) => i.id)).toEqual(["a"]);
    expect(getPlacedItemsState().isSceneSeeded("room")).toBe(true);
    expect(seedSceneItems("room", cb)).toBe(false);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("an initial item without sceneId gets that of the scene", () => {
    seedSceneItems("room", () => [placed("a"), placed("b", { sceneId: "other" })]);
    expect(getPlacedItemsState().items.map((i) => i.sceneId)).toEqual(["room", "other"]);
  });

  it("the callback gets every existing item", () => {
    getPlacedItemsState().setItems([placed("x")]);
    const cb = vi.fn(() => [placed("y")]);
    seedSceneItems("room", cb);
    expect(cb).toHaveBeenCalledWith("room", [expect.objectContaining({ id: "x" })]);
    expect(getPlacedItemsState().items.map((i) => i.id)).toEqual(["x", "y"]);
  });

  it("an empty array: marks the scene without adding or replacing items", () => {
    const before = getPlacedItemsState().items;
    expect(seedSceneItems("room", () => [])).toBe(true);
    expect(getPlacedItemsState().items).toBe(before);
    expect(getPlacedItemsState().isSceneSeeded("room")).toBe(true);
  });

  it("null: the scene gets no items and is not marked", () => {
    expect(seedSceneItems("other", () => null)).toBe(false);
    expect(getPlacedItemsState().isSceneSeeded("other")).toBe(false);
  });
});

describe("releaseStaleLocks", () => {
  it("unlocks only the ids that are no longer placed", () => {
    const lock = new Set(["a", "b"]);
    releaseStaleLocks(lock, [placed("a")]);
    expect([...lock]).toEqual(["a"]);
  });
});

const ITEMS = {
  thing: {
    id: "thing",
    name: "Thing",
    spriteUrl: "/thing.png",
    interactionRules: {},
    defaultRule: { outcome: "return" },
  },
};

function makeEnv(items: Record<string, unknown> = ITEMS) {
  const shown: Array<{ text: string; dialogKey?: string }> = [];
  const clearDrag = vi.fn();
  const env: InventoryHandlerEnv = {
    ctx: createInventoryRuleContext(items as never),
    getPhrase: (key) => `phrase:${key}`,
    showSpeechBubble: (text, meta) => shown.push({ text, dialogKey: meta?.dialogKey }),
    onRuntimeEvent: undefined,
    clearDrag,
  };
  return { env, shown, clearDrag };
}

describe("applyPickup", () => {
  it("with the inventory open it does nothing and does not lock", () => {
    const { env, shown } = makeEnv();
    const lock = new Set<string>();
    applyPickup(env, lock, true, placed("a"));
    expect(lock.size).toBe(0);
    expect(shown).toHaveLength(0);
  });

  it("an item already locked: ignored", () => {
    const { env, shown } = makeEnv();
    const lock = new Set(["a"]);
    applyPickup(env, lock, false, placed("a"));
    expect(shown).toHaveLength(0);
    expect(lock.has("a")).toBe(true);
  });

  it("unknown item: ignores it and unlocks", () => {
    const { env, shown } = makeEnv({});
    const lock = new Set<string>();
    getPlacedItemsState().setItems([placed("a")]);
    applyPickup(env, lock, false, placed("a"));
    expect(lock.has("a")).toBe(false);
    expect(shown).toHaveLength(0);
    expect(getPlacedItemsState().items).toHaveLength(1);
  });

  it("an item without canPickup: blocked, the default line and unlocks", () => {
    const { env, shown } = makeEnv();
    const lock = new Set<string>();
    const item = placed("a", { canPickup: false });
    getPlacedItemsState().setItems([item]);
    applyPickup(env, lock, false, item);
    expect(shown).toEqual([{ text: "phrase:item.thing.pickup.blocked", dialogKey: "item.thing.pickup.blocked" }]);
    expect(lock.has("a")).toBe(false);
    expect(getPlacedItemsState().items).toHaveLength(1);
  });

  it("picking up: into the inventory, out of the placed ones, and locked until it disappears", () => {
    const { env, shown } = makeEnv();
    const lock = new Set<string>();
    const item = placed("a");
    getPlacedItemsState().setItems([item]);
    applyPickup(env, lock, false, item);
    expect(getInventoryState().slots.filter(Boolean).map((s) => s?.id)).toEqual(["thing"]);
    expect(getPlacedItemsState().items).toHaveLength(0);
    expect(shown).toHaveLength(1);
    expect(lock.has("a")).toBe(true);
    releaseStaleLocks(lock, getPlacedItemsState().items);
    expect(lock.has("a")).toBe(false);
  });

  it("full inventory: warns, changes nothing and unlocks", () => {
    const { env, shown } = makeEnv();
    getInventoryState().setSlots([1, 2, 3].map((n) => ({ id: `i${n}`, name: "x", spriteUrl: "", quantity: 1 })));
    const lock = new Set<string>();
    const item = placed("a");
    getPlacedItemsState().setItems([item]);
    applyPickup(env, lock, false, item);
    expect(getPlacedItemsState().items).toHaveLength(1);
    expect(shown).toHaveLength(1);
    expect(lock.has("a")).toBe(false);
  });
});

describe("applyDropMiss", () => {
  it("uses getPhrase with the failure key and clears the drag", () => {
    const { env, shown, clearDrag } = makeEnv();
    applyDropMiss(env, [], { stack: { id: "thing", name: "Thing", spriteUrl: "", quantity: 1 }, fromSlotIndex: 0 });
    expect(shown).toHaveLength(1);
    expect(shown[0].text).toBe(`phrase:${shown[0].dialogKey}`);
    expect(clearDrag).toHaveBeenCalledTimes(1);
  });
});
