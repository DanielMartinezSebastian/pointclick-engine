import {
  act,
  branch,
  cond,
  otherwise,
  sceneAuthoring,
  type Action,
  type Branch,
  type GameContent,
  type GameItemConfig,
  type GameRuleConfig,
  type GameSceneConfig,
  type GameSceneHotspot,
  type NpcFacing,
  type ScenePlane,
} from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

import { BASS_HOVER } from "../bass-ref";
import rooms from "./rooms.json";
import texts from "./texts.json";
import { FOSTER_HEIGHT, MINI_HEIGHT, OPENING_SPRITES } from "./visuals";
import { factoryGuards, GUARD_ESCAPE, GUARDED_STAIRS, ledgeGuard, OPENING_ARRIVAL, REOPEN_LEDGE_DOOR } from "./guards";
import { BAR, GRID_CLEARANCE, JOEY_BOARD, OPENING_END, S0_HIGH, S0_LOW, S1, S2 } from "./ids";
import { OPENING_MUSIC } from "./music";
export { BAR, JOEY_BOARD, OPENING_DEATH, OPENING_END, S0_HIGH, S0_LOW, S1, S2 } from "./ids";

// Comienzo de Beneath a Steel Sky (freeware, (C) Revolution Software Ltd): las tres primeras pantallas del juego, desde
// que Foster cae en la fábrica hasta que devuelve a Joey a la vida en un armazón de robot.
//   - rooms.json: salas normalizadas por el importador (fondo, máscaras, zona de paso, objetos con su caja de ratón,
//     su nombre y su punto de parada del juego). La pantalla 0 son dos salas con el mismo dibujo: la pasarela de arriba
//     y la planta de abajo, unidas por la escalera.
//   - texts.json: los textos en español que dicen los scripts de cada objeto.
//   - Aquí, solo la lógica: qué hace cada objeto al mirarlo o usarlo, con las frases de su script original.
// Coordenadas en píxeles nativos (320x192); los pies de Foster, (xcood − 128, ycood − 128).

const [SX, SY] = rooms.rooms.s2.scale as [number, number];
const FRAME: [number, number] = [rooms.rooms.s2.frame[0]! * SX, rooms.rooms.s2.frame[1]! * SY];
const PIXEL_ART = { frame: FRAME, scale: [SX, SY] as [number, number] };
const HALF_VIEW = (DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0]) / FRAME[1] / 2;
const { groundWalk, standAt, depthScaleRows, boxOver, floorZ } = sceneAuthoring({
  camera: { ...DEFAULT_SCENE_CAMERA, frame: FRAME },
  groundHalfWidth: HALF_VIEW,
});

type P = [number, number];
type Box = [number, number, number, number];
type RoomId = keyof typeof rooms.rooms;
type RoomObject = (typeof rooms.rooms)[RoomId]["objects"][number];
const n = ([x, y]: P): P => [Math.round(x * SX), Math.round(y * SY)];
const at = (x: number, y: number) => standAt(...n([x, y]));
const box = ([x0, y0, x1, y1]: Box, baseY: number) => {
  const [a, b] = n([x0, y0]), [c, d] = n([x1, y1]);
  return boxOver(a, b, c, d, n([0, baseY])[1]);
};
const t = (id: number) => `t.${id}`;
const say = (...ids: number[]): Action[] => ids.map((id) => act.say(t(id)));
const flat = (top: number, bottom: number, height: number) => depthScaleRows({ by: n([0, top])[1], px: height * SY }, { by: n([0, bottom])[1], px: height * SY });

// ── Escenas ───────────────────────────────────────────────────────────────────────────────────────────────────
const SCENE_OF: Record<RoomId, string> = { "s0-high": S0_HIGH, "s0-low": S0_LOW, s1: S1, s2: S2 };

const object = (room: RoomId, id: string): RoomObject => {
  const o = rooms.rooms[room].objects.find((x) => x.id === id);
  if (!o) throw new Error(`Objeto ${id} sin importar en ${room}`);
  return o;
};

interface Use {
  look?: Branch[];
  use?: Branch[];
  useItem?: Record<string, Branch[]>;
  /** Caja de ratón propia (cuando la del compact la fija el juego al ejecutarse). */
  area?: Box;
  approach?: P | [number, number, NpcFacing];
  when?: { flag?: string; notFlag?: string };
  exit?: "left" | "right" | "up" | "down";
  /** Puerta sin cursor de salida: también se cruza andando. */
  door?: boolean;
}

/**
 * Hotspot de un objeto importado: su caja de ratón y su nombre del juego, su punto de parada (y orientación) de la
 * tabla getTo, y lo que hace. Registra a la vez la zona del cursor de la interfaz de BASS.
 */
const hot = (room: RoomId, id: string, behaviour: Use): GameSceneHotspot => {
  const o = object(room, id);
  const area = behaviour.area ?? (o.box as Box);
  const sceneId = SCENE_OF[room];
  const label = o.name ? t(o.name) : `bass.opening.${id}`;
  (BASS_HOVER[sceneId] ??= []).push({ box: area, label, hotspotId: id, ...(behaviour.exit ? { exit: behaviour.exit } : {}), ...behaviour.when });
  const [ax, ay, facing] = (behaviour.approach ?? o.approach ?? null) as [number, number, NpcFacing?] | null ?? [];
  const when = behaviour.when;
  return {
    id,
    label,
    ...box(area, area[3]),
    ...(ax !== undefined && ay !== undefined ? { approach: at(ax, ay), approachExact: true, ...(facing ? { approachFacing: facing } : {}) } : {}),
    ...(behaviour.exit || behaviour.door ? { walkInto: true } : {}),
    verbs: { ...(behaviour.look ? { look: behaviour.look } : {}), ...(behaviour.use ? { use: behaviour.use } : {}) },
    ...(behaviour.useItem ? { useItem: behaviour.useItem } : {}),
    useItemDefault: [otherwise(act.animate("player", "shrug", { wait: true }))],
    ...(when ? { visibleWhen: cond.all(...[when.flag ? cond.flag(when.flag) : null, when.notFlag ? cond.not(cond.flag(when.notFlag)) : null].filter((c) => c !== null)) } : {}),
  };
};

/** Máscaras del juego (LAYER_1 por GRID_1): tapan a Foster cuando sus pies están por encima de su fila base. */
const masks = (room: RoomId): ScenePlane[] =>
  rooms.rooms[room].masks.map(({ id, file, box: [x0, y0, x1, y1], baseY }) => ({
    id,
    image: file,
    rect: [(x0 * SX) / FRAME[0], (y0 * SY) / FRAME[1], ((x1 - x0) * SX) / FRAME[0], ((y1 - y0) * SY) / FRAME[1]],
    depth: 0,
    baseZ: floorZ(baseY! * SY),
    receivesLight: false,
  }));

/** Escena a partir de la sala normalizada: fondo, máscaras, zona de paso y lo que se le añada. */
const roomScene = (room: RoomId, rest: Partial<GameSceneConfig> & Pick<GameSceneConfig, "playerSpawn" | "hotspots">): GameSceneConfig => {
  const r = rooms.rooms[room];
  const ys = r.walk.outline.map(([, y]) => y!);
  const ground = groundWalk(r.walk.outline.map(([x, y]): P => n([x!, y!])));
  return {
    id: SCENE_OF[room],
    label: `bass.opening.scene.${room}`,
    background: r.background,
    music: OPENING_MUSIC,
    ground: { ...ground, walkable: { ...ground.walkable, clearance: GRID_CLEARANCE } },
    depthScale: flat(Math.min(...ys), Math.max(...ys), room === "s0-low" ? MINI_HEIGHT : FOSTER_HEIGHT),
    pixelArt: PIXEL_ART,
    // Como la lista de ratón del juego: entre cajas solapadas (ascensor y agujero) gana la primera, la del cursor.
    hotspotPick: "listOrder",
    walls: [],
    interactions: [],
    planes: masks(room),
    sprites: OPENING_SPRITES[room],
    ...rest,
  };
};

/** Cambiar de sala: aparecer en `spawn` y entrar andando hasta `walkIn`, como hacen los scripts de cada puerta. */
const goTo = (scene: string, spawn: P, walkIn?: P): Action[] =>
  [act.changeScene(scene, at(...spawn)), ...(walkIn ? [act.walkTo(at(...walkIn), { through: true })] : [])];

const climb = (direction: "up" | "down"): Action[] => [
  act.lockInput(true), act.setFlag("opening.stairs"), act.animate("stairs-animation", direction, { wait: true }),
  act.setFlag("opening.stairs", false), ...goTo(direction === "up" ? S0_HIGH : S0_LOW, direction === "up" ? [56, 84] : [64, 184]), act.lockInput(false),
];

/** Por la puerta de incendios a la cornisa; si estaba cerrada, se abre antes (guion 4114). */
const TO_LEDGE: Action[] = [
  act.lockInput(true), act.branch(branch(cond.not(cond.flag("door.open")), act.animate("door", "open", { wait: true }), act.setFlag("door.open"))),
  act.walkTo(at(288, 96), { through: true }), ...goTo(S1, [48, 112], [88, 112]), act.lockInput(false),
];

// ── Pantalla 0, arriba: la pasarela ──────────────────────────────────────────────────────────────────────────────
const s0High = roomScene("s0-high", {
  curtainGroup: "bass-s0",
  playerSpawn: at(64, 92),
  npcs: factoryGuards(),
  hotspots: [
    hot("s0-high", "bar", {
      when: { notFlag: "bar.taken" },
      look: [otherwise(...say(4155))],
      // La secuencia de cogerla ya trae la barra dibujada: la de la sala se quita antes (guion 4110).
      use: [otherwise(act.lockInput(true), act.face("west"), act.setFlag("bar.taken"), act.animate("player", "get_bar", { wait: true }), act.animate("player", "put_bar", { wait: true }), act.giveItem(BAR), act.lockInput(false))],
    }),
    hot("s0-high", "fire_notice", { look: [otherwise(...say(4156, 4157, 4158))], use: [otherwise(...say(4156, 4157, 4158))] }),
    hot("s0-high", "door", { door: true,
      look: [otherwise(...say(4144))],
      // Cerrada hasta forzarla con la barra; abierta, lleva a la cornisa (pantalla 1).
      use: [branch(cond.any(cond.flag("opening.escaped"), cond.flag("door.open")), ...TO_LEDGE), otherwise(...say(4145, 4152))],
      useItem: { [BAR]: [branch(cond.not(cond.flag("opening.guardGone")), ...GUARD_ESCAPE), otherwise(...TO_LEDGE)] },
    }),
    hot("s0-high", "upstairs", { exit: "down",
      look: [branch(cond.not(cond.flag("opening.guardGone")), ...GUARDED_STAIRS), otherwise(...climb("down"))],
      use: [branch(cond.not(cond.flag("opening.guardGone")), ...GUARDED_STAIRS), otherwise(...climb("down"))],
    }),
  ],
});

// ── Pantalla 0, abajo: la planta de la fábrica ───────────────────────────────────────────────────────────────────
const s0Low = roomScene("s0-low", {
  curtainGroup: "bass-s0",
  playerSpawn: at(32, 152),
  npcs: factoryGuards(),
  onEnter: [branch(cond.not(cond.flag("opening.started")), ...OPENING_ARRIVAL)],
  hotspots: [
    hot("s0-low", "stairs", { exit: "up", look: [otherwise(...climb("up"))], use: [otherwise(...climb("up"))] }),
    hot("s0-low", "small_door", { look: [otherwise(...say(4518))], use: [otherwise(...say(4162))] }),
    // La prensa: su caja la fija el juego al ejecutarse; aquí, sobre la máquina del centro.
    hot("s0-low", "press", {
      area: [141, 110, 166, 126],
      look: [otherwise(...say(4159, 4160))],
      use: [otherwise(...say(4519))],
      useItem: { [JOEY_BOARD]: [otherwise(...say(4170, 4171))] },
    }),
    hot("s0-low", "load_point", { look: [otherwise(...say(4538))], use: [otherwise(...say(4541))] }),
    hot("s0-low", "right_exit0", { exit: "right", look: [otherwise(...goTo(S2, [0, 136], [40, 136]))], use: [otherwise(...goTo(S2, [0, 136], [40, 136]))] }),
  ],
});

// ── Pantalla 1: la cornisa ───────────────────────────────────────────────────────────────────────────────────────
const s1 = roomScene("s1", {
  playerSpawn: at(72, 116),
  npcs: ledgeGuard(),
  hotspots: [
    hot("s1", "fire_notice2", { look: [otherwise(...say(4156, 4157, 4158))], use: [otherwise(...say(4156, 4157, 4158))] }),
    // Se abre desde este lado: el (40, 112) de cruzarla queda ya detrás de la hoja (guion 4144).
    hot("s1", "r1_door", { exit: "left", approach: [72, 120, "west"], look: [otherwise(...say(4144))], use: [branch(cond.flag("door.open"), act.lockInput(true), act.walkTo(at(40, 112), { through: true }), ...goTo(S0_HIGH, [288, 88], [248, 88]), act.lockInput(false)), otherwise(...REOPEN_LEDGE_DOOR)] }),
    hot("s1", "ss_sign", { look: [otherwise(...say(4179, 4180))], use: [otherwise(...say(4181, 4182))] }),
  ],
});

// ── Pantalla 2: la nave del transportador ────────────────────────────────────────────────────────────────────────
const s2 = roomScene("s2", {
  playerSpawn: at(40, 136),
  hotspots: [
    hot("s2", "robot_shell", {
      look: [otherwise(...say(4194))],
      use: [otherwise(act.animate("player", "get_ticket", { wait: true }), ...say(4517))],
      // Lo que pide el juego desde el principio: la placa de Joey en un cuerpo nuevo.
      useItem: { [JOEY_BOARD]: [otherwise(act.lockInput(true), act.animate("player", "get_ticket", { wait: true }), act.removeItem(JOEY_BOARD), act.animate("robot_shell", "wake", { wait: true }), act.setFlag("joey.back"), act.lockInput(false), act.emit(OPENING_END))] },
    }),
    hot("s2", "dead_loader", {
      look: [otherwise(...say(4435, 4436))],
      use: [otherwise(...say(4437))],
      useItem: { [JOEY_BOARD]: [otherwise(...say(4457))] },
    }),
    hot("s2", "junk1", { look: [otherwise(...say(4544))], use: [otherwise(...say(4545))] }),
    hot("s2", "junk2", { look: [otherwise(...say(4523))], use: [otherwise(...say(4547))] }),
    hot("s2", "light_one", { approach: [96, 104], look: [otherwise(...say(4192, 4193))], use: [otherwise(...say(4516))] }),
    hot("s2", "panel", { look: [otherwise(...say(4540))], use: [otherwise(...say(4543))] }),
    hot("s2", "top_lift", { look: [otherwise(...say(4330))], use: [otherwise(...say(4330))] }),
    hot("s2", "hole", { look: [otherwise(...say(4428))], use: [otherwise(...say(4428))] }),
    hot("s2", "left_exit_rm2", { exit: "left", look: [otherwise(...goTo(S0_LOW, [280, 144], [248, 152]))], use: [otherwise(...goTo(S0_LOW, [280, 144], [248, 152]))] }),
    // La salida derecha lleva a la pantalla 4, fuera de la prueba: antes, lo primero es Joey.
    hot("s2", "right_exit_rm2", { exit: "right", look: [otherwise(...say(4401))], use: [otherwise(...say(4401))] }),
  ],
});

const item = (id: string, nameText: number): GameItemConfig => ({
  id, name: t(nameText), spriteUrl: `/assets/demos/bass-ref/menu/${id}.png`, interactionRules: {}, defaultRule: { outcome: "return" },
});

export const OPENING_START = S0_LOW;
export const OPENING_CONTENT: GameContent = {
  scenes: [s0Low, s0High, s1, s2],
  items: [item(JOEY_BOARD, 6), item(BAR, 5)],
  dialogues: [],
};

const r = (key: string, text: string): GameRuleConfig => ({ key, phrases: [text] });
export const OPENING_RULES: GameRuleConfig[] = [
  ...Object.entries(texts as Record<string, string>).map(([id, text]) => r(t(Number(id)), text)),
  r("bass.opening.scene.s0-high", "Pasarela de la fábrica"),
  r("bass.opening.scene.s0-low", "Planta de la fábrica"),
  r("bass.opening.scene.s1", "Cornisa"),
  r("bass.opening.scene.s2", "Nave del transportador"),
];
