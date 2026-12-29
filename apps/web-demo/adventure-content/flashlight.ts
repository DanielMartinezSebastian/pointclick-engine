// The flashlight: item, light that comes out of its tip, and object in David's hand. Content of the adventure; the mechanics (using an item, a
// `held-tip` light, an object in the hand) belong to the engine.
//
// State: the flag `flashlight.on` is saved with the game. On = it is held AND the flag is set.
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
import game from "./layout/game.json";

export const FLASHLIGHT_ITEM_ID = "flashlight";
export const FLASHLIGHT_FLAG = "flashlight.on";

/** The flashlight is held (in the inventory). */
export const HAS_FLASHLIGHT: Condition = cond.hasItem(FLASHLIGHT_ITEM_ID);
/** The flashlight is on, in the hand. */
export const FLASHLIGHT_LIT: Condition = cond.all(HAS_FLASHLIGHT, cond.flag(FLASHLIGHT_FLAG));

/** "Use" from the inventory: it toggles. */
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

/**
 * Spotlight from the tip (it falls on the planes with shadows) and a warm bounce next to David. Its settings are in layout/game.json (the scene
 * editor edits them); here, only when it is on.
 */
export const flashlightPlayerLight: PlayerLight = { ...(game.playerLight as Omit<PlayerLight, "when">), when: FLASHLIGHT_LIT };

const ASSETS = "/assets/adventure/flashlight";
const view = (dir: string, tip: [number, number]) => ({ image: `${ASSETS}/flashlight-${dir}-v2.png`, normal: `${ASSETS}/normals/flashlight-${dir}-v2_n.png`, tip });

/** In the hand while it is held: one image per direction (the grip in the middle of the 768 px canvas). */
export const flashlightHeld: HeldItemConfig = {
  when: HAS_FLASHLIGHT,
  litWhen: FLASHLIGHT_LIT,
  canvas: 768,
  pixelScale: 0.00044,
  normalStrength: 1.2,
  views: {
    east: view("east", [301, 0]),
    west: view("west", [-301, 0]),
    south: view("south", [59, 165]),
    north: view("north", [99, -145]),
  },
  anchors: anchors as HeldItemConfig["anchors"],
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

/**
 * Scenes in which the tuner shows the flashlight on from the start: the mine, where it is picked up, and the backlog, which is only reached through
 * it. It can be carried in the others too, but that is not the usual thing.
 */
export const FLASHLIGHT_PREVIEW_SCENES: readonly string[] = ["adv-mine", "adv-backlog"];
