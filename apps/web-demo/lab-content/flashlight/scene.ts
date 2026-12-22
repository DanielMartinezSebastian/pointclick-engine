import type { GameSceneConfig, PlayerLight } from "@pointclick-engine/engine-core";
import { depthScaleRows, floorZ, groundBehind, lightAt, standAt } from "../../adventure-content/layout";

export const PANEL = "/assets/lab/flashlight/test-panel.svg";
export const DEPTH = depthScaleRows({ by: 590, px: 110 }, { by: 1030, px: 510 }, 530);
export const SETTINGS = { on: true, intensity: 1.5, bounce: true, panel: true, flares: true, debug: false, shadows: true, dust: true, dustAmount: 0.65, dustSpeed: 0.35, lamp: true };
export type Settings = typeof SETTINGS;
export type Source = "lantern" | "post" | "hole" | "david";
export const SOURCES: Record<Source, [number, number]> = { lantern: [960, 245], post: [1108, 610], hole: [1210, 610], david: [700, 690] };
export const SPOTS = { center: standAt(700, 870), behind: standAt(1100, 830), front: standAt(1100, 990), silhouette: standAt(700, 870), far: standAt(700, 660), shadowFront: standAt(1210, 1040), shadowBack: standAt(1210, 800), dust: standAt(960, 1040) };
export type Spot = keyof typeof SPOTS;
export const fixedSource = (source: Source) => lightAt(...SOURCES[source], 870);
export function playerLamp(): PlayerLight {
  return { id: "hand-torch", kind: "spot", color: "#fff0c9", intensity: 1.5, radius: 25, angle: 0.95, softness: 0.45, profile: "led", offset: [0, 0, 0] };
}
export function buildScene(settings: Settings = SETTINGS, source: Source = "lantern"): GameSceneConfig {
  return {
    id: "lab-flashlight", label: "Mina · linterna y destellos", background: "/assets/adventure/background/bg-mine.jpg",
    playerSpawn: SPOTS.center, ground: groundBehind(590), depthScale: DEPTH, walls: [], interactions: [],
    lighting: { ambient: { color: "#c2bbdf", intensity: 0.22 }, lights: [
      { id: "beacon", kind: "point", position: fixedSource(source), color: "#ffd28c", intensity: settings.lamp ? 0.85 : 0, radius: 6, profile: "bulb" },
      { id: "hand-bounce", kind: "point", position: SPOTS.center, color: "#ffe3bd", intensity: settings.bounce && settings.on ? 0.45 : 0, radius: 5 },
    ] },
    planes: settings.panel ? [{ id: "test-panel", image: PANEL, rect: [0.57, 0.36, 0.12, 0.5], depth: 0, baseZ: floorZ(910) }] : [],
  };
}
