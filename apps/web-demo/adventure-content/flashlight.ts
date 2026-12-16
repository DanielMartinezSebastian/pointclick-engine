// La linterna (20.21): ítem, luz que sale de su punta y objeto en la mano de David. Contenido de
// la aventura; la mecánica (usar un ítem, luz `held-tip`, objeto en la mano) es del motor.
//
// Estado: el flag `flashlight.on` se guarda con la partida. Encendida = se tiene Y está el flag.
import {
  act,
  branch,
  cond,
  otherwise,
  type Condition,
  type GameItemConfig,
  type PlayerLight,
} from "@pointclick-engine/engine-core";
import type { HeldItemConfig } from "@pointclick-engine/engine-renderer-r3f";

import anchors from "./flashlight-anchors.json";
import { standOn } from "./layout";

export const FLASHLIGHT_ITEM_ID = "flashlight";
export const FLASHLIGHT_FLAG = "flashlight.on";

/** Se tiene la linterna (en el inventario). */
export const HAS_FLASHLIGHT: Condition = cond.hasItem(FLASHLIGHT_ITEM_ID);
/** La linterna está encendida en la mano. */
export const FLASHLIGHT_LIT: Condition = cond.all(HAS_FLASHLIGHT, cond.flag(FLASHLIGHT_FLAG));

/** «Usar» desde el inventario: alterna. */
export const flashlightItem: GameItemConfig = {
  id: FLASHLIGHT_ITEM_ID,
  name: "item.flashlight",
  spriteUrl: "/assets/adventure/items/flashlight.png",
  descriptionDialogKey: "item.flashlight.description",
  interactionRules: {},
  defaultRule: { outcome: "return" },
  use: [
    branch(cond.flag(FLASHLIGHT_FLAG), act.setFlag(FLASHLIGHT_FLAG, false), act.say("flashlight.off")),
    otherwise(act.setFlag(FLASHLIGHT_FLAG), act.say("flashlight.on")),
  ],
};

/** Foco desde la punta (cae sobre los planos con sombra) y un rebote cálido junto a David. */
export const flashlightPlayerLight: PlayerLight = {
  id: "torch",
  kind: "spot",
  color: "#fff0c9",
  intensity: 1.5,
  radius: 25,
  angle: 0.95,
  softness: 0.45,
  profile: "led",
  groups: ["background", "mine-far"],
  from: "held-tip",
  fill: { color: "#ffe3bd", intensity: 0.5, radius: 5 },
  // El haz cae hacia el suelo por delante (de frente o de espaldas a la cámara también), y de frente brilla.
  pitch: 0.4,
  foreshorten: 4,
  flare: false,
  when: FLASHLIGHT_LIT,
};

const ASSETS = "/assets/adventure/flashlight";
const view = (dir: string, tip: [number, number]) => ({ image: `${ASSETS}/flashlight-${dir}-v2.png`, tip });

/** En la mano mientras se tiene: una imagen por dirección (agarre en el centro del lienzo de 768 px). */
export const flashlightHeld: HeldItemConfig = {
  when: HAS_FLASHLIGHT,
  litWhen: FLASHLIGHT_LIT,
  canvas: 768,
  pixelScale: 0.00044,
  views: {
    east: view("east", [301, 0]),
    west: view("west", [-301, 0]),
    south: view("south", [59, 165]),
    north: view("north", [99, -145]),
  },
  anchors: anchors as HeldItemConfig["anchors"],
};

/** Encima de las cajas TODO de la mina, sobre la caja de arriba. Más cerca de la cámara que su
 * hotspot (base 790), para que el clic llegue a la linterna y no a las cajas. */
export const flashlightOnCrates = () => {
  const [x, y, z] = standOn(305, 492, 880);
  return [x, y - 0.6, z] as [number, number, number];
};

export const flashlightTexts: Record<string, readonly [es: string, en: string]> = {
  "item.flashlight": ["Linterna", "Flashlight"],
  "item.flashlight.description": [
    "Una linterna de las de antes. Funciona con pilas, que ya es más de lo que se puede decir del resto.",
    "An old-school flashlight. Runs on batteries, which is more than can be said for the rest.",
  ],
  "item.flashlight.pickup": [
    "Una linterna. Y aquí dentro está oscuro como un deploy en viernes.",
    "A flashlight. And it's dark in here, like a Friday deploy.",
  ],
  "flashlight.on": ["Luz. Mucho mejor.", "Light. Much better."],
  "flashlight.off": ["Apagada. Ahorro pilas.", "Off. Saving batteries."],
};
