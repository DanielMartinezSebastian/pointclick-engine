// Two tiny adventures, with the same names for flags and things on purpose: if they shared anything, it would show.
import { act, branch, cond, otherwise, sceneAuthoring, type BgPoint, type GameRuntimeConfig, type GameSceneConfig } from "@pointclick-engine/engine-core";

const at = sceneAuthoring();
const TEXTS = {
  "talk.first": "Aquí solo cuento yo.", "talk.again": "Sí, sigo aquí. Lo del otro juego no me consta.", "talk.name": "¿Quién eres?", "talk.bye": "Hasta luego.",
};
const game = (scene: Pick<GameSceneConfig, "id" | "label" | "background">, floor: BgPoint[], spot: [number, number], thing: [number, number, number, number]): GameRuntimeConfig => ({
  isolated: true,
  scenes: [{
    ...scene, playerSpawn: at.standAt(...spot), ground: at.groundWalk(floor), walls: [], interactions: [],
    hotspots: [{
      id: "thing", label: "thing", ...at.boxOver(...thing, Math.min(...floor.map(([, y]) => y)) + 20),
      verbs: { use: [branch(cond.flag("seen"), act.addFlag("times", 1), act.say("talk.again")), otherwise(act.setFlag("seen"), act.addFlag("times", 1), act.startDialogue("chat"))] },
    }],
  }],
  dialogues: [{ id: "chat", start: "hi", nodes: [{ id: "hi", line: "talk.first", choices: [{ text: "talk.name", next: "who" }, { text: "talk.bye" }] }, { id: "who", line: "who" }] }],
});

export const GAMES = [
  { name: "El pueblo", start: "town", config: game({ id: "town", label: "Pueblo", background: "/assets/site/village.jpg" }, [[60, 850], [420, 792], [1000, 768], [1285, 748], [1290, 700], [1500, 700], [1515, 748], [1660, 805], [1880, 880], [1880, 1060], [60, 1060]], [992, 900], [1046, 345, 1262, 610]), texts: { ...TEXTS, thing: "Carteles", who: "Los carteles del pueblo." } },
  { name: "La mazmorra", start: "dungeon", config: game({ id: "dungeon", label: "Mazmorra", background: "/assets/site/dungeon.jpg" }, [[330, 800], [700, 772], [1240, 772], [1580, 800], [1660, 900], [1560, 1060], [420, 1060]], [960, 900], [860, 200, 1070, 540]), texts: { ...TEXTS, thing: "Luz", who: "La luz de la mazmorra." } },
];
