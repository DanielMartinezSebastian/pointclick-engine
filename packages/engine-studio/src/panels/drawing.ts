// What whoever draws has in hand: the tool, its size and how the drawing is looked at. The table and its panels share it, and it is the same on coming back. It is neither saved nor undone.
import { useSyncExternalStore } from "react";
import type { Layer } from "../pixel/settings";
import type { Tool } from "./painting";

/** What is seen behind the drawing. */
export const BACKS = [["dim", "La sala, atenuada"], ["room", "La sala"], ["squares", "Cuadros"], ["dark", "Oscuro"], ["light", "Claro"]] as const;
export type Back = (typeof BACKS)[number][0];
export interface Drawing {
  tool: Tool; size: number; back: Back;
  /** Which layer of its drawing; `null`, the one that is painted on. */
  layer: Layer | null;
  /** Pixels of the screen for each one of its own; 0, as big as there is room for it. */
  zoom: number;
  /** How far its middle is from that of the table, in pixels of the screen. */
  at: readonly [number, number];
  ghosts: boolean; playing: boolean;
  /** The frames are put away. */
  folded: boolean;
}
let now: Drawing = { tool: "pencil", size: 1, back: "dim", layer: null, zoom: 0, at: [0, 0], ghosts: false, playing: false, folded: false };
const listeners = new Set<() => void>();
export const getDrawing = (): Drawing => now;
export function setDrawing(patch: Partial<Drawing>): void { now = { ...now, ...patch }; listeners.forEach((tell) => tell()); }
export const useDrawing = (): Drawing => useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, getDrawing, getDrawing);
