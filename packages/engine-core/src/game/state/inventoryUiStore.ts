import { create } from "./createStore";

/**
 * inventoryUiStore: whether the inventory is visible.
 *
 * Where `inventory:toggle` goes by default, when the runtime gets no `inventoryAdapter`.
 */
export type InventoryUiStoreState = {
  isOpen: boolean;
  toggle: () => void;
  open: () => void;
  close: () => void;
};

export const useInventoryUiStore = create<InventoryUiStoreState>((set) => ({
  isOpen: false,
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));

/** Reads whether the inventory is visible, without React. */
export function getInventoryUiState() {
  return useInventoryUiStore.getState();
}
