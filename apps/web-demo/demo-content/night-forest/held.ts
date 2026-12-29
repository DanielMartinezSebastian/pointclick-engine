import { cond, type GameItemConfig, type PlayerLight } from "@pointclick-engine/engine-core";
import type { HeldItemConfig } from "@pointclick-engine/engine-renderer-r3f";

import anchors from "../../adventure-content/flashlight-anchors.json";
import layers from "../../assets-src/generated/forest-layers.json";

// The hand lantern of the forest: it is picked up from the top of the crate, hangs from David's hand, and its light comes out of the flame itself
// (`from: "held-tip"`). The same hand anchors as the flashlight of the adventure (it is the same David); the image comes from `forest-layers.mjs`
// (`held/hand-lantern.png`, with the ring in the middle).

export const LANTERN_ITEM_ID = "hand-lantern";
export const LANTERN_LIT = "lantern.lit";
const held = layers.props["hand-lantern"].held;
const image = "/assets/demos/night-forest/held/hand-lantern.png";
const view = { image, tip: held.tip as [number, number] };

export const lanternItem: GameItemConfig = {
  id: LANTERN_ITEM_ID,
  name: "forest.item.lantern",
  spriteUrl: "/assets/demos/night-forest/props/hand-lantern.png",
  interactionRules: {},
  defaultRule: { outcome: "return" },
};

export const lanternHeld: HeldItemConfig = {
  when: cond.hasItem(LANTERN_ITEM_ID),
  litWhen: cond.flag(LANTERN_LIT),
  canvas: held.canvas,
  pixelScale: 0.0008,
  views: { east: view, west: view, south: view, north: view },
  anchors: anchors as HeldItemConfig["anchors"],
};

/** Light of the lantern's flame: every way, warm and with the sway of the fire; only with the lantern on. */
export const lanternLight: PlayerLight = {
  id: "hand-lantern",
  kind: "point",
  color: "#ffc477",
  intensity: 2.2,
  radius: 15,
  profile: "flame",
  from: "held-tip",
  halo: { strength: 0.2, radius: 0.9, omnidirectional: true },
  fill: { color: "#ffb45a", intensity: 0.5, radius: 4, offset: [0, 1.2, 2] },
  when: cond.flag(LANTERN_LIT),
};
