import { frameOf, PANORAMIC, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";

/** `view`: how far from the monitor of the frame, from `PANORAMIC` (the picture covers the window) to 1 (the whole room of the monitor). */
export type Presentation = Required<ScreenChoice> & { frame: FrameId; view: number };
/** Where one stands to see a frame that has just been chosen. */
export const BEFORE_THE_MONITOR = .1;
/** The picture covers the window, and there is a monitor to step back to with the wheel. */
export const DEFAULT_PRESENTATION: Presentation = { ...NO_SCREEN, frame: "night-pixel", view: PANORAMIC };
export function readPresentation(raw: string | null): Presentation {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object") return DEFAULT_PRESENTATION;
    return { ...screenChoice(value), frame: frameOf(value.frame), view: typeof value.view === "number" && Number.isFinite(value.view) ? Math.min(1, Math.max(PANORAMIC, value.view)) : PANORAMIC };
  } catch { return DEFAULT_PRESENTATION; }
}
