import { create } from "./createStore";

import { addOneToInventory, removeOneFromSlot } from "../logic/rules/inventoryRules";
import type { InventorySlotsState } from "../types";

/** Default number of slots of the reactive inventory. */
export const DEFAULT_INVENTORY_SLOT_COUNT = 9;

/**
 * inventoryStore: slots of the inventory as a reactive store (from React with `useInventoryStateStore(selector)`, from outside with `subscribe`).
 *
 * Not to be confused with `createInventorySlotsStore` (a mutable list without subscription) or `useInventoryUiStore` (whether the panel is visible).
 */
export type InventoryStateStoreState = {
  slots: InventorySlotsState;
  slotCount: number;
  /** Replaces every slot (when loading a saved game, for example). */
  setSlots: (slots: InventorySlotsState) => void;
  /**
   * Adds one unit: it stacks if the id is already there; if not, it takes the first gap. Returns `false` (without changing the state) if the
   * inventory is full.
   */
  addItem: (stack: { id: string; name: string; spriteUrl: string }) => boolean;
  /** Takes one unit from the slot (and empties it at 0). An empty or missing slot: no-op. */
  removeOne: (slotIndex: number) => void;
  /** Changes the number of slots, filling with null or cutting from the end. */
  setSlotCount: (slotCount: number) => void;
  /** Empties the inventory; optionally sets a new number of slots. */
  reset: (slotCount?: number) => void;
};

export function createEmptySlots(slotCount: number): InventorySlotsState {
  const n = Math.max(0, Math.floor(slotCount));
  return Array.from({ length: n }, () => null);
}

export const useInventoryStateStore = create<InventoryStateStoreState>((set, get) => ({
  slots: createEmptySlots(DEFAULT_INVENTORY_SLOT_COUNT),
  slotCount: DEFAULT_INVENTORY_SLOT_COUNT,
  setSlots: (slots) => set({ slots }),
  addItem: (stack) => {
    const result = addOneToInventory(get().slots, stack);
    if (!result.added) return false;
    set({ slots: result.slots });
    return true;
  },
  removeOne: (slotIndex) => {
    const current = get().slots;
    const next = removeOneFromSlot(current, slotIndex);
    if (next !== current) set({ slots: next });
  },
  setSlotCount: (slotCount) => {
    const n = Math.max(0, Math.floor(slotCount));
    const current = get().slots;
    const slots =
      n >= current.length
        ? [...current, ...createEmptySlots(n - current.length)]
        : current.slice(0, n);
    set({ slots, slotCount: n });
  },
  reset: (slotCount) => {
    const n = Math.max(0, Math.floor(slotCount ?? get().slotCount));
    set({ slots: createEmptySlots(n), slotCount: n });
  },
}));

/** Reads the state of the inventory without React. */
export function getInventoryState() {
  return useInventoryStateStore.getState();
}
