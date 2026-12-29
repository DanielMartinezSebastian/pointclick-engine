// Items of the adventure. Icons in /assets/adventure/items/<id>.png (CC0 packs).
//
// Two combinations, declared in one item only (they work both ways):
// empty-mug  + coffee-beans -> coffee
// null-pointer + sticky-note -> valid-pointer
// `say` waits for the bubble to close, so the result goes before the phrase.
import { act, otherwise, type GameItemConfig } from "@pointclick-engine/engine-core";

import { flashlightItem } from "./flashlight";

const item = (id: string, extra: Partial<GameItemConfig> = {}): GameItemConfig => ({
  id,
  name: `item.${id}`,
  spriteUrl: `/assets/adventure/items/${id}.png`,
  descriptionDialogKey: `item.${id}.description`,
  interactionRules: {},
  defaultRule: { outcome: "return" },
  ...extra,
});

export const adventureItems: GameItemConfig[] = [
  item("duck-beak"),
  item("semicolon"),
  item("sticky-note"),
  item("empty-mug", {
    combine: {
      "coffee-beans": [
        otherwise(
          act.removeItem("empty-mug"),
          act.removeItem("coffee-beans"),
          act.giveItem("coffee"),
          act.say("combine.coffee"),
        ),
      ],
    },
  }),
  item("coffee-beans"),
  item("coffee"),
  item("null-pointer", {
    combine: {
      "sticky-note": [
        otherwise(
          act.removeItem("null-pointer"),
          act.removeItem("sticky-note"),
          act.giveItem("valid-pointer"),
          act.say("combine.valid-pointer"),
        ),
      ],
    },
  }),
  item("valid-pointer"),
  item("break"),
  item("bucket"),
  flashlightItem,
];
