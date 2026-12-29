import { create } from "./createStore";

import type { PlacedSceneItem } from "../types";

/**
 * placedItemsReactiveStore: placed items of EVERY scene as a reactive store, plus the set of scenes whose initial items are already there. What is
 * added and when is up to the caller.
 *
 * Not to be confused with `createPlacedItemsStore` (a mutable list without subscription).
 */
export type PlacedItemsStateStoreState = {
  items: PlacedSceneItem[];
  seededSceneIds: string[];
  setItems: (items: PlacedSceneItem[]) => void;
  addItem: (item: PlacedSceneItem) => void;
  removeItem: (id: string) => void;
  /** Replaces one axis (0=x, 1=y, 2=z) of the position of the item. */
  updateItemPosition: (id: string, axis: 0 | 1 | 2, value: number) => void;
  /** Replaces the whole position of the item. */
  setItemPosition: (id: string, position: [number, number, number]) => void;
  setSeededSceneIds: (sceneIds: string[]) => void;
  markSceneSeeded: (sceneId: string) => void;
  isSceneSeeded: (sceneId: string) => boolean;
  reset: () => void;
};

/** Selector/pure function: items of a scene (those without sceneId are left out). */
export function selectPlacedItemsForScene(
  items: readonly PlacedSceneItem[],
  sceneId: string,
): PlacedSceneItem[] {
  return items.filter((item) => item.sceneId === sceneId);
}

export const usePlacedItemsStateStore = create<PlacedItemsStateStoreState>((set, get) => ({
  items: [],
  seededSceneIds: [],
  setItems: (items) => set({ items }),
  addItem: (item) => set((s) => ({ items: [...s.items, item] })),
  removeItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
  updateItemPosition: (id, axis, value) =>
    set((s) => ({
      items: s.items.map((item) => {
        if (item.id !== id) return item;
        const worldPosition = [...item.worldPosition] as [number, number, number];
        worldPosition[axis] = value;
        return { ...item, worldPosition };
      }),
    })),
  setItemPosition: (id, position) =>
    set((s) => ({
      items: s.items.map((item) =>
        item.id === id ? { ...item, worldPosition: [...position] as [number, number, number] } : item,
      ),
    })),
  setSeededSceneIds: (sceneIds) => set({ seededSceneIds: [...new Set(sceneIds)] }),
  markSceneSeeded: (sceneId) =>
    set((s) =>
      s.seededSceneIds.includes(sceneId) ? s : { seededSceneIds: [...s.seededSceneIds, sceneId] },
    ),
  isSceneSeeded: (sceneId) => get().seededSceneIds.includes(sceneId),
  reset: () => set({ items: [], seededSceneIds: [] }),
}));

/** Reads the placed items without React. */
export function getPlacedItemsState() {
  return usePlacedItemsStateStore.getState();
}
