// Por dónde anda Joe: rectángulos de suelo unidos entre sí. Uno cerrado no impide el camino: al llegar a él pasa algo.
import { TABLES, type World } from "./world";

export interface Point { x: number; y: number }
const box = (room: number, area: number) => { const [, x0, y0, x1, y1] = TABLES.areas[room - 1]![area - 1]!; return { x0: x0!, y0: y0!, x1: x1!, y1: y1! }; };
const areaAt = (room: number, { x, y }: Point) => TABLES.areas[room - 1]!.findIndex(([, x0, y0, x1, y1]) => x >= x0! && x <= x1! && y >= y0! && y <= y1!) + 1;
function nearest(room: number, { x, y }: Point, open: (area: number) => boolean = () => true) {
  let best = 1, least = Infinity;
  TABLES.areas[room - 1]!.forEach((_, i) => {
    if (!open(i + 1)) return;
    const b = box(room, i + 1), dx = Math.min(Math.abs(b.x0 - x), Math.abs(b.x1 - x)), dy = Math.min(Math.abs(b.y0 - y), Math.abs(b.y1 - y));
    const inX = x >= b.x0 && x <= b.x1, inY = y >= b.y0 && y <= b.y1, distance = inX ? dy * dy : inY ? dx * dx : dx * dx + dy * dy;
    if (distance < least) { least = distance; best = i + 1; }
  });
  return best;
}
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
/** El punto más cercano del suelo abierto, desde donde Joe puede echar a andar: el mismo, si ya lo es. */
export function onFloor(world: World, at: Point): Point {
  const room = world.room(), inside = areaAt(room, at);
  if (inside && world.open(room, inside)) return at;
  const b = box(room, nearest(room, at, (area) => world.open(room, area)));
  return { x: clamp(at.x, b.x0, b.x1), y: clamp(at.y, b.y0, b.y1) };
}
/** El paso entre dos rectángulos: sin moverse de lado si se puede y, si no, por el centro de lo que comparten. */
const pass = (a0: number, a1: number, b0: number, b1: number, last: number) => {
  const low = Math.max(a0, b0), high = Math.min(a1, b1);
  return last >= Math.min(low, high) && last <= Math.max(low, high) ? last : Math.trunc((low + high) / 2);
};

/** Los rectángulos que se pisan de uno a otro, como los busca el juego: en profundidad y por orden. */
function path(room: number, from: number, to: number): number[] | null {
  const areas = TABLES.areas[room - 1]!, seen = new Set([from]), list = [from];
  while (list.length && list.at(-1) !== to) {
    const map = Math.abs(areas[list.at(-1)! - 1]![0]!), next = areas.findIndex((_, i) => map & (1 << (areas.length - 1 - i)) && !seen.has(i + 1)) + 1;
    if (next) { seen.add(next); list.push(next); } else list.pop();
  }
  return list.length ? list : null;
}

/** `closed` es el suelo cerrado que corta el camino, y `step`, el tramo en que Joe se topa con él. */
export interface Walk { to: Point; via: Point[]; closed?: number; step?: number }
/** El camino de Joe hasta un punto, o `null` si no lo hay. */
export function walk(world: World, target: Point): Walk | null {
  const room = world.room(), start = world.joe(), from = areaAt(room, start) || nearest(room, start);
  let end = target, to = areaAt(room, target);
  if (!to) { to = nearest(room, target); const b = box(room, to); end = { x: clamp(target.x, b.x0, b.x1), y: clamp(target.y, b.y0, b.y1) }; }
  const list = path(room, from, to);
  if (!list) return null;
  const via: Point[] = [];
  let at = start, step = 0;
  for (const [i, area] of list.entries()) {
    const next = list[i + 1], a = box(room, area), b = next ? box(room, next) : null;
    const point = b ? { x: pass(a.x0, a.x1, b.x0, b.x1, at.x), y: pass(a.y0, a.y1, b.y0, b.y1, at.y) } : end;
    if (point.x === at.x && point.y === at.y) continue;
    step++;
    if (!world.open(room, area)) return { to: at, via, closed: area, step };
    via.push(at = point);
  }
  return { to: at, via };
}
