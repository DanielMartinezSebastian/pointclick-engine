import { create } from "zustand";

type MobileInputState = {
  /** Normalised horizontal axis: -1 (left) to 1 (right) */
  x: number;
  /** Normalised depth axis: -1 (north/far) to 1 (south/close) */
  z: number;
  /** true while the joystick is active */
  active: boolean;
  setAxes: (x: number, z: number) => void;
  deactivate: () => void;
};

export const useMobileInputStore = create<MobileInputState>((set) => ({
  x: 0,
  z: 0,
  active: false,
  setAxes: (x, z) => set({ x, z, active: true }),
  deactivate: () => set({ x: 0, z: 0, active: false }),
}));
