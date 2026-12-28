// The whole game as plain data: rooms, things to touch, what happens. No React here, so the test can play it.
import { act, cond, otherwise, sceneAuthoring, type GameContent, type GameItemConfig, type GameSceneConfig, type GameVerb } from "@pointclick-engine/engine-core";

/** Every position below is in pixels of the 1920x1080 background: `standAt` is where feet go, `boxOver` a clickable box. */
const at = sceneAuthoring();
/** `public/art`, wherever the game is hosted. */
const ART = `${import.meta.env.BASE_URL}art/`;

/** Every text, by key. The key of a line is also the name of its recording, if you add voices. For another language, another list like this. */
export const TEXTS: Record<string, string> = {
  "crate": "Crate",
  "door": "Door",
  "fountain": "Fountain",
  "hall.crate.look": "A crate. Something rattles inside.",
  "hall.crate.use": "There was a key under the straw!",
  "hall.crate.empty": "Just straw now.",
  "hall.door.look": "A sturdy green door.",
  "hall.door.locked": "Locked. I need a key.",
  "hall.door.open": "It turns!",
  "garden.fountain.look": "Water, at last. I could stay here for ever.",
  "garden.fountain.again": "Still here. Still happy.",
  "garden.end": "And that is the end of this very short adventure.",
  "key.look": "A small brass key.",
  "cant.use": "That would not help.",
  "cant.look": "Nothing special about it.",
};

/** Your own verbs. The first one with something to do is the one of a click; `fallback` answers when nothing else does. */
export const VERBS: GameVerb[] = [
  { id: "use", fallback: [otherwise(act.say("cant.use"))] },
  { id: "look", fallback: [otherwise(act.say("cant.look"))] },
  { id: "talk" },
];

const KEY: GameItemConfig = {
  id: "key", name: "Key", spriteUrl: ART + "key.svg", interactionRules: {}, defaultRule: { outcome: "return" },
  verbs: { look: [otherwise(act.say("key.look"))] },
};

const HALL: GameSceneConfig = {
  id: "hall", label: "Hall", background: ART + "hall.svg",
  playerSpawn: at.standAt(900, 900),
  // The floor, drawn as a polygon: characters stay inside and walk around the crate.
  ground: at.groundWalk([[60, 780], [1860, 780], [1860, 1040], [60, 1040]], [[[330, 780], [690, 780], [690, 850], [330, 850]]]),
  depthScale: at.depthScaleRows({ by: 780, px: 360 }, { by: 1040, px: 470 }),
  walls: [], interactions: [],
  overlays: [{ id: "door-open", image: ART + "door-open.svg", when: cond.flag("door.open") }],
  hotspots: [
    {
      id: "crate", label: "crate", ...at.boxOver(360, 620, 660, 830, 830), approach: at.standAt(520, 890), approachFacing: "north",
      verbs: {
        use: [{ when: cond.not(cond.flag("key.found")), do: [act.setFlag("key.found"), act.giveItem("key"), act.say("hall.crate.use")] }, otherwise(act.say("hall.crate.empty"))],
        look: [otherwise(act.say("hall.crate.look"))],
      },
    },
    {
      id: "door", label: "door", ...at.boxOver(1320, 300, 1600, 780, 785), approach: at.standAt(1460, 830), approachFacing: "north",
      verbs: {
        use: [{ when: cond.flag("door.open"), do: [act.changeScene("garden", undefined, { transition: "fade" })] }, otherwise(act.say("hall.door.locked"))],
        look: [otherwise(act.say("hall.door.look"))],
      },
      // "Use the key on the door". `"*"` would answer for any other item.
      withItem: { use: { key: [otherwise(act.removeItem("key"), act.setFlag("door.open"), act.say("hall.door.open"))] } },
    },
  ],
};

const GARDEN: GameSceneConfig = {
  id: "garden", label: "Garden", background: ART + "garden.svg",
  playerSpawn: at.standAt(300, 900),
  ground: at.groundWalk([[60, 760], [1860, 760], [1860, 1040], [60, 1040]]),
  depthScale: at.depthScaleRows({ by: 760, px: 340 }, { by: 1040, px: 470 }),
  walls: [], interactions: [],
  hotspots: [{
    id: "fountain", label: "fountain", ...at.boxOver(1060, 440, 1500, 800, 800), approach: at.standAt(1020, 860), approachFacing: "east",
    verbs: {
      // Branches: the first one whose `when` holds is the one that runs.
      look: [{ when: cond.flag("game.over"), do: [act.say("garden.fountain.again")] }, otherwise(act.say("garden.fountain.look"), act.setFlag("game.over"), act.say("garden.end"))],
    },
  }],
};

export const FIRST_SCENE = HALL.id;
export const CONTENT: GameContent = { scenes: [HALL, GARDEN], items: [KEY], verbs: VERBS, dialogKeys: new Set(Object.keys(TEXTS)) };
