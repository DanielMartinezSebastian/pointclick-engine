// Plaza v6: coordenadas medidas en el PNG nativo (1672×941), sin inflar su resolución.
import { cond, type SceneDepthScale, type SceneLighting, type ScenePlane } from "@pointclick-engine/engine-core";
import { areaSize, bgPolygon, depthScaleRows, floorZ, groundWalk, lightAt, standAt, type BgPoint } from "./layout";

const BG = "/assets/adventure/background";
export const TOWN_ART = `${BG}/town-v6`;
export const townPx = (x: number, y: number): BgPoint => [x * 1920 / 1672, y * 1080 / 941];
export const townAt = (x: number, y: number) => standAt(...townPx(x, y));
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 / 1672, y0 / 941, (x1 - x0) / 1672, (y1 - y0) / 941];
const mask: [number, number][] = [[0, 0], [1, 0], [1, 430 / 941], [0, 430 / 941]];
// Casi 2×: el fondo es más grande que la ventana y se recorre sin ver sus bordes.
export const TOWN_FOLLOW = { x: 8.4, y: 4.3, smoothing: 0.4 };
export const TOWN_DEPTH: SceneDepthScale = depthScaleRows(
  { by: townPx(0, 360)[1], px: 98 * 1080 / 941 },
  { by: townPx(0, 850)[1], px: 155 * 1080 / 941 }, 170 * 1080 / 941,
);
export const TOWN_ARRIVE = {
  house: townAt(1230, 485), mine: townAt(365, 435), gate: townAt(300, 610),
};
export const TOWN_GROUND = groundWalk(([
  [190, 365], [1020, 347], [1065, 392], [1190, 425], [1460, 444], [1625, 445],
  [1638, 650], [1590, 746], [1540, 805], [1510, 885], [1460, 930],
  [190, 930], [178, 885], [155, 850], [125, 820], [100, 810],
  [100, 638], [88, 625], [88, 575], [230, 560], [280, 475], [265, 400],
] as BgPoint[]).map(([x, y]) => townPx(x, y)));
const lampAt = (x: number, y: number, row: number) => lightAt(...townPx(x, y), townPx(0, row)[1]);
export const TOWN_LIGHTING: SceneLighting = {
  ambient: { color: "#d7b7b1", intensity: 0.7 },
  dark: `${TOWN_ART}/dark.png`, emissive: `${TOWN_ART}/emissive.png`,
  lights: [
    { id: "mine-lantern", kind: "point", position: lampAt(253, 275, 360), color: "#ffbd70", intensity: 0.85, radius: 5, profile: "flame" },
    { id: "house-lanterns", kind: "area", position: lampAt(758, 265, 355), size: areaSize(...townPx(360, 32)), color: "#ffbd70", intensity: 0.65, radius: 5, profile: "flame" },
    { id: "sunset", kind: "area", position: lampAt(1440, 170, 415), size: areaSize(...townPx(500, 220)), color: "#ffc28a", intensity: 0.35, radius: 15, groups: ["background", "exterior", "exterior-far"] },
    { id: "engine-door-glow", kind: "point", position: lampAt(112, 440, 590), color: "#78eeff", intensity: 0.8, radius: 4, when: cond.flag("glitch.fixed") },
  ],
};
// Margen amplio en el exterior: a ±8.4 de cámara ninguna capa descubre su borde.
// La placa solo aporta alfa; suelo/arquitectura conservan los píxeles originales.
export const TOWN_PLANES: ScenePlane[] = [
  { id: "town-sky", image: `${TOWN_ART}/sky-day.png`, nightImage: `${TOWN_ART}/sky-night.png`, group: "exterior", rect: rect(-650, -920, 2500, 956.875), mask, depth: -0.9 },
  { id: "town-mountains", image: `${TOWN_ART}/mountains-wide.png`, group: "exterior-far", rect: rect(-900, -120, 2700, 880), mask, depth: -0.65 },
  { id: "town-skyline", image: `${TOWN_ART}/skyline-wide.png`, group: "exterior", rect: rect(-900, -35, 2700, 965), mask, depth: -0.4 },
  { id: "town-near", image: `${TOWN_ART}/near.png`, dark: `${TOWN_ART}/near-dark.png`, emissive: `${TOWN_ART}/near-emissive.png`, rect: rect(0, 0, 1672, 430), depth: 0 },
  ...([
    ["mine-open", [265, 245, 431, 372], "backlog.open"],
    ["gate-open", [0, 386, 252, 642], "glitch.fixed"],
  ] as const).map(([id, bounds, flag]): ScenePlane => ({
    id, image: `${TOWN_ART}/${id}.png`, dark: `${TOWN_ART}/${id}-dark.png`, emissive: `${TOWN_ART}/${id}-emissive.png`, rect: rect(bounds[0], bounds[1], bounds[2], bounds[3]), depth: 0, when: cond.flag(flag),
  })),
  { id: "town-placeholder-floor", image: `${TOWN_ART}/crate-floor.png`, dark: `${TOWN_ART}/crate-floor-dark.png`, rect: rect(423, 419, 603, 616), depth: 0 },
  { id: "town-placeholder", image: `${TOWN_ART}/crate.png`, dark: `${TOWN_ART}/crate-dark.png`, rect: rect(435, 429, 588, 561), depth: 0, baseZ: floorZ(townPx(0, 585)[1]) },
  // Rocas y flores cercanas: conservan la oclusión del pueblo anterior sin despegar el suelo.
  { id: "town-left-garden", mask: bgPolygon(([[0, 705], [75, 710], [120, 795], [170, 853], [205, 900], [200, 941], [0, 941]] as BgPoint[]).map(([x, y]) => townPx(x, y))), depth: 0, baseZ: floorZ(townPx(0, 890)[1]) },
  { id: "town-right-garden", mask: bgPolygon(([[1585, 690], [1672, 680], [1672, 941], [1455, 941], [1510, 850], [1555, 800]] as BgPoint[]).map(([x, y]) => townPx(x, y))), depth: 0, baseZ: floorZ(townPx(0, 890)[1]) },
];
