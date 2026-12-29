import { frameOf, type FrameId } from "../../components/monitor/monitors";
import { NO_SCREEN, screenChoice, type ScreenChoice } from "../../components/screen-effect/screens";

export type Presentation = Required<ScreenChoice> & { frame: FrameId; distance: number };
export const DEFAULT_PRESENTATION: Presentation = { ...NO_SCREEN, frame: "simple", distance: .2 };
export function readPresentation(raw: string | null): Presentation {
  try {
    const value = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object") return DEFAULT_PRESENTATION;
    return { ...screenChoice(value), frame: frameOf(value.frame), distance: typeof value.distance === "number" && Number.isFinite(value.distance) ? Math.min(1, Math.max(0, value.distance)) : .2 };
  } catch { return DEFAULT_PRESENTATION; }
}
