import type { Picture } from "../../components/debug/DebugPicture";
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
export function readPresentation(raw: string | null): Presentation {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object") return DEFAULT_PRESENTATION;
    return { ...screenChoice(value), frame: frameOf(value.frame), view: typeof value.view === "number" && Number.isFinite(value.view) ? Math.min(1, Math.max(PANORAMIC, value.view)) : PANORAMIC };
  } catch { return DEFAULT_PRESENTATION; }
}
