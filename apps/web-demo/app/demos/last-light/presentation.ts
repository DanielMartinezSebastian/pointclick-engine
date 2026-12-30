import { createGameSettings } from "@pointclick-engine/engine-core";
import { webLanguages, webStorage } from "@pointclick-engine/engine-renderer-r3f";
import type { Picture } from "@pointclick-engine/engine-ui";
import { frameOf, PANORAMIC, type FrameId } from "../../components/monitor/monitors";
import { screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";

/** `view`: how far from the monitor of the frame, from `PANORAMIC` (the picture covers the window) to 1 (the whole room of the monitor). */
export type Presentation = Required<ScreenChoice> & { frame: FrameId; view: number };
/** Where one stands to see a frame that has just been chosen. */
export const BEFORE_THE_MONITOR = .1;
/** The light of the whole game, that the old screen darkens a little. */
export const PICTURE: Picture = { brightness: 1.22, contrast: 1.05, saturation: .95, hue: 0, tint: "#e2889a", tintStrength: 0, blend: "multiply" };
/** A tube monitor that covers the window, and that can be seen whole by stepping back with the wheel. */
export const DEFAULT_PRESENTATION: Presentation = { screen: "monitor", tint: "color", strength: .35, moving: true, frame: "night-real", view: PANORAMIC };
/** What was stored, or a change on what there is, with whatever makes no sense left out. */
export function readPresentation(stored: unknown): Presentation {
  if (!stored || typeof stored !== "object") return DEFAULT_PRESENTATION;
  const value = stored as Partial<Presentation>;
  return { ...screenChoice(value), frame: frameOf(value.frame), view: typeof value.view === "number" && Number.isFinite(value.view) ? Math.min(1, Math.max(PANORAMIC, value.view)) : PANORAMIC };
}

/** What each player likes: language, sound, the names of things and how the game is seen. */
export const settings = createGameSettings(webStorage, {
  key: "last-light:settings", languages: [{ id: "es", label: "Español", also: ["ca", "eu", "gl"] }, { id: "en", label: "English" }] as const, preferred: webLanguages,
  defaults: { names: false, /** The monitor has been shown already. */ shown: false, presentation: DEFAULT_PRESENTATION }, read: { presentation: readPresentation },
  // Each one used to have a key of its own.
  inherit: (storage) => { const old = (name: string) => storage.getItem(`last-light.${name}`), seen = old("presentation"); return { language: old("lang"), names: old("names") === "1", shown: old("monitor") === "1", ...(seen ? { presentation: readPresentation(JSON.parse(seen)) } : {}), audio: { masterMuted: old("muted") === "1" } }; },
});
