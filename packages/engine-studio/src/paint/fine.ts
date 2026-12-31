// The fine tools: symmetry, a line without steps, dither, gradients, outlines, and which way a pixel looks. Pure: places are told from the foot of the drawing, unless something else is said.
import type { Point } from "./paint";
import { keyOf, pointOf, type Selection } from "./select";

/** What is done at one side is done at the other: `x`, left and right; `y`, up and down. Each one is the sum of two places that see each other. */
export interface Mirror { x?: number; y?: number }
export type MirrorKind = "x" | "y" | "both";
/** By the middle of that box. */
export const mirrorOf = (kind: MirrorKind, box: { x: number; y: number; width: number; height: number }): Mirror => ({ ...(kind !== "y" ? { x: 2 * box.x + box.width - 1 } : {}), ...(kind !== "x" ? { y: 2 * box.y + box.height - 1 } : {}) });
/** Those places, and the ones that see them. */
export function mirrored(points: readonly Point[], { x: sx, y: sy }: Mirror): Point[] {
  const out = new Map<string, Point>(), add = (one: Point) => { const key = keyOf(one); if (!out.has(key)) out.set(key, one); };
  points.forEach(add); for (const [x, y] of points) { if (sx !== undefined) add([sx - x, y]); if (sy !== undefined) add([x, sy - y]); if (sx !== undefined && sy !== undefined) add([sx - x, sy - y]); } return [...out.values()];
}
/** A line by hand, without the pixels that make a corner: from one to the next, across is enough. The last one may still go when there is another. */
export function tidied(path: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (const point of path) {
    const last = out.at(-1), before = out.at(-2); if (last && last[0] === point[0] && last[1] === point[1]) continue;
    if (last && before && Math.abs(before[0] - point[0]) === 1 && Math.abs(before[1] - point[1]) === 1 && (last[0] === before[0] || last[1] === before[1]) && (last[0] === point[0] || last[1] === point[1])) out.pop(); out.push(point);
  }
  return out;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const turnOf = ([x, y]: Point) => (BAYER[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)]! + 0.5) / 16;
/** Whether a pixel is painted when only that part of them is (0 to 100). It always falls in the same places: going over it again fills nothing in. */
export const grained = (point: Point, grain: number): boolean => grain >= 100 || turnOf(point) < grain / 100;
/** From one colour to another without any in between: they are woven, as in the games of the time. Before the first place and after the last one, whole. */
export function gradient(points: Iterable<string>, [x0, y0]: Point, [x1, y1]: Point, from: string, to: string): Record<string, string> {
  const dx = x1 - x0, dy = y1 - y0, long = dx * dx + dy * dy || 1, out: Record<string, string> = {}; for (const key of points) { const [x, y] = pointOf(key), far = ((x - x0) * dx + (y - y0) * dy) / long; out[key] = far > turnOf([x, y]) ? to : from; } return out;
}
type Bitmap = { width: number; height: number; data: Uint8ClampedArray; foot: { x: number; y: number } };
/** The edge of what is drawn: outside it, or its own last pixels (`inside`). `corners`: also across. `only`, that of a part of it. */
export function edgePoints({ width, height, data, foot }: Bitmap, { inside = false, corners = false, only }: { inside?: boolean; corners?: boolean; only?: Selection | null } = {}): string[] {
  const is = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3]! > 0 && (!only || only.has(`${x - foot.x},${y - foot.y}`)), out: string[] = [], around = [[1, 0], [-1, 0], [0, 1], [0, -1], ...(corners ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [])] as [number, number][];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (is(x, y) === inside && around.some(([u, v]) => is(x + u, y + v) !== inside)) out.push(`${x - foot.x},${y - foot.y}`); return out;
}
/** Every pixel of a colour. */
export function colourPoints({ width, height, data, foot }: Bitmap, hex: string): string[] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), out: string[] = []; for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; if (data[i + 3] && data[i] === r && data[i + 1] === g && data[i + 2] === b) out.push(`${x - foot.x},${y - foot.y}`); } return out;
}

/** Which way a pixel looks, as the colour of a map of normals: `right` and `up` from -1 to 1; what is left goes towards whoever looks. */
export function lookingTo(right: number, up: number): string {
  const flat = Math.hypot(right, up), k = flat > 1 ? 1 / flat : 1, x = right * k, y = up * k, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), hex = (n: number) => Math.round((n * 0.5 + 0.5) * 255).toString(16).padStart(2, "0"); return `#${hex(x)}${hex(y)}${hex(z)}`;
}
/** Back from that colour. */
export const lookOfColour = (hex: string): { right: number; up: number } => { const [x, y] = [1, 3].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) * 2 - 1) as [number, number]; return { right: Math.round(x * 100) / 100, up: Math.round(y * 100) / 100 }; };
