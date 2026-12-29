import type { GameSceneWall, GameVec2, ScenePlane } from "@pointclick-engine/engine-core";
import { floorBlock, floorZ, standAt } from "../../adventure-content/layout";

const ROOT = "/assets/lab/foreground/placeholders";
export const GLASS_BOX = `${ROOT}/placeholder-glass-v1.svg`;
export const CYAN_BOX = `${ROOT}/collision-box-v1.svg`;
export const TOWN_CLEAN = `${ROOT}/town-clean-v1.png`;
export const MINE_BOX_CLEAN = `${ROOT}/mine-clean-v1.png`;
export const MINE_CYAN_CLEAN = `${ROOT}/mine-cyan-clean-v1.png`;
type BoxAsset = {
  id: string; image: string; clean: string; rect: [number, number, number, number];
  masks: GameVec2[][]; baseRow: number; wall: GameSceneWall;
};
const normalized = (points: GameVec2[], [width, height]: [number, number]): GameVec2[] => points.map(([x, y]) => [x / width, y / height]);
const rect = (x: number, y: number, width: number, height: number): [number, number, number, number] => [x / 1920, y / 1080, width / 1920, height / 1080];
export const TOWN_BOX: BoxAsset = {
  id: "town-placeholder", image: GLASS_BOX, clean: TOWN_CLEAN, rect: rect(500, 484, 200, 217), baseRow: 695,
  wall: floorBlock(505, 625, 690, 715),
  masks: [
    normalized([[495, 505], [576, 480], [705, 494], [705, 624], [630, 666], [495, 652]], [1920, 1080]),
    normalized([[485, 700], [556, 665], [703, 675], [628, 730]], [1920, 1080]),
  ],
};
export const MINE_BOXES: BoxAsset[] = [
  {
    id: "mine-placeholder", image: GLASS_BOX, clean: MINE_BOX_CLEAN, rect: rect(480, 500, 210, 228), baseRow: 685,
    wall: floorBlock(485, 635, 680, 710),
    masks: [normalized([[410, 453], [468, 438], [598, 449], [598, 575], [539, 604], [406, 587]], [1672, 941])],
  },
  {
    id: "mine-collision-box", image: CYAN_BOX, clean: MINE_CYAN_CLEAN, rect: rect(1390, 552, 300, 260), baseRow: 765,
    wall: floorBlock(1400, 735, 1670, 795),
    masks: [normalized([[1200, 489], [1260, 475], [1478, 510], [1480, 669], [1414, 694], [1199, 657]], [1672, 941])],
  },
];

/** Floor under the old drawing, and asset with alpha; the collision is set apart, in the scene. */
export function placeholderPlanes(box: BoxAsset, visible: boolean, occlusion: boolean): ScenePlane[] {
  return [
    ...box.masks.map((mask, i): ScenePlane => ({ id: `${box.id}-floor-${i}`, image: box.clean, mask, depth: -0.00001 })),
    ...(visible ? [{ id: box.id, image: box.image, rect: box.rect, depth: 0.00001,
      baseZ: occlusion ? floorZ(box.baseRow) : 0 }] : []),
  ];
}
export const TOWN_SPOTS = [
  { id: "behind", label: "Detrás del placeholder", position: standAt(600, 600) },
  { id: "front", label: "Delante del placeholder", position: standAt(600, 780) },
  { id: "side", label: "Al lado del placeholder", position: standAt(790, 675) },
  { id: "center", label: "Volver al inicio", position: standAt(760, 915) },
];
