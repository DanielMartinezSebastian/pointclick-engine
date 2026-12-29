/**
 * A floor made of linked rectangles, as many classic adventures kept it: the way goes from box to box, and a closed box does not divert it, it cuts
 * it. All pure and in the units of the game (its pixels, usually).
 */
export interface WalkBoxPoint { x: number; y: number }
export interface WalkBox {
  /** `[x0, y0, x1, y1]`, both included. */
  area: readonly [number, number, number, number];
  /** Indices of the boxes it leads to, in the order in which they are tried. */
  links: readonly number[];
}
/** `via`, the points it goes through. If a closed box cuts the way, which one it is and on which stretch (from 1). */
export interface BoxWalk { to: WalkBoxPoint; via: WalkBoxPoint[]; closed?: number; step?: number }

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

/** The box that contains the point (the first), or -1. */
export const boxAt = (boxes: readonly WalkBox[], { x, y }: WalkBoxPoint): number => boxes.findIndex(({ area: [x0, y0, x1, y1] }) => x >= x0 && x <= x1 && y >= y0 && y <= y1);

/** The box whose edge is closest, among those that pass `open`; if none does, the first. */
export function nearestBox(boxes: readonly WalkBox[], { x, y }: WalkBoxPoint, open: (box: number) => boolean = () => true): number {
  let best = 0, least = Infinity;
  boxes.forEach(({ area: [x0, y0, x1, y1] }, i) => {
    if (!open(i)) return;
    const dx = Math.min(Math.abs(x0 - x), Math.abs(x1 - x)), dy = Math.min(Math.abs(y0 - y), Math.abs(y1 - y)), inX = x >= x0 && x <= x1, inY = y >= y0 && y <= y1;
    const distance = inX ? dy * dy : inY ? dx * dx : dx * dx + dy * dy;
    if (distance < least) { least = distance; best = i; }
  });
  return best;
}

const inBox = ({ area: [x0, y0, x1, y1] }: WalkBox, { x, y }: WalkBoxPoint): WalkBoxPoint => ({ x: clamp(x, x0, x1), y: clamp(y, y0, y1) });

/** The closest point of the open floor: the same one, if it is already there. */
export function onWalkBoxes(boxes: readonly WalkBox[], at: WalkBoxPoint, open: (box: number) => boolean): WalkBoxPoint {
  const inside = boxAt(boxes, at);
  return inside >= 0 && open(inside) ? at : inBox(boxes[nearestBox(boxes, at, open)]!, at);
}

/** The passage between two rectangles: without moving sideways if possible and, if not, through the middle of what they share. */
const pass = (a0: number, a1: number, b0: number, b1: number, last: number) => {
  const low = Math.max(a0, b0), high = Math.min(a1, b1);
  return last >= Math.min(low, high) && last <= Math.max(low, high) ? last : Math.trunc((low + high) / 2);
};

/** The boxes from one to another, depth first and in the order of their links, as those games did it. */
function chain(boxes: readonly WalkBox[], from: number, to: number): number[] | null {
  const seen = new Set([from]), list = [from];
  while (list.length && list.at(-1) !== to) {
    const next = boxes[list.at(-1)!]!.links.find((box) => !seen.has(box));
    if (next === undefined) list.pop(); else { seen.add(next); list.push(next); }
  }
  return list.length ? list : null;
}

/** The way from one point to another, or `null` if the boxes do not touch. A destination off the floor is taken to its edge. */
export function walkBoxes(boxes: readonly WalkBox[], from: WalkBoxPoint, target: WalkBoxPoint, open: (box: number) => boolean = () => true): BoxWalk | null {
  const inside = boxAt(boxes, target), to = inside < 0 ? nearestBox(boxes, target) : inside, end = inside < 0 ? inBox(boxes[to]!, target) : target;
  const start = boxAt(boxes, from), list = chain(boxes, start < 0 ? nearestBox(boxes, from) : start, to);
  if (!list) return null;
  const via: WalkBoxPoint[] = [];
  let at = from, step = 0;
  for (const [i, box] of list.entries()) {
    const next = list[i + 1], [ax0, ay0, ax1, ay1] = boxes[box]!.area;
    let point = end;
    if (next !== undefined) { const [bx0, by0, bx1, by1] = boxes[next]!.area; point = { x: pass(ax0, ax1, bx0, bx1, at.x), y: pass(ay0, ay1, by0, by1, at.y) }; }
    if (point.x === at.x && point.y === at.y) continue;
    step++;
    if (!open(box)) return { to: at, via, closed: box, step };
    via.push(at = point);
  }
  return { to: at, via };
}
