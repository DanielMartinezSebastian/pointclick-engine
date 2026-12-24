// Guiones 39, 4107–4109, 4112–4113: subida inicial, conversación, vigilancia y huida.
import { act, cond, DEFAULT_SCENE_CAMERA, sceneAuthoring, type Action, type GameSceneNpc } from "@pointclick-engine/engine-core";
import rooms from "./rooms.json";
import { GUARD_HEIGHTS } from "./visuals";
import { JOEY_BOARD, OPENING_DEATH, S0_HIGH, S1 } from "./ids";
import { STAIRS_SHOT } from "./music";

const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] }, groundHalfWidth: DEFAULT_SCENE_CAMERA.viewHeight * 1600 / 1152 / 2 });
const at = (x: number, y: number) => kit.standAt(x * 5, y * 6);
const ground = (room: keyof typeof rooms.rooms) => kit.groundWalk(rooms.rooms[room].walk.outline.map(([x, y]): [number, number] => [x! * 5, y! * 6]));
const line = (speaker: string, id: number) => act.say(`t.${id}`, speaker);
const move = (id: string, x: number, y: number) => act.npcWalkTo(id, at(x, y), { wait: true });
const animation = (id: string, name: string) => act.animate(id, name, { wait: true });
const initial = cond.all(cond.not(cond.flag("opening.guardWatching")), cond.not(cond.flag("opening.guardGone")));
const watching = cond.all(cond.flag("opening.guardWatching"), cond.not(cond.flag("opening.guardGone")), cond.not(cond.flag("opening.shot")));
const npc = (id: string, characterId: string, x: number, y: number, room: keyof typeof rooms.rooms, name: number, facing: "west" | "east"): GameSceneNpc => ({
  id, characterId, name: `t.${name}`, position: at(x, y), facing,
  navigationGround: ground(room), navigationPadding: 0, moveSpeed: 2.1, height: kit.spriteHeight(GUARD_HEIGHTS[characterId === "watchman" ? "guard" : characterId]! * 6),
  hasCollision: false, castShadow: false, receivesLight: false,
});
export const factoryGuards = (): GameSceneNpc[] => [
  { ...npc("guard", "guard", 30, 152, "s0-low", 16, "east"), visibleWhen: initial },
  { ...npc("jobsworth", "jobsworth", 288, 144, "s0-low", 4, "west"), visibleWhen: cond.not(cond.flag("opening.jobsGone")) },
  { ...npc("watchman", "watchman", 152, 152, "s0-low", 16, "east"), visibleWhen: watching },
  { ...npc("pursuer", "full_guard", 160, 96, "s0-high", 16, "east"), visibleWhen: cond.flag("opening.chase") },
];
export const ledgeGuard = (): GameSceneNpc[] => [
  { ...npc("pursuer", "full_guard", 48, 112, "s1", 16, "east"), visibleWhen: cond.flag("opening.chase") },
];

export const GUARD_CONVERSATION: Action[] = [
  line("jobsworth", 4296), line("guard", 4297), line("guard", 4298), line("jobsworth", 4299),
  line("guard", 4300), line("guard", 4301), line("guard", 4302), line("jobsworth", 4303),
  line("guard", 4304), line("guard", 4305), line("jobsworth", 4306), line("guard", 4307),
  line("guard", 4308), line("jobsworth", 4309),
];
export const OPENING_ARRIVAL: Action[] = [
  act.setFlag("opening.started"), act.giveItem(JOEY_BOARD), act.lockInput(true),
  act.walkTo(at(64, 184)), act.setFlag("opening.stairs"), animation("stairs-animation", "up"),
  act.setFlag("opening.stairs", false), act.changeScene(S0_HIGH, at(56, 80)),
  act.face("north"), animation("player", "crouch"), act.setFlag("opening.crouched"), act.wait(6000), move("guard", 48, 152), animation("small_door", "close"), act.setFlag("opening.smallDoorClosed"),
  move("guard", 152, 152), move("jobsworth", 176, 152), ...GUARD_CONVERSATION,
  move("jobsworth", 264, 160), act.setFlag("opening.jobsGone"), act.setFlag("opening.guardWatching"),
  line("player", 4362), line("player", 4377), line("player", 4379), animation("player", "uncrouch"), act.setFlag("opening.crouched", false), act.face("south"),
  line("player", 4398), line("player", 4401), act.lockInput(false),
];

/** La puerta abierta provoca la persecución; Foster se esconde en la cornisa y el vigilante cree que ha saltado. */
export const GUARD_ESCAPE: Action[] = [
  act.lockInput(true), animation("player", "get_bar_out"), animation("player", "use_bar"), act.playSfx("/assets/demos/bass-opening/sfx/section-1-3.wav"), animation("door", "open"), act.setFlag("door.open"),
  line("watchman", 4310), line("watchman", 4311), animation("player", "use_bar2"), animation("player", "put_bar"), move("watchman", 64, 184),
  act.setFlag("opening.guardGone"), act.setFlag("opening.staged"), act.changeScene(S1, at(112, 112)),
  animation("foster_escape", "lean"), act.setFlag("opening.chase"),
  // Corte a la pasarela: el vigilante sale por la puerta detrás de Foster.
  act.changeScene(S0_HIGH, at(264, 96)), move("pursuer", 248, 96), animation("pursuer", "kick"),
  animation("door-open", "close"), animation("pursuer", "kick2"),
  act.changeScene(S1, at(112, 112)), move("pursuer", 112, 112), animation("pursuer", "lean_out"),
  line("pursuer", 4278), line("pursuer", 4279), animation("pursuer", "lean_back"),
  move("pursuer", 72, 112), animation("r1_door", "close"), act.setFlag("door.open", false), act.setFlag("opening.chase", false),
  animation("foster_escape", "hanging"), act.walkTo(at(88, 120)), act.setFlag("opening.staged", false),
  line("player", 4178), act.setFlag("opening.escaped"), act.lockInput(false),
];

/** Bajar mientras el vigilante sigue debajo activa el disparo y la caída del guion original. */
export const GUARDED_STAIRS: Action[] = [
  act.lockInput(true), act.setFlag(STAIRS_SHOT), act.setFlag("opening.stairs"), animation("stairs-animation", "down_start"),
  act.setFlag("opening.stairs", false), act.setFlag("opening.staged"), act.setFlag("opening.shot"),
  act.animate("guard_shoot", "shoot"), act.playSfx("/assets/demos/bass-opening/sfx/section-1-12.wav"), animation("guard-laser", "laser"), animation("foster_shot", "fall"),
  act.setFlag("opening.failed"), act.emit(OPENING_DEATH, { reason: "guard-shot" }),
];
