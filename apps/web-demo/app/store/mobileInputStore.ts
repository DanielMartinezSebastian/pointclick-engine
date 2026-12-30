import { create } from "zustand";
import { moveStick } from "@pointclick-engine/engine-renderer-r3f";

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

/** The joystick of these demos (`Joystick`). What it says goes to the player of the engine (`moveStick`): nothing else has to be connected. */
export const useMobileInputStore = create<MobileInputState>((set) => ({
  x: 0,
  z: 0,
  active: false,
  setAxes: (x, z) => { moveStick([x, z]); set({ x, z, active: true }); },
  deactivate: () => { moveStick(null); set({ x: 0, z: 0, active: false }); },
}));
