// What a game gives to whoever works on it: its rooms, its moments and its objects, for the menus of the editor (`?editor`). The renderer only passes it on.
import { useSyncExternalStore, type ReactNode } from "react";

export interface StudioGame {
  name: string;
  /** Where the editor saves in the files of the project, while it is being developed (`createProjectRoutes`, of `engine-studio/project`). */
  project?: string;
  rooms: readonly { id: string; label: string }[];
  /** The characters of its viewport (`characters`), for whoever is put in a room. */
  people?: readonly { id: string; label: string }[];
  /** Points of the story to begin from, with everything ready. */
  moments?: readonly { id: string; label: string }[];
  /** Every object of the game. */
  items: readonly { id: string; label: string }[];
  /** Those carried now. */
  held: () => readonly string[];
  /** Where the player is, in pixels of the room; `null`, on the title screen. */
  where: () => { room: string; x: number; y: number } | null;
  go: (room: string, at?: [number, number]) => void;
  begin?: (moment: string) => void;
  give: (item: string) => void;
  /** What has to be told about a bug; with `save`, the whole saved game too. */
  report?: (save: boolean) => string;
  /** The panel that is in sight the first time, by its name in the editor (`"room"`). */
  opens?: string;
  /** Where one goes on closing the editor, if the game is not to be seen without it. */
  leave?: () => void;
  /** Whether it is shown where one can walk. */
  floor?: { on: boolean; toggle: () => void };
  /** More of the game's own, in a window. */
  more?: ReactNode;
}

let current: StudioGame | null = null;
const listeners = new Set<() => void>();
export const getStudioGame = (): StudioGame | null => current;
/** The game says what it has; `null`, on leaving. */
export function setStudioGame(game: StudioGame | null): void { if (current === game) return; current = game; listeners.forEach((tell) => tell()); }
export function useStudioGame(): StudioGame | null { return useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, getStudioGame, () => null); }
