import { act, cond, otherwise, type GameContent } from "@pointclick-engine/engine-core";
import { JOEY_BOARD, OPENING_CONTENT, OPENING_END, OPENING_RULES, OPENING_START, S2 } from "../bass-opening";
import { companionJoey, JOEY_TALK, JOEY_WELCOME } from "./joey";
import { WORKSHOP_ITEMS, WORKSHOP_SCENE, workshopAt } from "./workshop";
import { JOBS_ITEM_DIALOGUES, JOBS_TALK } from "./jobsworth";
import { S4 } from "./ids";
import texts from "./texts.json";

// Composición: el comienzo sigue siendo la misma demo; aquí se sustituye su cierre por la continuación.
const conveyor = OPENING_CONTENT.scenes.find((scene) => scene.id === S2)!;
const enterWorkshop = [otherwise(act.changeScene(S4, workshopAt(48, 120)), act.walkTo(workshopAt(112, 120)))];

export const BASS_FULL_START = OPENING_START;
export const BASS_FULL_CONTENT: GameContent = {
  ...OPENING_CONTENT,
  items: [...OPENING_CONTENT.items!, ...WORKSHOP_ITEMS],
  scenes: [...OPENING_CONTENT.scenes.map((scene) => scene.id !== S2 ? scene : {
    ...scene, npcs: [...(scene.npcs ?? []), companionJoey(conveyor.ground)],
    hotspots: scene.hotspots?.map((hotspot) => hotspot.id === "right_exit_rm2" ? {
      ...hotspot, verbs: { look: enterWorkshop, use: enterWorkshop },
    } : hotspot.id === "dead_loader" ? {
      ...hotspot, verbs: Object.fromEntries(Object.entries(hotspot.verbs ?? {}).map(([verb, branches]) => [verb,
        branches.map((branch) => ({ ...branch, do: [act.setFlag("loader.seen"), ...branch.do] })),
      ])),
    } : hotspot.id !== "robot_shell" ? hotspot : {
      ...hotspot, visibleWhen: cond.not(cond.flag("joey.back")),
      useItem: { ...hotspot.useItem, [JOEY_BOARD]: hotspot.useItem![JOEY_BOARD]!.map((branch) => ({
        ...branch, do: branch.do.filter((action) => !("emit" in action && action.emit === OPENING_END)),
      })) },
    }),
  }), { ...WORKSHOP_SCENE, music: conveyor.music }],
  dialogues: [...OPENING_CONTENT.dialogues!, JOEY_WELCOME, JOEY_TALK, JOBS_TALK, ...JOBS_ITEM_DIALOGUES],
};
const importedKeys = new Set(Object.keys(texts).map((id) => `t.${id}`));
export const BASS_FULL_RULES = [
  ...OPENING_RULES.filter((rule) => !importedKeys.has(rule.key)),
  ...Object.entries(texts).map(([id, text]) => ({ key: `t.${id}`, phrases: [text] })),
  { key: "bass.joey", phrases: ["Joey"] },
  { key: "bass.full.workshop", phrases: ["Taller de Hobbins"] },
];
