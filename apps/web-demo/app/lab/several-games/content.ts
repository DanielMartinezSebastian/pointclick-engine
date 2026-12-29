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
  { name: "El pueblo", start: "town", config: game({ id: "town", label: "Pueblo", background: "/assets/background/town.jpg" }, [[400, 760], [1200, 700], [1800, 800], [1800, 1060], [400, 1060]], [992, 900], [1118, 300, 1236, 575]), texts: { ...TEXTS, thing: "Carteles", who: "Los carteles del pueblo." } },
  { name: "La mazmorra", start: "dungeon", config: game({ id: "dungeon", label: "Mazmorra", background: "/assets/background/mazmorra.jpg" }, [[620, 760], [760, 720], [1480, 720], [1560, 900], [1560, 1060], [500, 1060]], [960, 880], [900, 200, 1080, 420]), texts: { ...TEXTS, thing: "Luz", who: "La luz de la mazmorra." } },
];
