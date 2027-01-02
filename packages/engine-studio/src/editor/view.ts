// How the room is being looked at while working. It is not part of what is made: it is neither saved nor undone.
import { useSyncExternalStore } from "react";
import type { TableId } from "./tables";

/** From where a room is looked at with its depth. */
export type SpaceView = "free" | "top" | "front" | "side" | "game";
/** What its arrows do with what is selected. */
export type Grip = "move" | "turn" | "size";
export type SpaceLayer = "floor" | "walls" | "things" | "lights" | "planes" | "models" | "game";
export interface WorkView {
  /** The working table that one is at. */
  table: TableId;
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
  /** Whether the mouse moves what the room has besides its pictures: things to touch, exits, floor, lights. */
  room: boolean;
  /** The one that is selected, by its path. */
  thing: string | null;
  /** A place is being asked for: the next click in the room is written there. */
  aim: string | null;
  /** The view in three dimensions; `null`, the room is seen as in the game. */
  space: SpaceView | null; grip: Grip;
  /** By quarters of a unit, and fifteen degrees at a time. */
  snap: boolean;
  /** What is taken further away is made smaller, as people are (`depthScale`). */
  shrink: boolean;
  /** What is not shown there. */
  unseen: readonly SpaceLayer[];
  /** Whose story is seen, by its path; which conversation; and which object. */
  story: string | null; dialogue: string | null; item: string | null;
  /** Somebody with volume, by the name that the game knows them by. */
  who: string | null;
}
const START: WorkView = { table: "scene", zoom: 0, grid: false, hands: true, path: "", frame: 0, room: false, thing: null, aim: null, space: null, grip: "move", snap: false, shrink: false, unseen: [], story: null, dialogue: null, item: null, who: null };

let current = START;
const listeners = new Set<() => void>();
export const getWorkView = (): WorkView => current;
export function setWorkView(patch: Partial<WorkView>): WorkView { current = { ...current, ...patch }; listeners.forEach((tell) => tell()); return current; }
export const resetWorkView = () => setWorkView(START);
export function useWorkView(): WorkView { return useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, getWorkView, () => START); }
