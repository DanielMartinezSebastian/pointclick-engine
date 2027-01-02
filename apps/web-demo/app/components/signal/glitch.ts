export type Stage = "shadow" | "memory" | "vera";

export interface GlitchSettings {
  stage: Stage;
  /** What she takes of the height of the screen where z = 0, in %. */
  size: number;
  /** Her height next to that of the room. */
  tall: number;
  trail: number; life: number; width: number; chunk: number; body: number; contagion: number;
  /** Rows of pixels in the picture. */
  rows: number; light: number; lines: number; dither: boolean; still: boolean;
}
export const GLITCH: GlitchSettings = { stage: "shadow", size: 21, tall: 1, trail: 0.9, life: 9, width: 2.2, chunk: 1, body: 0.8, contagion: 0.8, rows: 360, light: 1, lines: 0.35, dither: true, still: false };
/** How much of the glitch is left at each stage of her memory. */
export const LEFT: Record<Stage, number> = { shadow: 1, memory: 0.4, vera: 0 };
/** Nearer and further than this, nobody goes. */
export const SIZES = [5, 64] as const;
