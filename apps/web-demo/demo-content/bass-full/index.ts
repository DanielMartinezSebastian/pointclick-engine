import { act, branch, cond, otherwise, sceneAuthoring, DEFAULT_SCENE_CAMERA, type GameContent, type GameSceneNpc } from "@pointclick-engine/engine-core";
import { BAR, JOEY_BOARD, OPENING_CONTENT, OPENING_END, OPENING_RULES, OPENING_START, S2 } from "../bass-opening";
import { JOEY_BAR_ANALYSIS, JOEY_TALK, JOEY_WELCOME } from "./joey";
import texts from "./texts.json";

// Composición: el comienzo sigue siendo la misma demo; aquí se sustituye su cierre por la continuación.
const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] } });
const conveyor = OPENING_CONTENT.scenes.find((scene) => scene.id === S2)!;
const talk = [branch(cond.not(cond.flag("joey.greeted")), act.startDialogue(JOEY_WELCOME.id)), otherwise(act.startDialogue(JOEY_TALK.id))];
const joey: GameSceneNpc = {
  id: "joey", name: "bass.joey", characterId: "joey", position: kit.standAt(192 * 5, 176 * 6),
  height: kit.spriteHeight(28 * 6), facing: "west", visibleWhen: cond.flag("joey.back"),
  navigationGround: conveyor.ground, navigationPadding: 0, follow: { distance: 2.6, speed: 4.5 },
  hasCollision: false, castShadow: false, receivesLight: false,
  verbs: { look: talk, use: talk, talk },
  useItem: { [BAR]: [otherwise(...JOEY_BAR_ANALYSIS)] },
  useItemDefault: [otherwise(act.animate("player", "shrug", { wait: true }))],
};

export const BASS_FULL_START = OPENING_START;
export const BASS_FULL_CONTENT: GameContent = {
  ...OPENING_CONTENT,
  scenes: OPENING_CONTENT.scenes.map((scene) => scene.id !== S2 ? scene : {
    ...scene, npcs: [...(scene.npcs ?? []), joey],
    hotspots: scene.hotspots?.map((hotspot) => hotspot.id !== "robot_shell" ? hotspot : {
      ...hotspot, visibleWhen: cond.not(cond.flag("joey.back")),
      useItem: { ...hotspot.useItem, [JOEY_BOARD]: hotspot.useItem![JOEY_BOARD]!.map((branch) => ({
        ...branch, do: branch.do.filter((action) => !("emit" in action && action.emit === OPENING_END)),
      })) },
    }),
  }),
  dialogues: [...OPENING_CONTENT.dialogues!, JOEY_WELCOME, JOEY_TALK],
};
const importedKeys = new Set(Object.keys(texts).map((id) => `t.${id}`));
export const BASS_FULL_RULES = [
  ...OPENING_RULES.filter((rule) => !importedKeys.has(rule.key)),
  ...Object.entries(texts).map(([id, text]) => ({ key: `t.${id}`, phrases: [text] })),
  { key: "bass.joey", phrases: ["Joey"] },
];
