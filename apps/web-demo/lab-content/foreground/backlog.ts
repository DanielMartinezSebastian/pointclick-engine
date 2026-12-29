import type { GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { standAt } from "../../adventure-content/layout";
import type { ForegroundSettings } from "./mine";

export const BOXES = "/assets/lab/foreground/backlog/boxes-books-v1.png";
export const SHELF_FRONT = "/assets/lab/foreground/backlog/library-shelf-v1.png";
export const SHELF = "/assets/lab/foreground/backlog/library-shelf-back-v1.png";
export const BACKLOG_SPOTS: { id: string; label: string; position: GameVec3 }[] = [
  { id: "left", label: "Tras las cajas", position: standAt(310, 1020) },
  { id: "right", label: "Tras la estantería", position: standAt(1660, 1020) },
  { id: "center", label: "Volver al centro", position: standAt(960, 900) },
];

/** New assets with their own alpha: the existing background already has the hidden floor. */
export function backlogPlanes(settings: ForegroundSettings): ScenePlane[] {
  if (!settings.rocks) return [];
  const depth = settings.follow ? Math.max(0.00001, settings.depth) : 0.00001;
  const planes: ScenePlane[] = [
    { id: "backlog-boxes-books", image: BOXES, rect: [0, 0.65, 0.3, 0.35], depth },
    { id: "backlog-library-shelf", image: SHELF, rect: [0.81, 0.42, 0.22, 0.58], depth },
  ];
  return planes.filter((_, index) => index === 0 ? settings.left : settings.right)
    .map((plane) => settings.occlusion ? plane : { ...plane, baseZ: 0 });
}
