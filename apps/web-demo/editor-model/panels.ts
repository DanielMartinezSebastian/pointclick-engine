/** Tamaños y visibilidad de los paneles del editor (21.05). Puro: el componente los guarda en `localStorage`. */
export interface PanelLayout {
  /** Ancho de la jerarquía y del inspector, y alto de la consola, en px. */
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

/** Lo guardado, saneado: lo que falte o no valga vuelve a su valor por defecto. */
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

/** Redimensionar con el teclado (flechas en el divisor): pasos de 16 px, 64 con Mayús. */
export const keyStep = (shift: boolean) => (shift ? 64 : 16);
