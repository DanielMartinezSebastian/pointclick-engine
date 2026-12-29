// Help tips for whoever plays with a finger: what they say, when each one is due and which have already been seen.
import { useSyncExternalStore } from "react";
import type { Strings } from "./strings";
import { STRINGS } from "./strings";
import { localStorageAdapter } from "../../lib/platform-web";

/** The basic ones, in the order in which they come out at the beginning; the others come out when they are needed. */
export const BASIC_HELP = ["touch", "use", "stick", "move", "names"] as const;
export type HelpId = keyof Strings["help"];


const KEY = "pointclick-bass:help";
interface HelpState { seen: ReadonlySet<HelpId>; /** What the open screen asks for (a terminal, a card). */ offered: HelpId | null }
let state: HelpState = { seen: new Set(), offered: null };
const listeners = new Set<() => void>();
const set = (next: Partial<HelpState>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const save = () => { try { localStorageAdapter.setItem(KEY, JSON.stringify([...state.seen])); } catch { /* No room: they will just come out again another day. */ } };

let loaded = false;
export function loadBassHelp() {
  if (loaded) return;
  loaded = true;
  try {
    const seen: unknown = JSON.parse(localStorageAdapter.getItem(KEY) ?? "[]");
    if (Array.isArray(seen)) set({ seen: new Set(seen.filter((id): id is HelpId => typeof id === "string" && id in STRINGS.es.help)) });
  } catch { /* Unreadable: as if none had been seen. */ }
}
/** Seen, closed or no longer needed: whoever did it without help does not need to be told. */
export function doneHelp(id: HelpId) {
  loadBassHelp();
  if (state.seen.has(id)) return;
  set({ seen: new Set([...state.seen, id]) });
  save();
}
export function offerHelp(id: HelpId | null) { if (state.offered !== id) set({ offered: id }); }
/** All of them come out again, from the beginning. */
export function resetHelp() { set({ seen: new Set() }); save(); }

const EMPTY: HelpState = { seen: new Set(), offered: null };
export const useBassHelp = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => EMPTY);
