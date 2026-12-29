// The Rubber Duck Incident: a whole game, for the front page of the documentation.
import { act, cond, otherwise, sceneAuthoring, type GameContent, type GameSceneHotspot } from "@pointclick-engine/engine-core";

const at = sceneAuthoring(), ART = "/assets/docs/";

export const TEXTS: Record<string, string> = {
  "duck": "Rubber duck", "computer": "Computer", "coffee": "Coffee machine", "window": "Window",
  "computer.look": "It says there is an error. It does not say where. Classic.",
  "computer.stuck": "I have read this function eleven times. Maybe if I explained it to somebody...",
  "computer.fixed": "All green. Better not touch anything.",
  "duck.take": "Come here, you. We have a situation.",
  "duck.look": "It listens. It never judges. It floats.",
  "duck.explain": "So, first it reads the list. Then it sorts the list, which is... empty. Oh.",
  "duck.done": "OH. Thank you, duck.",
  "end": "Shipped, at three in the morning, on a Friday. What could go wrong?",
  "coffee.first": "Lovely.",
  "coffee.more": "One more, for the road.",
  "coffee.enough": "I can hear colours now.",
  "window.look": "Somewhere out there, people are asleep.",
};

const hotspots: GameSceneHotspot[] = [
  {
    id: "duck", label: "duck", ...at.boxOver(850, 230, 960, 335, 780), approach: at.standAt(900, 860), approachFacing: "north",
    visibleWhen: cond.not(cond.flag("duck.taken")),
    verbs: { use: [otherwise(act.setFlag("duck.taken"), act.giveItem("duck"), act.say("duck.take"))] },
  },
  {
    id: "computer", label: "computer", ...at.boxOver(1250, 310, 1650, 600, 780), approach: at.standAt(1400, 880), approachFacing: "north",
    verbs: {
      use: [
        { when: cond.flag("bug.fixed"), do: [act.say("computer.fixed")] },
        { when: cond.flag("computer.seen"), do: [act.say("computer.stuck")] },
        otherwise(act.setFlag("computer.seen"), act.say("computer.look"), act.say("computer.stuck")),
      ],
    },
    // The puzzle, all of it: use the duck on the computer.
    withItem: { use: { duck: [
      { when: cond.flag("bug.fixed"), do: [act.say("computer.fixed")] },
      otherwise(act.say("duck.explain"), act.wait(500), act.setFlag("bug.fixed"), act.say("duck.done"), act.say("end")),
    ] } },
  },
  {
    id: "coffee", label: "coffee", ...at.boxOver(640, 400, 870, 780, 780), approach: at.standAt(760, 860), approachFacing: "north",
    verbs: { use: [
      { when: cond.flag("coffees", { gte: 2 }), do: [act.say("coffee.enough")] },
      { when: cond.flag("coffees", { gte: 1 }), do: [act.addFlag("coffees"), act.say("coffee.more")] },
      otherwise(act.addFlag("coffees"), act.say("coffee.first")),
    ] },
  },
  { id: "window", label: "window", ...at.boxOver(120, 120, 580, 540, 780), approach: at.standAt(360, 860), approachFacing: "north", verbs: { use: [otherwise(act.say("window.look"))] } },
];

export const FIRST_SCENE = "office";
export const CONTENT: GameContent = {
  dialogKeys: new Set(Object.keys(TEXTS)),
  items: [{ id: "duck", name: "Rubber duck", spriteUrl: `${ART}duck.svg`, interactionRules: {}, defaultRule: { outcome: "return" }, verbs: { look: [otherwise(act.say("duck.look"))] } }],
  scenes: [{
    id: FIRST_SCENE, label: "The office, 3 a.m.", background: `${ART}office.svg`, playerSpawn: at.standAt(480, 920),
    ground: at.groundWalk([[60, 800], [1860, 800], [1860, 1050], [60, 1050]]), depthScale: at.depthScaleRows({ by: 800, px: 400 }, { by: 1050, px: 520 }),
    walls: [], interactions: [], hotspots,
    overlays: [
      { id: "duck", image: `${ART}duck-on-shelf.svg`, when: cond.not(cond.flag("duck.taken")) },
      { id: "green", image: `${ART}all-green.svg`, when: cond.flag("bug.fixed") },
    ],
  }],
};
