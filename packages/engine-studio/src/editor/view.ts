// How the room is being looked at while working. It is not part of what is made: it is neither saved nor undone.
import { useSyncExternalStore } from "react";

export interface WorkView {
  /** Pixels of the screen for each one of the game; 0, as the game wants. */
  zoom: number;
  /** The lines between the pixels. */
  grid: boolean;
  /** Whether the mouse moves the pieces, or plays the game. */
  hands: boolean;
  /** Where one is in the content of the game. */
  path: string;
  /** The frame of the piece that is seen from close. */
  frame: number;
}
const START: WorkView = { zoom: 0, grid: false, hands: true, path: "", frame: 0 };

let current = START;
const listeners = new Set<() => void>();
export const getWorkView = (): WorkView => current;
export function setWorkView(patch: Partial<WorkView>): WorkView { current = { ...current, ...patch }; listeners.forEach((tell) => tell()); return current; }
export const resetWorkView = () => setWorkView(START);
export function useWorkView(): WorkView { return useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, getWorkView, () => START); }
