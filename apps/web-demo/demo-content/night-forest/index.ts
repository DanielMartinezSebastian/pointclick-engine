import {
  act,
  branch,
  cond,
  otherwise,
  sceneAuthoring,
  type GameRuleConfig,
  type GameSceneConfig,
  type PlayerLight,
  type SceneLight,
  type ScenePlane,
} from "@pointclick-engine/engine-core";

import { LANTERN_ITEM_ID, LANTERN_LIT, lanternLight } from "./held";
import layers from "../../assets-src/generated/forest-layers.json";

// Night forest with a castle. A scene with eleven parallax planes over a plain background: the art comes from
// `assets-src/generated/forest-layers.mjs` (each layer at 2560x1440, with its dark version and, where something shines, its emissive one); the engine
// brings light, fog and weather. Positions are written in pixels of the background (1920x1080).

const ASSETS = "/assets/demos/night-forest";
const { floorZ, groundWalk, standAt, depthScaleRows, lightAt, boxOver, bgPolygon } = sceneAuthoring();

/** Canvas of the layers: 2560x1440 over the frame, with room for the parallax on every side. */
const FULL = layers.layers.sky.rect as [number, number, number, number];

/** Rect of a layer at scale `k` of the canvas, with its foot (row `v` of the image) on row `by` of the frame. */
const rectAt = (k: number, v: number, by: number, cx = 0.5, u = 0.5): [number, number, number, number] => {
  const size = (4 / 3) * k;
  return [cx - size * u, by / 1080 - size * v, size, size];
};

const plane = (id: string, depth: number, extra: Partial<ScenePlane> = {}): ScenePlane => ({
  id,
  image: `${ASSETS}/${id}.png`,
  rect: FULL,
  depth,
  ...extra,
});
const dark = (id: string) => ({ dark: `${ASSETS}/${id}-dark.png` });
const ground = (id: string) => ({ ...dark(id), depthMap: `${ASSETS}/${id}-depth.png` });

/** The playable path: the strip of floor of `main`. */
const PATH_TOP = 800;
const PATH_BOTTOM = 985;

type PropId = keyof typeof layers.props;
/** An object of the sheet as a plane of the scene: feet on (x, y) of the frame, at scale `scale` of the sheet. */
const prop = (id: PropId, x: number, y: number, scale: number, extra: Partial<ScenePlane> = {}): ScenePlane => {
  const [w, h] = layers.props[id].size.map((n) => n * scale);
  const glows = id !== "grave" && id !== "sword-stones" && id !== "crate";
  return {
    id: `prop-${id}`, image: `${ASSETS}/props/${id}.png`, dark: `${ASSETS}/props/${id}-dark.png`,
    ...(glows ? { emissive: `${ASSETS}/props/${id}-emissive.png` } : {}),
    rect: [(x - w / 2) / 1920, (y - h) / 1080, w / 1920, h / 1080], depth: 0, baseZ: floorZ(y), ...extra,
  };
};
/** Height in pixels of an object once scaled (to hang a light from its lamp). */
const propHeight = (id: PropId, scale: number) => layers.props[id].size[1] * scale;
const LAMP = { x: 1440, y: 900, scale: 0.5 }, STAKE = { x: 520, y: 905, scale: 0.42 };

export const FOREST_SCENE_ID = "night-forest";
export const CASTLE_SEEN = "castle.seen";

export const FOREST_PLANES: ScenePlane[] = [
  plane("sky", -0.93, { group: "far", receivesLight: false }),
  plane("castle", -0.85, { group: "far", rect: rectAt(0.9, 0.55, 540, 0.3), emissive: `${ASSETS}/castle-emissive.png` }),
  plane("far-trees", -0.7, { group: "far", rect: rectAt(0.4, 1, 550, 0.5), ...dark("far-trees") }),
  plane("ground-far", -0.6, { group: "far", rect: rectAt(0.9, 0.45, 400), ...ground("ground-far") }),
  plane("mid-a", -0.5, { group: "mid", rect: rectAt(0.9, 0.81, 540), ...dark("mid-a") }),
  plane("mid-b", -0.3, { group: "mid", rect: rectAt(0.85, 0.83, 560), ...dark("mid-b") }),
  plane("ground-mid", -0.3, { group: "mid", rect: rectAt(0.9, 0.55, 480), ...ground("ground-mid") }),
  plane("main", 0, { rect: rectAt(1.15, 0.87, 890), ...dark("main") }),
  prop("lamp-post", LAMP.x, LAMP.y, LAMP.scale),
  prop("stake-lantern", STAKE.x, STAKE.y, STAKE.scale),
  prop("grave", 1180, 860, 0.28),
  prop("sword-stones", 880, 835, 0.3),
  prop("crate", 1030, 930, 0.2),
  // The hand lantern, on the crate, until it is picked up.
  prop("hand-lantern", 1030, 858, 0.12, { when: cond.not(cond.hasItem(LANTERN_ITEM_ID)) }),
  plane("trunks-near", 0.25, { rect: rectAt(1.1, 1, 1110), baseZ: floorZ(1040), ...dark("trunks-near") }),
  plane("foreground", 0.6, { rect: FULL, receivesLight: false, focus: 2 }),
  plane("foreground-close", 0.9, { rect: FULL, receivesLight: false, focus: 6 }),
];

const MOON_COLOR = "#9fb4ff";
const WINDOWS: [number, number][] = [[950, 480], [1010, 500], [1070, 470]];

const FOREST_LIGHTS: SceneLight[] = [
  { id: "moon", kind: "point", position: lightAt(1380, 150, 520), color: MOON_COLOR, intensity: 0.5, radius: 60, groups: ["far", "mid"] },
  { id: "lamp-shrine", kind: "point", position: lightAt(LAMP.x, LAMP.y - propHeight("lamp-post", LAMP.scale) * 0.8, LAMP.y), color: "#ffb45a", intensity: 1.1, radius: 9, profile: "flame", halo: { strength: 0.3, radius: 1.2 } },
  { id: "lamp-stake", kind: "point", position: lightAt(STAKE.x + 40, STAKE.y - propHeight("stake-lantern", STAKE.scale) * 0.45, STAKE.y), color: "#ffb45a", intensity: 0.9, radius: 8, profile: "bulb", halo: { strength: 0.25, radius: 1 } },
  // The windows of the castle light up on seeing it from the clearing.
  ...WINDOWS.map(([x, y], i): SceneLight => ({
    id: `castle-window-${i}`, kind: "point", position: lightAt(x, y, 520), color: "#ffb45a", intensity: 0.8, radius: 10,
    profile: "flame", groups: ["far"], when: cond.flag(CASTLE_SEEN),
  })),
];

export const FOREST_SCENE: GameSceneConfig = {
  id: FOREST_SCENE_ID,
  label: "Bosque nocturno",
  background: `${ASSETS}/forest-void.png`,
  playerSpawn: standAt(300, 890),
  ground: groundWalk([[80, PATH_TOP], [1840, PATH_TOP], [1840, PATH_BOTTOM], [80, PATH_BOTTOM]]),
  depthScale: depthScaleRows({ by: PATH_TOP, px: 170 }, { by: PATH_BOTTOM, px: 250 }, 260),
  walls: [],
  interactions: [],
  planes: FOREST_PLANES,
  camera: {
    follow: { x: 3.5, y: 0.5, smoothing: 0.45 },
    effects: { vignette: 0.4, grain: 0.07, chromaticAberration: 0.015, focus: { mode: "layers", background: 2, foreground: 3, sprites: 0 } },
  },
  atmosphere: [
    { group: "far", fog: { color: "#1c2a44", density: 0.25, near: 0.4, far: 0.95 }, exposure: 1.1 },
    { group: "mid", fog: { color: "#1a2740", density: 0.35, near: 0.2, far: 0.7 } },
  ],
  weather: [
    {
      when: cond.flag("storm"),
      mist: { color: "#7a8aa8", density: 0.5, height: 0.6 },
      precipitation: { kind: "rain", intensity: 0.6 },
      lightning: { strength: 0.6, intervalSec: 7 },
      wind: 0.5,
      gloom: { color: "#10151f", strength: 0.2 },
    },
    {
      mist: { color: "#8fa0bd", density: 0.16, scale: 1.3, height: 0.25 },
      shafts: { color: MOON_COLOR, strength: 0.22, angle: -20 },
      wind: 0.15,
    },
  ],
  lighting: {
    ambient: { color: "#2a3a5c", intensity: 0.16 },
    spriteShadows: { maxLights: 3, contact: 0.6 },
    lights: FOREST_LIGHTS,
    particles: [
      { id: "fireflies", kind: "fireflies", position: lightAt(900, 700, 880), spread: [14, 2.5, 6], count: 28, color: "#b8ffc0", size: 0.09, speed: 0.4, opacity: 0.9, light: { count: 2, intensity: 0.5, radius: 2.5 } },
      { id: "pollen", kind: "dust", position: lightAt(1000, 600, 880), spread: [16, 4, 6], count: 40, color: "#c8d6ff", size: 0.05, speed: 0.2, opacity: 0.4 },
    ],
  },
  hotspots: [
    {
      id: "lantern", label: "forest.item.lantern", ...boxOver(995, 800, 1065, 860, 858),
      visibleWhen: cond.not(cond.hasItem(LANTERN_ITEM_ID)),
      verbs: { use: [otherwise(act.giveItem(LANTERN_ITEM_ID), act.setFlag(LANTERN_LIT), act.say("forest.lantern.take"))], look: [otherwise(act.say("forest.lantern.look"))] },
    },
    { id: "grave", label: "forest.grave", ...boxOver(1130, 705, 1230, 860, 860), verbs: { look: [otherwise(act.say("forest.grave.look"))] } },
    { id: "sword", label: "forest.sword", ...boxOver(820, 675, 940, 835, 835), verbs: { look: [otherwise(act.say("forest.sword.look"))] } },
    {
      id: "shrine",
      label: "forest.shrine",
      ...boxOver(1640, 520, 1790, 770, 770),
      verbs: { look: [otherwise(act.say("forest.shrine.look"))] },
    },
    {
      id: "castle-view",
      label: "forest.castle",
      ...boxOver(880, 260, 1220, 520, 700),
      verbs: { look: [branch(cond.not(cond.flag(CASTLE_SEEN)), act.setFlag(CASTLE_SEEN), act.say("forest.castle.first")), otherwise(act.say("forest.castle.again"))] },
    },
  ],
  onEnter: [branch(cond.not(cond.flag("forest.intro")), act.setFlag("forest.intro"), act.say("forest.intro"))],
};

export const FOREST_PLAYER_LIGHT: PlayerLight = lanternLight;

export const FOREST_RULES: GameRuleConfig[] = [
  { key: "forest.intro", phrases: ["Está oscuro como boca de lobo. Sobre aquel cajón, a la derecha, hay un farol de mano."] },
  { key: "forest.shrine.look", phrases: ["Un santuario de piedra con el nicho vacío. Quien rezaba aquí se llevó la figura."] },
  { key: "forest.grave.look", phrases: ["Una lápida agrietada. El nombre se lo ha comido el musgo."] },
  { key: "forest.sword.look", phrases: ["Una espada oxidada clavada entre piedras. Si fue una prueba, nadie la pasó."] },
  { key: "forest.lantern.take", phrases: ["Aún tiene aceite. Ahora sí se ve el camino... y algo brilla al fondo, entre los árboles."] },
  { key: "forest.lantern.look", phrases: ["Un farol de hierro con asa. Parece que alguien lo dejó para el siguiente."] },
  { key: "forest.castle.first", phrases: ["Un castillo. Y hay luces en las ventanas. Alguien sigue ahí."] },
  { key: "forest.castle.again", phrases: ["Las ventanas siguen encendidas. Mejor no acercarse de noche."] },
];
export { bgPolygon, LANTERN_LIT };
