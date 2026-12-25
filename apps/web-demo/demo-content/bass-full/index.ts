import { act, branch, cond, otherwise, type GameContent, type GameSceneConfig, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import { JOEY_BOARD, OPENING_CONTENT, OPENING_END, OPENING_RULES, OPENING_START, S0_HIGH, S0_LOW, S2 } from "../bass-opening";
import { companionJoey, JOEY_PARK_ZONES, JOEY_TALK, JOEY_WELCOME } from "./joey";
import { WORKSHOP_ITEMS, WORKSHOP_SCENE, workshopAt } from "./workshop";
import { JOBS_ITEM_DIALOGUES, JOBS_TALK } from "./jobsworth";
import { ALARM_ACTIVE, BULB, CARD, JOBS_AWAY, LIFT_MOVING, LOADER_ALIVE, PUTTY, S4, S6, SHADES, SPANNER } from "./ids";
import { ALARM_LIFT_USE } from "./alarm";
import { CONVEYOR_LOADERS, DESCEND, FACTORY_LOADERS } from "./machine";
import { FURNACE_SCENE_CONFIG, JOEY_AFTER_TALK, JOEY_FURNACE_TALK } from "./furnace";
import { CONVEYOR_SPRITES, FACTORY_LOADER_SPRITE } from "./machineVisuals";
import { LOBBY_DIALOGUES, LOBBY_SCENE } from "./lobby";
import { gordonWalker, POWER_DIALOGUES, POWER_SCENES } from "./power";
import { WALKWAY_DIALOGUES, WALKWAY_SCENES } from "./walkway";
import { hoverCondition, say, type HoverWhen } from "./room";
import { BASS_HOVER } from "../bass-ref";
import { ALARM_SPRITES } from "./visuals";
import { sectorMusic, STAIRS_SHOT } from "../bass-opening/music";
import texts from "./texts.json";

// Composición: el comienzo sigue siendo la misma demo; aquí se sustituye su cierre por la continuación.
const conveyor = OPENING_CONTENT.scenes.find((scene) => scene.id === S2)!;
const enterWorkshop = [otherwise(act.changeScene(S4, workshopAt(48, 120)), act.walkTo(workshopAt(112, 120)))];

const shrug = act.animate("player", "shrug", { wait: true });
/** Cambios sobre los objetos de la nave: la ampliación les añade estados y salidas que el comienzo no necesita. */
const CONVEYOR_CHANGES: Record<string, { when?: HoverWhen; change: (hotspot: GameSceneHotspot) => GameSceneHotspot }> = {
  right_exit_rm2: { change: (h) => ({ ...h, verbs: { look: enterWorkshop, use: enterWorkshop } }) },
  // Con el ascensor abajo, su sitio lo ocupa el foso.
  top_lift: { when: { notFlag: LIFT_MOVING }, change: (h) => ({ ...h, approach: workshopAt(136, 128), verbs: { ...h.verbs, use: [
    branch(cond.flag(ALARM_ACTIVE), shrug), otherwise(...ALARM_LIFT_USE),
  ] } }) },
  hole: { when: { flag: LIFT_MOVING }, change: (h) => ({ ...h, approach: workshopAt(184, 136), approachFacing: "west", verbs: {
    look: [branch(cond.flag(LIFT_MOVING), ...say(4428))], use: [branch(cond.flag(LIFT_MOVING), ...DESCEND)],
  } }) },
  dead_loader: { when: { notFlag: LOADER_ALIVE }, change: (h) => ({ ...h, verbs: {
    look: [branch(cond.flag("joey.back"), act.setFlag("loader.seen"), ...say(4437)), otherwise(act.setFlag("loader.seen"), ...say(4435, 4436))],
    use: [otherwise(act.setFlag("loader.seen"), ...say(4524))],
  }, useItem: { ...h.useItem, [SPANNER]: [otherwise(act.setFlag("loader.seen"), ...say(4459))] } }) },
  robot_shell: { when: { notFlag: "joey.back" }, change: (h) => ({ ...h, useItem: { ...h.useItem, [SPANNER]: [otherwise(...say(4521))],
    [JOEY_BOARD]: h.useItem![JOEY_BOARD]!.map((entry) => ({ ...entry, do: entry.do.filter((action) => !("emit" in action && action.emit === OPENING_END)) })) } }) },
};
// La zona del cursor sigue la misma condición que el objeto (en el comienzo estas marcas no existen: no cambia nada).
for (const [id, { when }] of Object.entries(CONVEYOR_CHANGES)) for (const hover of BASS_HOVER[S2] ?? []) if (hover.hotspotId === id) Object.assign(hover, when);
/** Sustituidos por los de la ampliación, con sus estados. */
const REPLACED_SPRITES = new Set(["top_lift", "top_lift_2"]);
const conveyorScene: GameSceneConfig = {
  ...conveyor,
  sprites: [...conveyor.sprites!.filter(({ id }) => !REPLACED_SPRITES.has(id)).map((sprite) => sprite.id === "dead_loader" ? { ...sprite, when: cond.not(cond.flag(LOADER_ALIVE)) } : sprite),
    ...CONVEYOR_SPRITES, ...ALARM_SPRITES],
  npcs: [{
    ...WORKSHOP_SCENE.npcs!.find((npc) => npc.id === "jobsworth")!, position: workshopAt(296, 120),
    navigationGround: conveyor.ground, visibleWhen: cond.flag(JOBS_AWAY), approach: undefined,
    verbs: Object.fromEntries(["look", "use", "talk"].map((verb) => [verb, [otherwise(act.say("t.4332", "jobsworth"), act.say("t.4331", "jobsworth"))]])),
  }, ...CONVEYOR_LOADERS, companionJoey(conveyor.ground, JOEY_PARK_ZONES.s2)],
  hotspots: conveyor.hotspots!.map((hotspot) => {
    const entry = CONVEYOR_CHANGES[hotspot.id];
    return entry ? { ...entry.change(hotspot), ...(entry.when ? { visibleWhen: hoverCondition(entry.when) } : {}) } : hotspot;
  }),
};
const item = (id: string, name: number) => ({ id, name: `t.${name}`, spriteUrl: `/assets/demos/bass-ref/menu/${id}.png`, interactionRules: {}, defaultRule: { outcome: "return" as const } });

/** La pista de Hobbins suena también fuera del taller mientras arregla la alarma en la nave (JOBS_ALARMED 4257). */
const SECTOR_MUSIC = sectorMusic({ shot: cond.flag(STAIRS_SHOT), hobbins: cond.flag(JOBS_AWAY) });

export const BASS_FULL_START = OPENING_START;
export const BASS_FULL_CONTENT: GameContent = {
  ...OPENING_CONTENT,
  items: [...OPENING_CONTENT.items!, ...WORKSHOP_ITEMS, item(CARD, 9), item(SHADES, 10), item(BULB, 66), item(PUTTY, 137)],
  scenes: [...OPENING_CONTENT.scenes.map((scene) => ({ ...(scene.id === S2 ? conveyorScene : scene), music: SECTOR_MUSIC })).map((scene) => scene.id === S0_LOW || scene.id === S0_HIGH ? {
    ...scene, npcs: [...(scene.npcs ?? []), ...FACTORY_LOADERS], sprites: [...(scene.sprites ?? []), FACTORY_LOADER_SPRITE],
  } : scene), WORKSHOP_SCENE, FURNACE_SCENE_CONFIG, // Gordon también cruza la pasarela camino del vestíbulo.
  ...WALKWAY_SCENES.map((scene) => scene.id === S6 ? { ...scene, npcs: [...scene.npcs!, gordonWalker(S6)] } : scene), ...POWER_SCENES, LOBBY_SCENE],
  dialogues: [...OPENING_CONTENT.dialogues!, JOEY_WELCOME, JOEY_TALK, JOEY_FURNACE_TALK, JOEY_AFTER_TALK, JOBS_TALK, ...JOBS_ITEM_DIALOGUES, ...WALKWAY_DIALOGUES, ...POWER_DIALOGUES, ...LOBBY_DIALOGUES],
};
const importedKeys = new Set(Object.keys(texts).map((id) => `t.${id}`));
export const BASS_FULL_RULES = [
  ...OPENING_RULES.filter((rule) => !importedKeys.has(rule.key)),
  ...Object.entries(texts).map(([id, text]) => ({ key: `t.${id}`, phrases: [text] })),
  { key: "bass.joey", phrases: ["Joey"] },
  { key: "bass.full.workshop", phrases: ["Taller de Hobbins"] },
  { key: "bass.full.furnace", phrases: ["Horno"] },
  { key: "bass.full.stairs", phrases: ["Pasarela"] },
  { key: "bass.full.lift", phrases: ["Ascensor"] },
  { key: "bass.full.wreck", phrases: ["Restos del helicóptero"] },
  { key: "bass.full.skorl", phrases: ["Puesto de Skorl"] },
  { key: "bass.full.power", phrases: ["Planta motriz"] },
  { key: "bass.full.lobby", phrases: ["Vestíbulo de Seguridad"] },
];
