import type { NpcFacing } from "@pointclick-engine/engine-core";
import anchors from "./hand-anchors.json";

export const ART_PIXEL_SCALE = 0.00044;
export const SPRITE_CANVAS = 768;
export const VIEWS = {
  east: { width: 436, height: 225, grip: [120, 122], tip: [421, 122] },
  west: { width: 437, height: 225, grip: [316, 122], tip: [15, 122] },
  south: { width: 249, height: 349, grip: [84, 89], tip: [143, 254] },
  north: { width: 266, height: 325, grip: [91, 220], tip: [190, 75] },
} as const;
export type FrameAnchor = { width: number; height: number; left: { box: number[]; visible: boolean } | null; right: { box: number[]; visible: boolean } | null };
export function frameGrip(name: string, facing: NpcFacing) {
  const frame = (anchors as Record<string, FrameAnchor>)[name];
  if (!frame) return null;
  const hand = facing === "north" ? frame.right : frame.left;
  if (!hand) return null;
  const [x0, y0, x1, y1] = hand.box;
  return { frame, visible: hand.visible, uv: [(x0 + x1) / (2 * frame.width), (y0 + y1) / (2 * frame.height)] as const, box: [x0 / frame.width, y0 / frame.height, x1 / frame.width, y1 / frame.height] };
}
/** Local to David's mesh (2 tall). Its matrix applies the mirroring, not the UV. */
export function handLocal(uv: readonly number[], aspect: number) { return [(uv[0] - 0.5) * 2 * aspect, (0.5 - uv[1]) * 2, 0] as const; }
/** Makes up for the mirroring of the parent: the asset already has a view of its own to the west. */
export function imagePlacement(facing: NpcFacing, mirrored: boolean) {
  const view = VIEWS[facing], flip = mirrored ? -1 : 1;
  return { center: [0, 0] as const,
    tip: [(view.tip[0] - view.grip[0]) * ART_PIXEL_SCALE * flip, (view.grip[1] - view.tip[1]) * ART_PIXEL_SCALE] as const, flip };
}
