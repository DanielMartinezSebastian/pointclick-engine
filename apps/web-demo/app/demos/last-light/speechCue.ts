// The line that can already be read, because the camera has got to whoever says it (`createSpeechAnchor`): until then, neither its time nor its voice begin.
import { useSyncExternalStore } from "react";

let cue: string | null = null;
const listeners = new Set<() => void>();
export function giveCue(next: string | null) { if (cue !== next) { cue = next; listeners.forEach((tell) => tell()); } }
export const useCue = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, () => cue, () => null);
