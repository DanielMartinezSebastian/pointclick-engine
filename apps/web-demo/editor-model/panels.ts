/** Sizes and visibility of the panels of the editor. Pure: the component stores them in `localStorage`. */
export interface PanelLayout {
  /** Width of the hierarchy and the inspector, and height of the console, in px. */
  outliner: number;
  inspector: number;
  console: number;
  hidden: { outliner: boolean; inspector: boolean; console: boolean };
}

export type PanelId = "outliner" | "inspector" | "console";

export const DEFAULT_PANELS: PanelLayout = {
  outliner: 260, inspector: 320, console: 170, hidden: { outliner: false, inspector: false, console: false },
};

const LIMITS: Record<PanelId, [number, number]> = { outliner: [180, 480], inspector: [240, 560], console: [90, 420] };

export const clampPanel = (panel: PanelId, size: number) => Math.round(Math.min(LIMITS[panel][1], Math.max(LIMITS[panel][0], size)));

/** What is stored, cleaned up: whatever is missing or no good goes back to its default. */
export function parsePanels(text: string | null | undefined): PanelLayout {
  let raw: Partial<PanelLayout> = {};
  try {
    raw = text ? (JSON.parse(text) as Partial<PanelLayout>) : {};
  } catch {
    raw = {};
  }
  const size = (panel: PanelId) => (typeof raw[panel] === "number" && Number.isFinite(raw[panel]) ? clampPanel(panel, raw[panel] as number) : DEFAULT_PANELS[panel]);
  const hidden = (panel: PanelId) => (typeof raw.hidden?.[panel] === "boolean" ? raw.hidden[panel] : false);
  return {
    outliner: size("outliner"), inspector: size("inspector"), console: size("console"),
    hidden: { outliner: hidden("outliner"), inspector: hidden("inspector"), console: hidden("console") },
  };
}

/** Resizing with the keyboard (arrows on the splitter): steps of 16 px, 64 with Shift. */
export const keyStep = (shift: boolean) => (shift ? 64 : 16);
