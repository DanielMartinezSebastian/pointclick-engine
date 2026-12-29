import { create } from "zustand";

/** Whether the debug menu of the ported games is showing where one can walk. It stays on when changing room. */
export const useDebugFloorStore = create<{ on: boolean; toggle: () => void }>((set) => ({ on: false, toggle: () => set((s) => ({ on: !s.on })) }));
