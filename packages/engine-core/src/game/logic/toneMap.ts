import type { SceneToneMap } from "../types";

/** The tone of the point [x, y] of a room, in pixels of the game; outside the map, that of its edge. `null`, the colours as they are. */
export function toneAt({ cell: [w, h], columns, map, tones }: SceneToneMap, x: number, y: number): [number, number, number] | null {
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Math.floor(v)));
  const rows = Math.floor(map.length / columns);
  if (rows < 1) return null;
  const tone = tones[parseInt(map[clamp(y / h, rows - 1) * columns + clamp(x / w, columns - 1)]!, 36)];
  return tone?.some((v) => v !== 0) ? tone : null;
}
