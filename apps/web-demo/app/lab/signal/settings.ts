export type Stage = "shadow" | "memory" | "vera";
export type Screen = "window" | "tall" | "wide" | "desk";

export interface SignalSettings {
  stage: Stage; screen: Screen;
  /** What she takes of the height of the screen where she begins, in %. */
  size: number;
  /** Her height next to that of the room. */
  tall: number;
  trail: number; life: number; width: number; chunk: number; body: number; contagion: number;
  /** Rows of pixels in the picture. */
  rows: number; light: number; lines: number; dither: boolean; still: boolean;
}
export const DEFAULTS: SignalSettings = { stage: "shadow", screen: "window", size: 14, tall: 1, trail: 0.9, life: 9, width: 1.6, chunk: 1, body: 0.8, contagion: 0.8, rows: 360, light: 1, lines: 0.35, dither: true, still: false };

/** How much of the glitch is left at each stage of her memory. */
export const LEFT: Record<Stage, number> = { shadow: 1, memory: 0.4, vera: 0 };
export const SCREENS: Record<Screen, { name: string; size: [number, number] | null }> = { window: { name: "Ventana", size: null }, tall: { name: "Móvil vertical", size: [390, 760] }, wide: { name: "Móvil tumbado", size: [844, 390] }, desk: { name: "Escritorio", size: [1600, 900] } };
