// Which pixels are chosen, and where they go when they are turned. Pure: places are told from the foot of the drawing (`"-3,-12"`).
import { linePoints, type Point } from "./paint";

export type Selection = ReadonlySet<string>;
export type Joining = "new" | "add" | "take" | "cross";
export type Turn = "flip-x" | "flip-y" | "left" | "right";
export const TURNS: readonly Turn[] = ["flip-x", "flip-y", "left", "right"];
export const keyOf = ([x, y]: Point) => `${x},${y}`;
export const pointOf = (key: string) => key.split(",").map(Number) as [number, number];
type Box = { x: number; y: number; width: number; height: number };

export function joined(before: Selection | null, points: Iterable<string>, how: Joining): Selection {
  if (how === "new") return new Set(points); const out = new Set(before);
  if (how === "cross") { const those = new Set(points); return new Set([...out].filter((key) => those.has(key))); }
  for (const key of points) if (how === "add") out.add(key); else out.delete(key); return out;
}
/** What a hand has drawn around, with its edge. The loop closes by itself. */
export function lassoPoints(path: readonly Point[]): Point[] {
  if (!path.length) return []; const edge = new Map<string, Point>(); path.forEach((point, i) => linePoints(point, path[(i + 1) % path.length]!).forEach((one) => edge.set(keyOf(one), one)));
  const inside = (x: number, y: number) => { let is = false; for (let i = 0, j = path.length - 1; i < path.length; j = i++) { const [ax, ay] = path[i]!, [bx, by] = path[j]!; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is; } return is; };
  const { x: left, y: top, width, height } = boxOf(edge.keys())!, out = [...edge.values()];
  for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) if (!edge.has(`${x},${y}`) && inside(x, y)) out.push([x, y]); return out;
}
export function boxOf(keys: Iterable<string>): Box | null {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity; for (const key of keys) { const [x, y] = pointOf(key); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  return right < left ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}
/** Where each place goes when what is inside that box is turned. The box keeps its corner. */
export function turning({ x: left, y: top, width, height }: Box, how: Turn): (key: string) => string {
  return (key) => { const [x, y] = pointOf(key), u = x - left, v = y - top; return keyOf(how === "flip-x" ? [left + width - 1 - u, y] : how === "flip-y" ? [x, top + height - 1 - v] : how === "right" ? [left + height - 1 - v, top + u] : [left + v, top + width - 1 - u]); };
}
/** Its outline, as the path of an SVG that measures as many units as pixels has the drawing. */
export function outlineOf(selection: Selection, foot: { x: number; y: number }): string {
  let path = ""; for (const key of selection) {
    const [dx, dy] = pointOf(key), x = dx + foot.x, y = dy + foot.y; if (!selection.has(`${dx},${dy - 1}`)) path += `M${x} ${y}h1`; if (!selection.has(`${dx},${dy + 1}`)) path += `M${x} ${y + 1}h1`; if (!selection.has(`${dx - 1},${dy}`)) path += `M${x} ${y}v1`; if (!selection.has(`${dx + 1},${dy}`)) path += `M${x + 1} ${y}v1`;
  }
  return path;
}
