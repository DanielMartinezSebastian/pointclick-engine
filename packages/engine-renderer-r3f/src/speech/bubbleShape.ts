import { Shape } from "three";

/**
 * Silhouette of the bubble: rounded rectangle and tail in a single path, so that outline and fill match without seams. Local coordinates with the
 * centre of the rectangle at the origin.
 */
export interface BubbleShapeParams {
  width: number;
  height: number;
  radius: number;
  /** Side of the rectangle the tail comes out of (towards whoever speaks); `bottom`, for a bubble over their head. */
  tailSide: "left" | "right" | "bottom";
  /** Height (local) of the middle of the base of the tail along the side. */
  tailY: number;
  /** The same along the bottom. */
  tailX?: number;
  /** Half the width of the base of the tail. */
  tailHalfBase: number;
  /** How far the tail sticks out of the side, and how far its tip drops from the base. */
  tailLength: number;
  tailDrop: number;
}

/** The same silhouette, `by` bigger all around (outline and shadow). */
export function inflateBubble(p: BubbleShapeParams, by: number): BubbleShapeParams {
  return {
    ...p,
    width: p.width + by * 2,
    height: p.height + by * 2,
    radius: p.radius + by,
    tailHalfBase: p.tailHalfBase + by,
    tailLength: p.tailLength + by * 1.2,
    tailDrop: p.tailDrop + by * 0.6,
  };
}

export function bubbleShape(p: BubbleShapeParams): Shape {
  const w = p.width / 2;
  const h = p.height / 2;
  const r = Math.min(p.radius, w, h);
  // It is built with the tail on the left and mirrored for the right.
  const sx = p.tailSide === "right" ? -1 : 1, under = p.tailSide === "bottom";
  const baseTop = Math.min(h - r, p.tailY + p.tailHalfBase);
  const baseBottom = Math.max(-h + r, p.tailY - p.tailHalfBase);
  const pts: [number, number][] = [];
  const arc = (cx: number, cy: number, from: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = from + (i / 6) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  pts.push([-w + r, -h]);
  if (under) {
    const x = Math.min(w - r - p.tailHalfBase, Math.max(-w + r + p.tailHalfBase, p.tailX ?? 0));
    pts.push([x - p.tailHalfBase, -h], [x, -h - p.tailLength], [x + p.tailHalfBase, -h]);
  }
  pts.push([w - r, -h]);
  arc(w - r, -h + r, -Math.PI / 2);
  pts.push([w, h - r]);
  arc(w - r, h - r, 0);
  pts.push([-w + r, h]);
  arc(-w + r, h - r, Math.PI / 2);
  if (!under) pts.push([-w, baseTop], [-w - p.tailLength, p.tailY - p.tailDrop], [-w, baseBottom]);
  arc(-w + r, -h + r, Math.PI);
  const shape = new Shape();
  pts.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x * sx, y) : shape.lineTo(x * sx, y)));
  shape.closePath();
  return shape;
}
