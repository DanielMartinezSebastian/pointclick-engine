import type { GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { standAt } from "../../adventure-content/layout";
import type { ForegroundSettings } from "./mine";

export const PANEL_BACK = "/assets/lab/foreground/engine/control-panel-back-v1.png";
export const CABLES = "/assets/lab/foreground/engine/cable-coils-v1.png";
export const ENGINE_SPOTS: { id: string; label: string; position: GameVec3 }[] = [
  { id: "left", label: "Tras el panel", position: standAt(210, 1020) },
  { id: "right", label: "Tras los cables", position: standAt(1740, 1030) },
  { id: "center", label: "Volver al centro", position: standAt(960, 930) },
];

/** Primer plano abierto: los huecos del panel y las espiras usan el alfa del PNG. */
export function enginePlanes(settings: ForegroundSettings): ScenePlane[] {
  if (!settings.rocks) return [];
  const depth = settings.follow ? Math.max(0.00001, settings.depth) : 0.00001;
  const planes: ScenePlane[] = [
    { id: "engine-control-panel-back", image: PANEL_BACK, rect: [0, 0.5, 0.2, 0.5], depth },
    { id: "engine-cable-coils", image: CABLES, rect: [0.82, 0.89, 0.2, 0.11], depth },
  ];
  return planes.filter((_, index) => index === 0 ? settings.left : settings.right)
    .map((plane) => settings.occlusion ? plane : { ...plane, baseZ: 0 });
}
