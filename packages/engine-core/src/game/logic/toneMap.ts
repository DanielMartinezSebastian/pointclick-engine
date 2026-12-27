import type { SceneToneMap } from "../types";

/** El tono del punto [x, y] de una sala, en píxeles del juego; fuera del mapa vale el de su borde. `null`, los colores tal cual. */
export function toneAt({ cell: [w, h], columns, map, tones }: SceneToneMap, x: number, y: number): [number, number, number] | null {
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Math.floor(v)));
  const rows = Math.floor(map.length / columns);
  if (rows < 1) return null;
  const tone = tones[parseInt(map[clamp(y / h, rows - 1) * columns + clamp(x / w, columns - 1)]!, 36)];
  return tone?.some((v) => v !== 0) ? tone : null;
}
