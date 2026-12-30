// The whole game as plain data: rooms, people, things to touch, what happens. No React here, so the test can play it.
import {
  act, cond, dialogue, otherwise, sceneAuthoring, type Branch, type GameContent, type GameItemConfig, type GameSceneConfig, type GameSceneNpc, type GameVerb, type SceneOverlay,
} from "@pointclick-engine/engine-core";
import { TEXTS } from "./texts";

/** Every position below is in pixels of the 1920x1080 backgrounds: `standAt` is where feet go, `boxOver` a clickable box. */
const at = sceneAuthoring();
/** `public/art`, wherever the game is hosted. */
export const ART = `${import.meta.env.BASE_URL}art/`;

/** How tall Nara is at the back and at the front of the rooms, and the others compared with her. */
const heights = (ratio = 1) => at.depthScaleRows({ by: 700, px: 352 * ratio }, { by: 1020, px: 432 * ratio }, 448 * ratio);
export const RATIOS = { miro: 0.97, sila: 1.06 };

const say = (key: string, who?: string): Branch[] => [otherwise(act.say(key, who))];
/** A picture over the background, at a place and a size in its pixels, while something holds. */
const layer = (id: string, image: string, [x, y, w, h]: [number, number, number, number], when: SceneOverlay["when"]): SceneOverlay =>
  ({ id, image: ART + image, rect: [x / 1920, y / 1080, w / 1920, h / 1080], when });
const is = cond.flag, not = (flag: string) => cond.not(cond.flag(flag));
/** Bending down to pick something up: the clip `take` of Nara. */
const take = act.animate("player", "take", { wait: true });

/** Your own verbs. With several on a thing, a click asks which one; with only one, it is done. `fallback` answers when nothing else does. */
const VERBS: GameVerb[] = [{ id: "use", fallback: say("cant.use") }, { id: "look", fallback: say("cant.look") }, { id: "talk", fallback: say("cant.talk") }];

const item = (id: string, more: Partial<GameItemConfig> = {}): GameItemConfig =>
  ({ id, name: id, spriteUrl: `${ART}items/${id}.webp`, interactionRules: {}, defaultRule: { outcome: "return" }, verbs: { look: say(`${id}.look`) }, ...more });
const ITEMS: GameItemConfig[] = [
  item("letter"),
  item("cord", { combine: { magnet: [otherwise(act.removeItem("cord"), act.removeItem("magnet"), act.giveItem("magnetic-line"), act.say("magnetic-line.made"))] } }),
  item("magnet"), item("magnetic-line"), item("key"), item("crank"), item("oil-can"), item("receipt"),
];

/** Where one arrives from the next room, in front of its door. */
const ARRIVE = { courtyard: at.standAt(1510, 790), workshopFromCourtyard: at.standAt(470, 850), workshopFromTerrace: at.standAt(1620, 860), terrace: at.standAt(600, 920) };
const go = (scene: string, to: [number, number, number]) => ({ use: [otherwise(act.changeScene(scene, to, { transition: "fade" }))] });

// ── Miro ──
const ASK_MIRO = [
  dialogue.choice("ask.lantern", { once: true, next: "lantern" }),
  dialogue.choice("ask.key", { when: cond.all(is("miro.lantern"), not("key.found")), next: "key" }),
  dialogue.choice("ask.reach", { when: cond.all(is("miro.key"), not("key.found")), next: "reach" }),
  dialogue.choice("ask.weight", { once: true, next: "weight" }),
  dialogue.choice("bye.miro"),
];
const miroTalk = dialogue.define("miro", "hello",
  dialogue.node("hello", { speaker: "miro", line: "miro.hello", choices: ASK_MIRO }),
  dialogue.node("lantern", { speaker: "miro", line: "miro.lantern.1", do: [act.setFlag("miro.lantern")], next: "lantern.2" }),
  dialogue.node("lantern.2", { speaker: "miro", line: "miro.lantern.2", next: "more" }),
  dialogue.node("key", { speaker: "miro", line: "miro.key.1", do: [act.setFlag("miro.key")], next: "key.2" }),
  dialogue.node("key.2", { speaker: "miro", line: "miro.key.2", next: "more" }),
  dialogue.node("reach", { speaker: "miro", line: "miro.reach.1", do: [act.setFlag("miro.magnet")], next: "reach.2" }),
  dialogue.node("reach.2", { speaker: "miro", line: "miro.reach.2", next: "more" }),
  dialogue.node("weight", { speaker: "miro", line: "miro.weight", next: "more" }),
  dialogue.node("more", { speaker: "miro", line: "miro.again", choices: ASK_MIRO }),
);
const MIRO: GameSceneNpc = {
  id: "miro", name: "miro", characterId: "miro", position: at.standAt(1010, 790), clickBox: at.npcClickBox(heights(RATIOS.miro), at.standAt(1010, 790)), facing: "south",
  hasCollision: true, approach: at.standAt(800, 850), approachFacing: "east", dialogueId: "miro",
  verbs: { look: say("miro.look") }, withItem: { use: { "*": say("miro.item", "miro") } },
};

// ── Sila ──
const ASK_SILA = [
  dialogue.choice("ask.mend", { when: not("sila.mend"), next: "mend" }),
  dialogue.choice("ask.order", { when: cond.all(is("sila.mend"), not("beacon.lit")), next: "order" }),
  dialogue.choice("ask.valley", { once: true, next: "valley" }),
  dialogue.choice("bye.sila"),
];
const silaTalk = dialogue.define("sila", "hello",
  dialogue.node("hello", { speaker: "sila", line: "sila.hello", choices: ASK_SILA }),
  dialogue.node("mend", { speaker: "sila", line: "sila.mend", do: [act.setFlag("sila.mend")], next: "more" }),
  dialogue.node("order", { speaker: "sila", line: "sila.order", next: "more" }),
  dialogue.node("valley", { speaker: "sila", line: "sila.valley", next: "more" }),
  dialogue.node("more", { speaker: "sila", line: "sila.again", choices: ASK_SILA }),
);
const SILA: GameSceneNpc = {
  id: "sila", name: "sila", characterId: "sila", position: at.standAt(850, 800), clickBox: at.npcClickBox(heights(RATIOS.sila), at.standAt(850, 800)), facing: "south",
  hasCollision: true, approach: at.standAt(660, 860), approachFacing: "east",
  verbs: { talk: [{ when: is("beacon.lit"), do: [act.say("sila.lit", "sila")] }, otherwise(act.startDialogue("sila"))], look: say("sila.look") },
  withItem: { use: { "*": say("sila.item", "sila") } },
};

/** What the last script tells the page, which shows the end. */
export const THE_END = "the-end";

const COURTYARD: GameSceneConfig = {
  id: "courtyard", label: "courtyard", background: `${ART}room-1.webp`,
  playerSpawn: at.standAt(1080, 920),
  // The floor, drawn as a polygon: nobody leaves it. A second list would be holes in it (a table, a well).
  ground: at.groundWalk([[210, 745], [600, 700], [1400, 700], [1730, 750], [1770, 1020], [220, 1020]]),
  depthScale: heights(), walls: [],
  // The first branch that holds is the one that runs: this one, only the first time.
  onEnter: [{ when: not("started"), do: [act.setFlag("started"), act.giveItem("letter"), act.say("start.1"), act.say("start.2")] }],
  overlays: [layer("cord", "props/cord.webp", [368, 415, 80, 67], not("cord.taken")), layer("key", "props/key.webp", [838, 740, 60, 30], not("key.found"))],
  hotspots: [
    {
      id: "hook", label: "hook", ...at.boxOver(340, 365, 475, 500, 700), approach: at.standAt(430, 800), approachFacing: "north",
      verbs: {
        use: [{ when: not("cord.taken"), do: [take, act.setFlag("cord.taken"), act.giveItem("cord"), act.say("hook.take")] }, otherwise(act.say("hook.empty"))],
        look: [{ when: not("cord.taken"), do: [act.say("hook.look")] }, otherwise(act.say("hook.empty"))],
      },
    },
    { id: "sacks", label: "sacks", ...at.boxOver(170, 505, 435, 690, 690), approach: at.standAt(330, 800), approachFacing: "north", verbs: { look: say("sacks.look") } },
    {
      id: "drain", label: "drain", ...at.boxOver(745, 725, 1000, 795, 795), approach: at.standAt(900, 880), approachFacing: "north",
      verbs: {
        use: [{ when: not("key.found"), do: [act.say("drain.use")] }, otherwise(act.say("drain.empty"))],
        look: [{ when: not("key.found"), do: [act.say("drain.look")] }, otherwise(act.say("drain.empty"))],
      },
      // "Use the cord on the drain". `"*"` would answer for any other item.
      withItem: {
        use: {
          cord: say("drain.cord"), magnet: say("drain.magnet"),
          "magnetic-line": [otherwise(take, act.setFlag("key.found"), act.removeItem("magnetic-line"), act.giveItem("key"), act.say("drain.got"))],
        },
      },
    },
    { id: "to-workshop", label: "workshop", ...at.boxOver(1405, 280, 1640, 690, 700), approach: at.standAt(1510, 780), approachFacing: "north", cursor: "exit", verbs: go("workshop", ARRIVE.workshopFromCourtyard) },
  ],
};

const WORKSHOP: GameSceneConfig = {
  id: "workshop", label: "workshop", background: `${ART}room-2.webp`,
  playerSpawn: ARRIVE.workshopFromCourtyard,
  ground: at.groundWalk([[210, 760], [1710, 760], [1790, 1020], [160, 1020]]),
  depthScale: heights(), walls: [],
  overlays: [
    layer("locker-open", "overlays/locker-open.webp", [1085, 245, 445, 490], is("locker.open")),
    layer("crank", "props/crank.webp", [1256, 408, 104, 70], cond.all(is("locker.open"), not("tools.taken"))),
    layer("oil-can", "props/oil-can.webp", [1264, 566, 92, 85], cond.all(is("locker.open"), not("tools.taken"))),
    layer("magnet", "props/magnet.webp", [720, 484, 62, 62], not("magnet.taken")),
  ],
  hotspots: [
    { id: "to-courtyard", label: "courtyard", ...at.boxOver(310, 290, 550, 710, 750), approach: at.standAt(470, 840), approachFacing: "north", cursor: "exit", verbs: go("courtyard", ARRIVE.courtyard) },
    {
      id: "bench", label: "bench", ...at.boxOver(580, 470, 900, 720, 750), approach: at.standAt(760, 850), approachFacing: "north",
      verbs: {
        use: [
          { when: is("magnet.taken"), do: [act.say("bench.look")] },
          { when: is("miro.magnet"), do: [take, act.setFlag("magnet.taken"), act.giveItem("magnet"), act.say("bench.take")] },
          otherwise(act.say("bench.not-mine")),
        ],
        look: [{ when: not("magnet.taken"), do: [act.say("bench.magnet")] }, otherwise(act.say("bench.look"))],
      },
    },
    { id: "pigeonholes", label: "pigeonholes", ...at.boxOver(620, 320, 1090, 465, 750), approach: at.standAt(760, 850), approachFacing: "north", verbs: { look: say("pigeonholes.look") } },
    {
      id: "locker", label: "locker", ...at.boxOver(1150, 250, 1465, 720, 750), approach: at.standAt(1330, 850), approachFacing: "north",
      verbs: {
        use: [
          { when: is("tools.taken"), do: [act.say("locker.empty")] },
          { when: is("locker.open"), do: [take, act.setFlag("tools.taken"), act.giveItem("crank"), act.giveItem("oil-can"), act.say("locker.take")] },
          otherwise(act.say("locker.locked")),
        ],
        look: [{ when: is("locker.open"), do: [act.say("locker.look.open")] }, otherwise(act.say("locker.look"))],
      },
      withItem: { use: { key: [otherwise(act.removeItem("key"), act.setFlag("locker.open"), act.say("locker.open"))] } },
    },
    { id: "to-terrace", label: "terrace", ...at.boxOver(1500, 100, 1840, 760, 760), approach: at.standAt(1640, 850), approachFacing: "north", cursor: "exit", verbs: go("terrace", ARRIVE.terrace) },
  ],
  npcs: [MIRO],
};

const TERRACE: GameSceneConfig = {
  id: "terrace", label: "terrace", background: `${ART}room-3.webp`,
  playerSpawn: ARRIVE.terrace,
  ground: at.groundWalk([[540, 760], [1710, 770], [1780, 1020], [200, 1020], [200, 860], [540, 860]]),
  depthScale: heights(), walls: [],
  overlays: [
    layer("beacon-lit", "overlays/beacon-lit.webp", [1080, 265, 260, 470], is("beacon.lit")),
    layer("dispatch-open", "overlays/dispatch-open.webp", [1475, 360, 245, 240], is("letter.sent")),
    layer("valley-reply", "overlays/valley-reply.webp", [810, 345, 65, 75], is("valley.reply")),
  ],
  hotspots: [
    { id: "to-workshop", label: "workshop", ...at.boxOver(180, 550, 530, 800, 860), approach: at.standAt(570, 910), approachFacing: "west", cursor: "exit", verbs: go("workshop", ARRIVE.workshopFromTerrace) },
    { id: "valley", label: "valley", ...at.boxOver(780, 330, 920, 420, 700), approach: at.standAt(1010, 860), approachFacing: "north", verbs: { look: say("valley.look") } },
    {
      id: "beacon", label: "beacon", ...at.boxOver(1090, 270, 1340, 735, 760), approach: at.standAt(1210, 870), approachFacing: "north",
      verbs: {
        use: [{ when: is("beacon.lit"), do: [act.say("beacon.look.lit")] }, otherwise(act.say("beacon.use"))],
        look: [{ when: is("beacon.lit"), do: [act.say("beacon.look.lit")] }, { when: is("beacon.oiled"), do: [act.say("beacon.look.oiled")] }, otherwise(act.say("beacon.look"))],
      },
      withItem: {
        use: {
          "oil-can": [otherwise(act.removeItem("oil-can"), act.setFlag("beacon.oiled"), act.say("beacon.oiled"))],
          crank: [{ when: is("beacon.oiled"), do: [act.removeItem("crank"), act.setFlag("beacon.lit"), act.say("beacon.lit")] }, otherwise(act.say("beacon.stuck"))],
        },
      },
    },
    {
      id: "dispatch", label: "dispatch", ...at.boxOver(1475, 360, 1720, 745, 770), approach: at.standAt(1590, 870), approachFacing: "north",
      verbs: { use: say("dispatch.use"), look: say("dispatch.look") },
      withItem: {
        use: {
          letter: [
            {
              when: is("beacon.lit"),
              do: [
                act.removeItem("letter"), act.setFlag("letter.sent"), act.say("dispatch.send"), act.wait(1200),
                // The camera goes to what matters: on a phone, the valley may be out of the picture.
                act.lookAt([840 / 1920, 380 / 1080], { ms: 1400 }), act.setFlag("valley.reply"), act.wait(900), act.say("end.1", "sila"),
                act.giveItem("receipt"), act.say("end.2", "sila"), act.emit(THE_END),
              ],
            },
            otherwise(act.say("dispatch.dark")),
          ],
        },
      },
    },
  ],
  npcs: [SILA],
};

export const FIRST_SCENE = COURTYARD.id;
export const CONTENT: GameContent = {
  scenes: [COURTYARD, WORKSHOP, TERRACE], items: ITEMS, verbs: VERBS, dialogues: [miroTalk, silaTalk], dialogKeys: new Set(Object.keys(TEXTS)),
};
