// Escenas de la aventura "No es un bug, es una feature".
//
// Geometria hecha para cada fondo de /assets/adventure/background/ (1920x1080): las posiciones se
// escriben en pixeles del fondo y `layout.ts` las pasa a mundo con la camara fija. Suelo, muros
// (muebles y obstaculos), hotspots, NPCs, items y zonas de salida estan comprobados con capturas.
// Cada transicion deja al jugador junto a la puerta por la que entra (`spawnPosition`).
//
//   adv-room (inicial) <-> adv-town <-> adv-backlog
//                              ^
//                              +-> adv-engine <-> adv-heap
import {
  act,
  branch,
  cond,
  otherwise,
  type GameSceneConfig,
  type GameSceneNpc,
  type GameSceneTransition,
  type PlacedSceneItem,
  type SceneAtmosphere,
  type SceneLighting,
  type ScenePlane,
} from "@pointclick-engine/engine-core";

import { adventureItems } from "./items";
import { FLASHLIGHT_ITEM_ID, flashlightOnCrates } from "./flashlight";
import { GLITCH_DIALOGUE_ID, GLITCH_FREE_DIALOGUE_ID, HELIX_DIALOGUE_ID } from "./dialogues";
import {
  boxOver,
  areaSize,
  bgPolygon,
  depthScaleRows,
  floorBlock,
  floorZ,
  floorZone,
  groundWalk,
  itemAt,
  lightAt,
  npcClickBox,
  standAt,
  standOn,
} from "./layout";

export const ADVENTURE_INITIAL_SCENE_ID = "adv-room";

const BG = "/assets/adventure/background";

/** Item colocado en el suelo de una escena (`interactionId` es una etiqueta libre). */
const floorItem = (
  id: string,
  itemId: string,
  sceneId: string,
  worldPosition: [number, number, number],
): PlacedSceneItem => ({
  id,
  itemId,
  interactionId: `${id}-pickup`,
  name: `item.${itemId}`,
  spriteUrl: `/assets/adventure/items/${itemId}.png`,
  worldPosition,
  canPickup: true,
  // Sin ella el motor usa `item.<id>.pickup.allowed`, que la aventura no define.
  pickupSuccessDialogKey: `item.${itemId}.pickup`,
  sceneId,
});

/**
 * El Programador: un NPC sin verbos en un punto alto de la escena, fuera del alcance del click
 * (caja de click minima). Sus lineas llevan `speaker: "programmer"` y el bocadillo sale ahi.
 */
const programmer = (position: [number, number, number]): GameSceneNpc => ({
  id: "programmer",
  name: "npc.programmer.name",
  characterId: "programmer",
  position,
  clickBox: { halfSize: [0.05, 0.05, 0.05] },
});

/**
 * `GameSceneNpc` no tiene `useItemDefault` (solo los hotspots): para dar una respuesta propia a
 * cualquier item sin regla se rellena `useItem` con una rama de relleno por cada item restante.
 */
const npcItemRules = (
  rules: NonNullable<GameSceneNpc["useItem"]>,
  fallbackKey: string,
): NonNullable<GameSceneNpc["useItem"]> => ({
  ...Object.fromEntries(
    adventureItems
      .filter((item) => !(item.id in rules))
      .map((item) => [item.id, [otherwise(act.say(fallbackKey))]]),
  ),
  ...rules,
});

/** Zona de salida sobre el suelo; `spawnPosition` es donde aparece el jugador en el destino. */
const exit = (
  id: string,
  targetSceneId: string,
  zone: { position: [number, number, number]; halfSize: [number, number, number] },
  spawnPosition: [number, number, number],
  gate: Pick<GameSceneTransition, "when" | "blocked"> = {},
): GameSceneTransition => ({
  id,
  kind: "collision",
  targetSceneId,
  ...zone,
  spawnPosition,
  ...gate,
});

// Altura de David (px del fondo) con los pies en una fila lejana y en una cercana de cada fondo.
const ROOM_DEPTH = depthScaleRows({ by: 665, px: 420 }, { by: 1040, px: 620 });
const TOWN_DEPTH = depthScaleRows({ by: 490, px: 180 }, { by: 915, px: 215 });
const BACKLOG_DEPTH = depthScaleRows({ by: 660, px: 400 }, { by: 1040, px: 600 });
const ENGINE_DEPTH = depthScaleRows({ by: 730, px: 430 }, { by: 1060, px: 620 });
const HEAP_DEPTH = depthScaleRows({ by: 610, px: 260 }, { by: 1060, px: 440 });

// Luz de cada escena (20.04, ADR-0015): ambiente bajo para que destaquen las fuentes pintadas, con
// las capas oscura y emisiva de cada fondo. Las luces van donde el fondo pinta su fuente
// (`lightAt`: píxel del fondo y fila del suelo de su profundidad). Con calidad media se pintan 4
// por escena: ninguna escena pasa de 4.
const ROOM_LIGHTING: SceneLighting = {
  ambient: { color: "#7088b4", intensity: 0.42 },
  dark: `${BG}/bg-room-dark.jpg`,
  emissive: `${BG}/bg-room-emissive.jpg`,
  lights: [
    // La lámpara del escritorio (bombilla cálida).
    { id: "desk-lamp", kind: "point", position: lightAt(470, 410, 700), color: "#ffc77a", intensity: 0.95, radius: 6.5, profile: "bulb" },
    // El monitor con el log rojo.
    { id: "monitor", kind: "area", position: lightAt(315, 440, 700), size: areaSize(110, 100), color: "#ff4d4d", intensity: 0.55, radius: 3.5, profile: "led" },
    // La ventana del atardecer (tenue).
    { id: "window", kind: "area", position: lightAt(145, 290, 680), size: areaSize(210, 340), color: "#ffa96b", intensity: 0.4, radius: 5 },
    // La lámpara de techo del pasillo, que se ve por la puerta reparada (20.07). La ventana del
    // pasillo brilla por su máscara emisiva; con esta, la habitación sigue en 4 luces.
    {
      id: "hallway-lamp", kind: "point", position: lightAt(985, 205, 600), color: "#ffc98a", intensity: 0.8, radius: 6,
      profile: "bulb", when: cond.flag("door.fixed"),
    },
  ],
};

// Exterior al atardecer: el ambiente no tan bajo.
const TOWN_LIGHTING: SceneLighting = {
  ambient: { color: "#d7a7a6", intensity: 0.6 },
  dark: `${BG}/bg-town-dark.jpg`,
  emissive: `${BG}/bg-town-emissive.jpg`,
  lights: [
    // El farol de la casa de David, junto a la puerta.
    { id: "david-lantern", kind: "point", position: lightAt(304, 730, 915), color: "#ffb35c", intensity: 0.9, radius: 6, profile: "flame" },
    // El farol junto a la mina.
    { id: "mine-lantern", kind: "point", position: lightAt(160, 340, 490), color: "#ffb35c", intensity: 0.85, radius: 5, profile: "flame" },
    // Los tres faroles de las casas del fondo, como una sola luz de área a lo largo de la fila.
    { id: "house-lanterns", kind: "area", position: lightAt(975, 296, 440), size: areaSize(620, 40), color: "#ffb35c", intensity: 0.6, radius: 3.5, profile: "flame" },
    // El sol poniente, bajo a la derecha.
    // Ilumina el pueblo y su cielo por capas (20.18, ADR-0016).
    { id: "sunset", kind: "area", position: lightAt(1700, 200, 470), size: areaSize(500, 220), color: "#ff9a5c", intensity: 0.35, radius: 12, groups: ["background", "exterior"] },
  ],
};

const BACKLOG_LIGHTING: SceneLighting = {
  // Algo más alto que en las otras salas: el café y el cubo del suelo tienen que verse.
  ambient: { color: "#8d7db3", intensity: 0.48 },
  dark: `${BG}/bg-backlog-dark.jpg`,
  emissive: `${BG}/bg-backlog-emissive.jpg`,
  lights: [
    // La bombilla colgante, con un parpadeo marcado.
    {
      id: "hanging-bulb", kind: "point", position: lightAt(956, 135, 700), color: "#ffd28a", intensity: 1.05, radius: 10,
      profile: "bulb", profileParams: { strength: 0.85, speed: 1.4 },
    },
  ],
};

/** Con los dos errores resueltos, la pantalla de la consola pasa de rojo a verde (como la capa `engine-ok`). */
const ENGINE_OK = cond.all(cond.flag("programmer.awake"), cond.flag("leak.fixed"));
const ENGINE_LIGHTING: SceneLighting = {
  ambient: { color: "#7fa1b4", intensity: 0.42 },
  dark: `${BG}/bg-engine-dark.jpg`,
  emissive: `${BG}/bg-engine-emissive.jpg`,
  lights: [
    // Los dos apliques de la pared.
    { id: "sconce-left", kind: "point", position: lightAt(250, 185, 730), color: "#ffcf7a", intensity: 0.8, radius: 6, profile: "bulb" },
    { id: "sconce-right", kind: "point", position: lightAt(1790, 185, 730), color: "#ffcf7a", intensity: 0.8, radius: 6, profile: "bulb" },
    // La pantalla de la consola: roja con los errores, verde cuando compila. Solo una a la vez.
    {
      id: "console-errors", kind: "area", position: lightAt(955, 420, 730), size: areaSize(370, 180), color: "#ff3d3d",
      intensity: 0.65, radius: 5, profile: "led", when: cond.not(ENGINE_OK),
    },
    {
      id: "console-ok", kind: "area", position: lightAt(955, 420, 730), size: areaSize(370, 180), color: "#4dff8a",
      intensity: 0.65, radius: 5, profile: "led", when: ENGINE_OK,
    },
    // Las tuberías de datos cian del techo.
    { id: "data-pipes", kind: "area", position: lightAt(1090, 50, 730), size: areaSize(1500, 60), color: "#4ee8ff", intensity: 0.45, radius: 4, profile: "led" },
  ],
};

// Donde aparece el jugador al entrar por cada puerta.
const ARRIVE = {
  roomDoor: standAt(985, 770),
  townHouse: standAt(520, 900),
  townMine: standAt(380, 600),
  mineEntry: standAt(960, 930),
  mineBack: standAt(960, 640),
  townGate: standAt(1680, 660),
  backlogStairs: standAt(430, 870),
  engineDoor: standAt(340, 860),
  engineHatch: standAt(1330, 900),
  heapLadder: standAt(400, 750),
};

// ---------------------------------------------------------------------------------------------
// adv-room: tutorial. La puerta pintada no tiene transicion hasta que se repara (puzzle 1); al
// repararla (20.07) se abre a un pasillo: el marco y el muro son planos con hueco y linea de suelo,
// el pasillo se ve por el hueco con parallax y David lo cruza tapado por las jambas.
// ---------------------------------------------------------------------------------------------

/** La puerta de la habitación, en px del fondo: el interior del marco de bg-room-door.png y el marco. */
const ROOM_DOOR = {
  opening: { x0: 866, y0: 181, x1: 1104, y1: 646 },
  frame: { x0: 830, y0: 150, x1: 1142, y1: 648 },
};
/** Fila donde el suelo toca la pared: la línea de suelo del muro y del marco. */
const ROOM_WALL_ROW = 665;
const DOOR_OPEN = cond.flag("door.fixed");
const bgPoint = (x: number, y: number): [number, number] => [x / 1920, y / 1080];
/** El muro sobre la línea de suelo, con una muesca en el rectángulo `r` (la puerta). */
const wallWithNotch = (r: { x0: number; y0: number; x1: number }, left = 0): [number, number][] => [
  bgPoint(left, 0), bgPoint(1920, 0), bgPoint(1920, 648), bgPoint(r.x1, 648),
  bgPoint(r.x1, r.y0), bgPoint(r.x0, r.y0), bgPoint(r.x0, 648), bgPoint(left, 648),
];
// Las ventanas (20.16, ADR-0016): el exterior por capas (cielo, montañas y horizonte), cada una a
// su distancia, en el grupo "exterior". No recibe las luces de la habitación, y su emisiva blanca
// (provisional, hasta la del exterior, Q-040) le deja el brillo pintado sin el ambiente de dentro.
// Recortes: assets-src/generated/window-layers.mjs.
/**
 * Las tres capas, colocadas respecto al cristal visible de cada ventana (`top`: su borde de arriba
 * en alturas de cristal desde el borde de arriba del cristal; todas miden `OUTSIDE_HEIGHT` alturas
 * de cristal y conservan su proporción). Así la línea de pinos y tejados cae hacia el 60–65 % del
 * cristal, la cresta de las montañas justo encima y el sol y la franja naranja sobre la cresta.
 * Las montañas van en su propio grupo, con más calima: lo lejano se ve más claro.
 */
const OUTSIDE = [
  { id: "sky", image: `${BG}/bg-window-sky.jpg`, top: -0.66, group: "exterior" },
  { id: "mountains", image: `${BG}/bg-window-mountains.png`, top: -0.42, group: "exterior-far" },
  { id: "skyline", image: `${BG}/bg-window-skyline.png`, top: -0.22, group: "exterior" },
];
const OUTSIDE_HEIGHT = 1.16;
/** Proporción de las capas (bg-window-*.png, 1200x515). */
const OUTSIDE_ASPECT = 1200 / 515;
type Box = { x0: number; y0: number; x1: number; y1: number };
/** Rectángulo en px del fondo -> `rect` normalizado. */
const bgRect = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 / 1920, y0 / 1080, (x1 - x0) / 1920, (y1 - y0) / 1080];
/**
 * El exterior visto por un hueco (`mask`): las tres capas colocadas sobre el cristal `glass` (px
 * del fondo), a las profundidades `depths` (cielo, montañas, horizonte).
 */
const outsideView = (
  id: string, glass: Box, mask: [number, number][], depths: [number, number, number], extra: Partial<ScenePlane> = {},
): ScenePlane[] => OUTSIDE.map((layer, i) => {
  const h = (glass.y1 - glass.y0) * OUTSIDE_HEIGHT;
  const w = h * OUTSIDE_ASPECT;
  const cx = (glass.x0 + glass.x1) / 2;
  const y0 = glass.y0 + layer.top * (glass.y1 - glass.y0);
  return {
    id: `${id}-${layer.id}`, image: layer.image, emissive: `${BG}/bg-window-lit.png`, group: layer.group,
    rect: bgRect(cx - w / 2, y0, cx + w / 2, y0 + h), mask, depth: depths[i]!, ...extra,
  };
});
/** Hueco de la ventana del escritorio (px de bg-room); el marco de encima tapa lo que sobra. */
const ROOM_WINDOW_GLASS = { x0: 40, y0: 100, x1: 240, y1: 440 };
/** Lo que se ve de su cristal, entre el travesaño de arriba y el alféizar. */
const ROOM_WINDOW_VIEW: Box = { x0: 49, y0: 114, x1: 229, y1: 410 };
/** El cristal de la ventana del pasillo, en px del fondo (con el pasillo en reposo). */
const HALLWAY_WINDOW_VIEW: Box = { x0: 930, y0: 295, x1: 1036, y1: 405 };
/** El atardecer de fuera: casi sin calima; las montañas, más lejos, algo más desvaídas. */
const SUNSET: SceneAtmosphere[] = [
  { group: "exterior", fog: { color: "#e9a27e", density: 0.05 } },
  { group: "exterior-far", fog: { color: "#d7b8d6", density: 0.3 } },
];
// Noche y niebla del exterior, preparadas para que el owner las pruebe (/lab/exterior, C-013):
// la historia no pone estos flags. La noche no se verá hasta que el exterior tenga su emisiva
// (Q-040): con la blanca provisional, lo emisivo no se oscurece.
const EXTERIOR_NIGHT = cond.flag("exterior.night");
const EXTERIOR_FOG = cond.flag("exterior.fog");
/** La atmósfera de una escena: noche y niebla preparadas (por cada grupo de `day`) y, si no, `day`. */
const exteriorAtmosphere = (day: SceneAtmosphere[]): SceneAtmosphere[] => [
  ...day.map(({ group }): SceneAtmosphere => ({ group, when: EXTERIOR_NIGHT, night: 1, fog: { color: "#1d2440", density: 0.25 } })),
  ...day.map(({ group }): SceneAtmosphere => ({ group, when: EXTERIOR_FOG, fog: { color: "#b9c2cc", density: 0.6 } })),
  ...day,
];
/** Una capa del exterior con su emisiva provisional (ver `OUTSIDE`). */
const outsideLayer = (plane: Omit<ScenePlane, "emissive">): ScenePlane => ({ ...plane, emissive: `${BG}/bg-window-lit.png` });
const bgBox = (r: Box): [number, number][] => [bgPoint(r.x0, r.y0), bgPoint(r.x1, r.y0), bgPoint(r.x1, r.y1), bgPoint(r.x0, r.y1)];

const ROOM_PLANES: ScenePlane[] = [
  // Ventana del escritorio: el exterior detrás del cristal (el cielo casi quieto respecto a la
  // cámara, el horizonte algo más cerca) y, encima, el marco con parteluces, cortinas y planta.
  ...outsideView("room-window", ROOM_WINDOW_VIEW, [
    bgPoint(ROOM_WINDOW_GLASS.x0, ROOM_WINDOW_GLASS.y0), bgPoint(ROOM_WINDOW_GLASS.x1, ROOM_WINDOW_GLASS.y0),
    bgPoint(ROOM_WINDOW_GLASS.x1, ROOM_WINDOW_GLASS.y1), bgPoint(ROOM_WINDOW_GLASS.x0, ROOM_WINDOW_GLASS.y1),
  ], [-0.9, -0.7, -0.5]),
  { id: "room-window-frame", image: `${BG}/bg-room-window-frame.png`, rect: bgRect(0, 40, 330, 500), depth: 0 },
  // Ventana del fondo del pasillo: el mismo exterior, más lejos que la pared del fondo del pasillo
  // (-0.5) y visto por la puerta; el pasillo, con el cristal transparente, lo enmarca.
  ...outsideView("hallway-window", HALLWAY_WINDOW_VIEW, [
    bgPoint(ROOM_DOOR.opening.x0, ROOM_DOOR.opening.y0), bgPoint(ROOM_DOOR.opening.x1, ROOM_DOOR.opening.y0),
    bgPoint(ROOM_DOOR.opening.x1, ROOM_DOOR.opening.y1), bgPoint(ROOM_DOOR.opening.x0, ROOM_DOOR.opening.y1),
  ], [-0.95, -0.85, -0.75], { when: DOOR_OPEN }),
  // El pasillo (bg-room-hallway.png, con el cristal de su ventana transparente), detrás: centrado
  // en el hueco y mucho más ancho que él, con margen para el parallax. Su máscara es el hueco, fijo al muro. Con su mapa de profundidad
  // (20.15) cada píxel se desplaza según lo lejos que está: el suelo del umbral se queda pegado a la
  // puerta y la pared del fondo se mueve todo el `depth` (assets-src/generated/hallway-depth.mjs).
  {
    id: "room-hallway",
    image: `${BG}/bg-room-hallway.png`,
    emissive: `${BG}/bg-room-hallway-emissive.jpg`,
    depthMap: `${BG}/bg-room-hallway-depth.png`,
    rect: [0.238, 0.107, 0.55, 0.55],
    mask: [
      bgPoint(ROOM_DOOR.opening.x0, ROOM_DOOR.opening.y0), bgPoint(ROOM_DOOR.opening.x1, ROOM_DOOR.opening.y0),
      bgPoint(ROOM_DOOR.opening.x1, ROOM_DOOR.opening.y1), bgPoint(ROOM_DOOR.opening.x0, ROOM_DOOR.opening.y1),
    ],
    depth: -0.5,
    when: DOOR_OPEN,
  },
  // El muro (el propio fondo, sin el marco): tapa a David cuando sus pies quedan detrás de la línea.
  // Empieza a la derecha de la ventana del escritorio (20.16): si no, la taparía con la pintada.
  { id: "room-wall", mask: wallWithNotch(ROOM_DOOR.frame, 330), depth: 0, baseZ: floorZ(ROOM_WALL_ROW), when: DOOR_OPEN },
  // El marco de la puerta reparada (de la capa de antes) sin la hoja: la puerta queda abierta.
  {
    id: "room-door-frame",
    image: `${BG}/bg-room-door.png`,
    mask: wallWithNotch(ROOM_DOOR.opening),
    depth: 0,
    baseZ: floorZ(ROOM_WALL_ROW),
    when: DOOR_OPEN,
  },
];

const room: GameSceneConfig = {
  id: "adv-room",
  label: "scene.adv-room",
  background: `${BG}/bg-room.jpg`,
  planes: ROOM_PLANES,
  atmosphere: exteriorAtmosphere(SUNSET),
  camera: { follow: { x: 0.8, y: 0.3, smoothing: 0.4 } },
  overlays: [
    {
      id: "bed-empty", image: `${BG}/states/bed-empty.png`,
      rect: [1420 / 1920, 440 / 1080, 400 / 1920, 200 / 1080],
      when: cond.flag("semicolon.found"),
    },
  ],
  playerSpawn: standAt(960, 830),
  // Zona transitable fiel al dibujo (20.12): rodea el escritorio por sus patas y la cama por su
  // lateral, y sigue unos pasos por el hueco de la puerta (el muro del hueco solo existe con la
  // puerta sin reparar).
  ground: groundWalk([
    [0, 1075], [0, 915], [255, 912], [500, 772], [565, 695], [565, 662],
    [ROOM_DOOR.opening.x0 + 8, 662], [ROOM_DOOR.opening.x0 + 8, 598], [ROOM_DOOR.opening.x1 - 8, 598], [ROOM_DOOR.opening.x1 - 8, 662],
    [1440, 662], [1450, 697], [1690, 945], [1915, 945], [1915, 1075],
  ]),
  // Junto a la puerta del fondo (495 px) David mide algo menos que ella.
  depthScale: ROOM_DEPTH,
  lighting: ROOM_LIGHTING,
  music: {
    trackUrl: "/assets/audio/music/personal-room-loop.mp3",
    persistAcrossScenes: false,
    volume: 0.55,
    fadeMs: 1000,
  },
  walls: [
    // El hueco, cerrado hasta reparar la puerta.
    { ...floorBlock(ROOM_DOOR.opening.x0 - 8, 560, ROOM_DOOR.opening.x1 + 8, ROOM_WALL_ROW - 2), when: cond.not(DOOR_OPEN) },
  ],
  interactions: [],
  // Solo la primera vez: el flag, no `visited`.
  onEnter: [
    branch(
      cond.not(cond.flag("intro.done")),
      act.setFlag("intro.done"),
      act.say("intro.1", "programmer"),
      act.say("intro.2", "programmer"),
    ),
  ],
  initialItems: [{ item: floorItem("duck-beak-floor", "duck-beak", "adv-room", itemAt(720, 880)) }],
  hotspots: [
    {
      id: "computer",
      label: "hotspot.computer",
      ...boxOver(160, 365, 400, 545, 700),
      // El jugador se acerca a la esquina del escritorio antes de actuar.
      approach: standAt(640, 820),
      verbs: {
        // Tres estados: leer el log; dar el posit (tras la pista del glitch); relleno.
        look: [
          branch(cond.not(cond.flag("log.read")), act.setFlag("log.read"), act.say("computer.log")),
          branch(
            cond.all(cond.flag("hint.postit"), cond.not(cond.flag("note.given"))),
            act.setFlag("note.given"),
            act.giveItem("sticky-note"),
            act.say("computer.note"),
          ),
          otherwise(act.say("computer.idle")),
        ],
        use: [otherwise(act.say("computer.use"))],
      },
      useItem: {
        semicolon: [
          branch(cond.flag("door.fixed"), act.say("computer.alreadyFixed")),
          otherwise(
            act.removeItem("semicolon"),
            act.setFlag("door.fixed"),
            act.say("computer.fixed"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("computer.nothing"))],
    },
    {
      id: "bed",
      label: "hotspot.bed",
      ...boxOver(1430, 420, 1910, 930, 800),
      verbs: {
        look: [
          branch(cond.flag("semicolon.found"), act.say("bed.empty")),
          otherwise(
            act.setFlag("semicolon.found"),
            act.giveItem("semicolon"),
            act.say("bed.look"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("bed.nothing"))],
    },
    // La puerta pintada, mientras no está reparada: el aviso que antes daba la salida bloqueada
    // (ahora el muro del hueco no deja llegar a ella).
    {
      id: "room-door",
      label: "hotspot.room-door",
      ...boxOver(ROOM_DOOR.opening.x0, ROOM_DOOR.opening.y0, ROOM_DOOR.opening.x1, ROOM_DOOR.opening.y1, ROOM_WALL_ROW),
      visibleWhen: cond.not(DOOR_OPEN),
      verbs: {
        look: [otherwise(act.say("door.blocked"))],
        use: [otherwise(act.say("door.blocked"))],
      },
      useItemDefault: [otherwise(act.say("door.blocked"))],
    },
  ],
  npcs: [programmer([0, 4, 15])],
  transitions: [
    // Al fondo del pasillo (20.07): solo se llega con la puerta reparada (antes, el muro del hueco
    // lo cierra); el `blocked` se conserva para quien dispare la transición por su id.
    exit("room-to-town", "adv-town", floorZone(880, 600, 1090, 620), ARRIVE.townHouse, {
      when: DOOR_OPEN,
      blocked: [act.say("door.blocked")],
    }),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-town: nudo. El glitch en bucle bloquea el paso al motor (puzzles 2, 3 y 5).
// Zona transitable fiel al dibujo (20.12): el suelo empedrado, sin subirse a la casa, las rocas
// de la mina, los arbustos ni la valla. Las vallas son planos recortados del propio fondo con su
// linea de suelo, y la caja PLACEHOLDER es una pieza de cristal (Codex, /lab/foreground).
// ---------------------------------------------------------------------------------------------

/** El poste y la baranda junto a la casa, con el arbusto que tapan (px del fondo). */
const TOWN_HOUSE_FENCE = { mask: [[300, 835], [470, 835], [470, 990], [300, 1000]] as [number, number][], baseRow: 985 };
/** La valla de abajo a la derecha, con los arbustos y la roca de delante. */
const TOWN_RIGHT_FENCE = {
  mask: [
    [1520, 860], [1585, 860], [1585, 880], [1680, 830], [1735, 830], [1735, 845], [1860, 815],
    [1920, 815], [1920, 1080], [1600, 1080], [1520, 1020],
  ] as [number, number][],
  baseRow: 1000,
};

/** El cielo del pueblo (lo que town-sky-plate trae en magenta), en px del fondo. */
const TOWN_SKY: Box = { x0: 0, y0: 0, x1: 1920, y1: 470 };
const TOWN_PLANES: ScenePlane[] = [
  // El cielo por capas (20.18, ADR-0016): cielo, montañas y horizonte a todo lo ancho, con margen
  // para el parallax (el sol, a la derecha como en la pintada; la cresta hacia la fila 105 y las
  // puntas de los pinos hacia la 145, asomando sobre las casas); encima, el propio fondo con el cielo transparente (bg-town-near.png, el alfa
  // de town-sky-plate: assets-src/generated/exterior-views.mjs).
  outsideLayer({ id: "town-sky", image: `${BG}/bg-window-sky.jpg`, group: "exterior", rect: bgRect(-60, -1051, 3140, 322), mask: bgBox(TOWN_SKY), depth: -0.9 }),
  outsideLayer({ id: "town-mountains", image: `${BG}/bg-window-mountains.png`, group: "exterior-far", rect: bgRect(-60, -506, 1980, 370), mask: bgBox(TOWN_SKY), depth: -0.7 }),
  outsideLayer({ id: "town-skyline", image: `${BG}/bg-window-skyline.png`, group: "exterior", rect: bgRect(-60, -449, 1980, 427), mask: bgBox(TOWN_SKY), depth: -0.5 }),
  { id: "town-near", image: `${BG}/bg-town-near.png`, rect: bgRect(0, 0, 1920, 600), depth: 0 },
  { id: "town-house-fence", mask: bgPolygon(TOWN_HOUSE_FENCE.mask), depth: 0, baseZ: floorZ(TOWN_HOUSE_FENCE.baseRow) },
  { id: "town-right-fence", mask: bgPolygon(TOWN_RIGHT_FENCE.mask), depth: 0, baseZ: floorZ(TOWN_RIGHT_FENCE.baseRow) },
  // La caja PLACEHOLDER: una placa limpia borra la pintada (y su sombra) y encima va la caja de
  // cristal, ordenada por sus pies; su huella es el muro de `walls`.
  ...[
    [[495, 505], [576, 480], [705, 494], [705, 624], [630, 666], [495, 652]],
    [[485, 700], [556, 665], [703, 675], [628, 730]],
  ].map((mask, i): ScenePlane => ({
    id: `town-placeholder-floor-${i}`, image: `${BG}/town-placeholder-clean.jpg`, mask: bgPolygon(mask as [number, number][]), depth: -0.00001,
  })),
  {
    id: "town-placeholder", image: `${BG}/placeholder-glass.svg`,
    rect: [500 / 1920, 484 / 1080, 200 / 1920, 217 / 1080], depth: 0.00001, baseZ: floorZ(695),
  },
];

const town: GameSceneConfig = {
  id: "adv-town",
  label: "scene.adv-town",
  background: `${BG}/bg-town.jpg`,
  overlays: [
    {
      id: "mine-open", image: `${BG}/states/mine-open.png`,
      rect: [135 / 1920, 250 / 1080, 300 / 1920, 240 / 1080],
      when: cond.flag("backlog.open"),
    },
    {
      id: "gate-open", image: `${BG}/states/gate-open.png`,
      rect: [1630 / 1920, 260 / 1080, 290 / 1920, 300 / 1080],
      when: cond.flag("glitch.fixed"),
    },
  ],
  planes: TOWN_PLANES,
  atmosphere: exteriorAtmosphere(SUNSET),
  // Seguimiento suave (20.18): el cielo por capas se mueve con parallax.
  camera: { follow: { x: 0.6, y: 0.15, smoothing: 0.4 } },
  playerSpawn: standAt(760, 915),
  ground: groundWalk([
    [200, 488], [420, 488], [560, 482], [1000, 486], [1450, 492], [1650, 505], [1890, 518],
    [1890, 548], [1785, 568], [1830, 650], [1915, 662], [1915, 800], [1770, 820], [1720, 950],
    [1580, 995], [1500, 1000], [1480, 1075], [160, 1075], [160, 955], [300, 945], [350, 990],
    [470, 990], [470, 845], [330, 840], [330, 640], [300, 600], [200, 545],
  ]),
  // Referencias: la puerta de la mina (210 px, fila ~480) y la de la casa de David (255 px, fila ~915).
  depthScale: TOWN_DEPTH,
  lighting: TOWN_LIGHTING,
  music: { trackUrl: "/assets/audio/music/town-loop.mp3", volume: 0.6, fadeMs: 800 },
  walls: [
    floorBlock(505, 625, 690, 715), // la caja PLACEHOLDER (su huella)
  ],
  interactions: [],
  initialItems: [{ item: floorItem("empty-mug-floor", "empty-mug", "adv-town", itemAt(1040, 800)) }],
  hotspots: [
    {
      id: "mine-door",
      label: "hotspot.mine-door",
      ...boxOver(195, 250, 480, 475, 490),
      verbs: {
        look: [
          branch(cond.flag("backlog.open"), act.say("mine.open")),
          otherwise(act.say("mine.locked")),
        ],
        use: [
          branch(cond.flag("backlog.open"), act.say("mine.open")),
          otherwise(act.say("mine.locked")),
        ],
      },
      useItem: {
        // El posit no se consume: la mina queda abierta por flag.
        "sticky-note": [
          branch(cond.flag("backlog.open"), act.say("mine.already")),
          otherwise(act.setFlag("backlog.open"), act.say("mine.unlock")),
        ],
      },
      useItemDefault: [otherwise(act.say("mine.nothing"))],
    },
  ],
  npcs: [
    // El glitch en bucle, dando vueltas en el circulo de huellas. Se oculta al liberarlo; en su
    // lugar aparece `glitch-free`, apartado (el `speaker` debe ser el id del NPC visible).
    {
      id: "glitch",
      name: "npc.glitch.name",
      characterId: "glitch",
      position: standAt(1250, 700),
      clickBox: npcClickBox(TOWN_DEPTH, standAt(1250, 700)),
      facing: "south",
      visibleWhen: cond.not(cond.flag("glitch.fixed")),
      dialogueId: GLITCH_DIALOGUE_ID,
      verbs: { look: [otherwise(act.say("glitch.look"))] },
      useItem: npcItemRules({
        // Depuracion con pato de goma: explicarle el problema suelta la pista.
        "duck-beak": [
          branch(cond.flag("hint.postit"), act.say("glitch.duck.again", "glitch")),
          otherwise(
            act.setFlag("hint.postit"),
            act.say("glitch.duck.david"),
            act.say("glitch.duck.reveal", "glitch"),
          ),
        ],
        // Sale del bucle. El cambio de estado va DESPUES del `say`: al fijar `glitch.fixed` el
        // glitch se oculta y la frase saldria sobre David. Si se cancela el guion durante el
        // `say`, nada ha cambiado y el jugador puede repetirlo.
        break: [
          otherwise(
            act.say("glitch.freed", "glitch"),
            act.removeItem("break"),
            act.setFlag("glitch.fixed"),
          ),
        ],
      }, "glitch.nothing"),
    },
    {
      id: "glitch-free",
      name: "npc.glitch.name",
      characterId: "glitch",
      position: standAt(1110, 560),
      clickBox: npcClickBox(TOWN_DEPTH, standAt(1110, 560)),
      facing: "south",
      visibleWhen: cond.flag("glitch.fixed"),
      dialogueId: GLITCH_FREE_DIALOGUE_ID,
    },
    programmer([0, 3, 15]),
  ],
  transitions: [
    exit("town-to-room", "adv-room", floorZone(160, 960, 430, 1070), ARRIVE.roomDoor),
    exit("town-to-mine", "adv-mine", floorZone(210, 490, 410, 540), ARRIVE.mineEntry, {
      when: cond.flag("backlog.open"),
      blocked: [act.say("mine.locked")],
    }),
    exit("town-to-engine", "adv-engine", floorZone(1660, 500, 1890, 580), ARRIVE.engineDoor, {
      when: cond.flag("glitch.fixed"),
      blocked: [act.say("glitch.welcome", "glitch"), act.say("glitch.blocked.david")],
    }),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-mine (20.13): el túnel entre el pueblo y el backlog. Sin puzzles: se cruza. Las rocas de
// las esquinas de abajo son planos de primer plano que SIEMPRE tapan a David (depth positivo, sin
// baseZ; Codex, /lab/foreground?scene=mine): debajo, una placa limpia repone el suelo. Las dos
// cajas (PLACEHOLDER y la cian) son piezas de cristal con su huella, como la del pueblo.
// ---------------------------------------------------------------------------------------------

/** Las rocas pintadas en las esquinas de abajo, trazadas sobre el original (1672x941). */
const MINE_ROCKS: { id: string; side: "left" | "right"; mask: [number, number][] }[] = [
  {
    id: "mine-rocks-left", side: "left", mask: [
      [0, 795], [49, 773], [59, 774], [108, 791], [113, 798], [132, 838], [140, 838], [150, 841],
      [155, 832], [199, 823], [212, 823], [253, 838], [259, 845], [277, 865], [295, 862], [306, 863],
      [331, 877], [343, 892], [356, 889], [400, 904], [407, 911], [422, 941], [0, 941],
    ],
  },
  {
    id: "mine-rocks-right", side: "right", mask: [
      [1265, 941], [1273, 919], [1283, 912], [1298, 906], [1310, 909], [1318, 913], [1319, 899],
      [1328, 891], [1340, 889], [1357, 895], [1363, 897], [1377, 858], [1427, 830], [1450, 822],
      [1469, 821], [1510, 834], [1536, 767], [1595, 746], [1648, 727], [1659, 726], [1672, 732], [1672, 941],
    ],
  },
];
const MINE_SOURCE = [1672, 941] as const;
/** Máscara normalizada con margen hacia dentro de la roca (antialias del recorte), como en el laboratorio. */
const rockMask = ({ side, mask }: (typeof MINE_ROCKS)[number], pixels: number): [number, number][] => mask.map(([x, y]) => [
  x === 0 || x === MINE_SOURCE[0] ? x / MINE_SOURCE[0]
    : Math.max(0, Math.min(1, (x + (side === "left" ? pixels : -pixels)) / MINE_SOURCE[0])),
  y === MINE_SOURCE[1] ? 1 : Math.max(0, (y - pixels) / MINE_SOURCE[1]),
]);
const minePx = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [x / MINE_SOURCE[0], y / MINE_SOURCE[1]]);

const MINE_BOXES = [
  {
    id: "mine-placeholder", image: `${BG}/placeholder-glass.svg`, clean: `${BG}/mine-placeholder-clean.jpg`,
    rect: [480 / 1920, 500 / 1080, 210 / 1920, 228 / 1080] as [number, number, number, number], baseRow: 685,
    wall: floorBlock(485, 635, 680, 710),
    mask: minePx([[410, 453], [468, 438], [598, 449], [598, 575], [539, 604], [406, 587]]),
  },
  {
    id: "mine-collision-box", image: `${BG}/collision-box.svg`, clean: `${BG}/mine-cyan-clean.jpg`,
    rect: [1390 / 1920, 552 / 1080, 300 / 1920, 260 / 1080] as [number, number, number, number], baseRow: 765,
    wall: floorBlock(1400, 735, 1670, 795),
    mask: minePx([[1200, 489], [1260, 475], [1478, 510], [1480, 669], [1414, 694], [1199, 657]]),
  },
];

const MINE_PLANES: ScenePlane[] = [
  // Bajo las rocas, el suelo limpio; encima, la roca recortada del propio fondo (siempre delante).
  ...MINE_ROCKS.map((rock): ScenePlane => ({ id: `${rock.id}-floor`, image: `${BG}/bg-mine-clean.jpg`, mask: rockMask(rock, 8), depth: -0.00001 })),
  ...MINE_ROCKS.map((rock): ScenePlane => ({ id: rock.id, mask: rockMask(rock, 2), depth: 0.15 })),
  ...MINE_BOXES.flatMap((box): ScenePlane[] => [
    { id: `${box.id}-floor`, image: box.clean, mask: box.mask, depth: -0.00001 },
    { id: box.id, image: box.image, rect: box.rect, depth: 0.00001, baseZ: floorZ(box.baseRow) },
  ]),
];

/** David a un 55–60 % del hueco de las vigas (owner, 2026-12-15): 90 px al fondo, 540 px cerca. */
const MINE_DEPTH = depthScaleRows({ by: 580, px: 90 }, { by: 1040, px: 540 }, 560);

const MINE_LIGHTING: SceneLighting = {
  ambient: { color: "#a88a78", intensity: 0.45 },
  emissive: `${BG}/bg-mine-emissive.jpg`,
  lights: [
    // El farol colgado de la viga.
    { id: "mine-lantern", kind: "point", position: lightAt(965, 265, 600), color: "#ffb35c", intensity: 1, radius: 7, profile: "flame" },
    // El brillo violeta del fondo del túnel, hacia el backlog.
    { id: "tunnel-glow", kind: "area", position: lightAt(965, 500, 556), size: areaSize(220, 120), color: "#a46bff", intensity: 0.6, radius: 5 },
  ],
};

const mine: GameSceneConfig = {
  id: "adv-mine",
  label: "scene.adv-mine",
  background: `${BG}/bg-mine.jpg`,
  planes: MINE_PLANES,
  camera: { follow: { x: 0.8, y: 0.15, smoothing: 0.35 } },
  playerSpawn: ARRIVE.mineEntry,
  // Zona transitable fiel al dibujo: el suelo del túnel, delante de las cajas TODO, alrededor de
  // las otras dos cajas (sus muros) y bajo las rocas de abajo, que tapan a David.
  ground: groundWalk([
    [880, 552], [1040, 552], [1120, 575], [1290, 600], [1400, 598], [1690, 640], [1700, 770],
    [1915, 850], [1915, 1075], [0, 1075], [0, 840], [110, 828], [445, 812], [450, 640], [560, 595],
    [700, 588], [830, 565],
  ]),
  depthScale: MINE_DEPTH,
  lighting: MINE_LIGHTING,
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.45, fadeMs: 1200 },
  walls: MINE_BOXES.map((box) => box.wall),
  interactions: [],
  // La linterna, sobre las cajas TODO (20.21): al cogerla, David comenta que está oscuro.
  initialItems: [{ item: floorItem("flashlight-floor", FLASHLIGHT_ITEM_ID, "adv-mine", flashlightOnCrates()) }],
  hotspots: [
    {
      id: "mine-crates",
      label: "hotspot.mine-crates",
      ...boxOver(110, 470, 440, 810, 790),
      verbs: { look: [otherwise(act.say("mine.crates"))], use: [otherwise(act.say("mine.crates.use"))] },
    },
  ],
  transitions: [
    exit("mine-to-town", "adv-town", floorZone(560, 1015, 1360, 1080), ARRIVE.townMine),
    exit("mine-to-backlog", "adv-backlog", floorZone(860, 545, 1060, 585), ARRIVE.backlogStairs),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-backlog: el heroe importado y el material que nadie mira (puzzle 4).
// ---------------------------------------------------------------------------------------------
const backlog: GameSceneConfig = {
  id: "adv-backlog",
  label: "scene.adv-backlog",
  background: `${BG}/bg-backlog.jpg`,
  // Primer plano (20.14, Codex en /lab/foreground): cajas con libros abajo a la izquierda y una
  // estantería vista por detrás en el borde derecho. Siempre delante de David; por sus huecos
  // (alfa del PNG) se le ve.
  planes: [
    { id: "backlog-boxes-books", image: `${BG}/bg-backlog-boxes.png`, rect: [0, 0.65, 0.3, 0.35], depth: 0.00001 },
    { id: "backlog-library-shelf", image: `${BG}/bg-backlog-shelf.png`, rect: [0.81, 0.42, 0.22, 0.58], depth: 0.00001 },
  ],
  playerSpawn: standAt(960, 860),
  // Zona transitable fiel al dibujo (20.12): delante de la escalera, del pedestal y de las cajas.
  ground: groundWalk([
    [0, 1075], [0, 800], [60, 790], [265, 725], [265, 660], [325, 660], [325, 705], [420, 750],
    [600, 750], [695, 705], [695, 655], [1560, 655], [1565, 695], [1640, 710], [1760, 735],
    [1880, 705], [1915, 705], [1915, 1075],
  ]),
  // Referencia: las estanterias del fondo (~525 px).
  depthScale: BACKLOG_DEPTH,
  lighting: BACKLOG_LIGHTING,
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.5, fadeMs: 1200 },
  walls: [
  ],
  interactions: [],
  initialItems: [
    { item: floorItem("coffee-beans-floor", "coffee-beans", "adv-backlog", itemAt(820, 870)) },
    { item: floorItem("bucket-floor", "bucket", "adv-backlog", itemAt(1260, 870)) },
  ],
  npcs: [
    {
      // El id `helix` se conserva (dialogos, guardado); el personaje es el heroe importado.
      id: "helix",
      name: "npc.helix.name",
      characterId: "imported",
      // De pie sobre el pedestal `imported_asset_FINAL_v3`.
      position: standOn(515, 545, 700),
      clickBox: npcClickBox(BACKLOG_DEPTH, standOn(515, 545, 700)),
      facing: "south",
      visibleWhen: cond.not(cond.flag("helix.home")),
      dialogueId: HELIX_DIALOGUE_ID,
      verbs: { look: [otherwise(act.say("helix.look"))] },
      useItem: npcItemRules({
        // Devolverle su puntero: da el `break` y se va. El `break` se entrega antes de la
        // frase; el flag que lo oculta va DESPUES (si no, la frase saldria sobre David).
        "valid-pointer": [
          otherwise(
            act.removeItem("valid-pointer"),
            act.giveItem("break"),
            act.say("helix.home", "helix"),
            act.setFlag("helix.home"),
          ),
        ],
      }, "helix.nothing"),
    },
    programmer([0, 3, 15]),
  ],
  transitions: [
    // La escalera de vuelta al pueblo: la zona esta al pie de los escalones.
    exit("backlog-to-mine", "adv-mine", floorZone(40, 765, 260, 880), ARRIVE.mineBack),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-engine: la sala de maquinas. Consola de build e interfono (puzzles 6 y 8).
// ---------------------------------------------------------------------------------------------
/** El hueco de la puerta de la sala de máquinas, en px del fondo (la caja de encima tapa el resto). */
const ENGINE_DOOR_VIEW: Box = { x0: 40, y0: 280, x1: 176, y1: 792 };
const engine: GameSceneConfig = {
  id: "adv-engine",
  label: "scene.adv-engine",
  background: `${BG}/bg-engine.jpg`,
  // Primer plano (20.14, Codex en /lab/foreground): el panel de control visto por detrás a la
  // izquierda y bobinas de cable abajo a la derecha. Siempre delante de David, que se ve por sus
  // huecos; el centro y la trampilla quedan libres.
  planes: [
    // La puerta del pueblo por capas (20.18, ADR-0016): el cielo, las montañas y el pueblo (un
    // recorte de bg-town-near) detrás del hueco; encima, la caja de la puerta del propio fondo con
    // el hueco transparente (el alfa de engine-door-plate: assets-src/generated/exterior-views.mjs).
    outsideLayer({ id: "engine-door-sky", image: `${BG}/bg-window-sky.jpg`, group: "exterior", rect: bgRect(-193, 107, 407, 365), mask: bgBox(ENGINE_DOOR_VIEW), depth: -0.85 }),
    outsideLayer({ id: "engine-door-mountains", image: `${BG}/bg-window-mountains.png`, group: "exterior-far", rect: bgRect(-143, 170, 357, 385), mask: bgBox(ENGINE_DOOR_VIEW), depth: -0.6 }),
    outsideLayer({ id: "engine-door-town", image: `${BG}/bg-town-view.png`, group: "exterior", rect: bgRect(-145, 252, 359, 852), mask: bgBox(ENGINE_DOOR_VIEW), depth: -0.3 }),
    { id: "engine-door-near", image: `${BG}/bg-engine-door-near.png`, rect: bgRect(0, 230, 260, 860), depth: 0 },
    { id: "engine-control-panel-back", image: `${BG}/bg-engine-panel.png`, rect: [0, 0.5, 0.2, 0.5], depth: 0.00001 },
    { id: "engine-cable-coils", image: `${BG}/bg-engine-cables.png`, rect: [0.82, 0.89, 0.18, 0.11], depth: 0.00001 },
  ],
  // Con los dos errores resueltos, la pantalla de la consola pasa a verde.
  overlays: [
    {
      id: "engine-ok",
      image: `${BG}/bg-engine-ok.png`,
      when: cond.all(cond.flag("programmer.awake"), cond.flag("leak.fixed")),
    },
    {
      id: "monitor-pulse", image: `${BG}/states/monitor-dim.png`,
      rect: [805 / 1920, 375 / 1080, 305 / 1920, 110 / 1080],
      pulse: { min: 0.02, max: 0.10, periodMs: 2600 },
    },
  ],
  playerSpawn: standAt(960, 900),
  // Zona transitable fiel al dibujo (20.12): delante de la consola, hasta la pared a los lados y
  // por el umbral de la puerta del pueblo.
  ground: groundWalk([
    [0, 1075], [0, 870], [40, 840], [60, 740], [175, 720], [250, 700], [460, 700], [460, 722],
    [1460, 722], [1460, 705], [1880, 705], [1915, 760], [1915, 1075],
  ]),
  // Referencia: la puerta de la izquierda (~510 px).
  depthScale: ENGINE_DEPTH,
  lighting: ENGINE_LIGHTING,
  atmosphere: exteriorAtmosphere(SUNSET),
  // Seguimiento suave (20.18): la vista del pueblo por la puerta se mueve con parallax.
  camera: { follow: { x: 0.6, y: 0.15, smoothing: 0.4 } },
  walls: [],
  interactions: [],
  hotspots: [
    {
      id: "console",
      label: "hotspot.console",
      ...boxOver(700, 290, 1400, 600, 730),
      verbs: {
        look: [otherwise(act.say("console.look"))],
        use: [
          // Ya compilado (esta rama lee `game.finished`).
          branch(cond.flag("game.finished"), act.say("console.done")),
          // Los dos errores resueltos: compila. El flag va primero; el `call` al final, para que
          // los creditos salgan tras el ultimo bocadillo.
          branch(
            cond.all(cond.flag("programmer.awake"), cond.flag("leak.fixed")),
            act.setFlag("game.finished"),
            act.say("console.compiling"),
            act.say("console.ok"),
            act.say("ending.programmer", "programmer"),
            act.call("credits"),
          ),
          branch(cond.flag("programmer.awake"), act.say("console.fail.heap")),
          branch(cond.flag("leak.fixed"), act.say("console.fail.sleep")),
          // Ningun error resuelto: los lista. No cambia estado (se puede repetir sin efecto).
          otherwise(act.say("console.fail")),
        ],
      },
      useItemDefault: [otherwise(act.say("console.nothing"))],
    },
    {
      id: "intercom",
      label: "hotspot.intercom",
      ...boxOver(1625, 325, 1820, 510, 700),
      verbs: {
        look: [otherwise(act.say("intercom.look"))],
        use: [
          branch(cond.flag("programmer.awake"), act.say("intercom.already")),
          otherwise(act.say("intercom.use")),
        ],
      },
      useItem: {
        coffee: [
          branch(cond.flag("programmer.awake"), act.say("intercom.already")),
          otherwise(
            act.removeItem("coffee"),
            act.setFlag("programmer.awake"),
            act.say("intercom.coffee", "programmer"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("intercom.nothing"))],
    },
  ],
  npcs: [programmer([0, 3, 15])],
  transitions: [
    exit("engine-to-town", "adv-town", floorZone(20, 730, 200, 860), ARRIVE.townGate),
    // La trampilla `HEAP` del suelo.
    exit("engine-to-heap", "adv-heap", floorZone(1500, 720, 1850, 900), ARRIVE.heapLadder),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-heap: la fuga de memoria (puzzle 7).
// ---------------------------------------------------------------------------------------------

/**
 * La vista del río (bg-heap-vista.jpg) es más abierta que el fondo: subida un 15 % del alto, sus
 * torres y su cauce quedan donde estaban en bg-heap.jpg, y le sobra margen para el parallax.
 */
const HEAP_VISTA_RECT: [number, number, number, number] = [0, -0.15, 1, 1];
/**
 * Cauce visible por la abertura, trazado sobre bg-heap-vista-emissive.jpg: [x, y, ancho] en
 * píxeles de la vista. La «S» que baja entre las torres y el tramo ancho que cruza hacia delante.
 */
const HEAP_RIVER: [number, number, number][] = [
  [890, 560, 16], [830, 575, 18], [775, 592, 20], [780, 605, 20], [840, 615, 22], [910, 628, 22],
  [970, 645, 22], [1000, 660, 24], [960, 682, 26], [880, 692, 28], [800, 700, 30], [720, 712, 32],
  [640, 730, 34], [600, 745, 36], [660, 758, 38], [740, 772, 40],
];
const HEAP_RIVER_PATH = {
  points: HEAP_RIVER.map(([x, y]): [number, number] => [x / 1920, y / 1080]),
  widths: HEAP_RIVER.map(([, , w]) => w / 1080),
};

/**
 * La roca de la derecha y el suelo, sin la abertura: el borde derecho de la abertura medido en el
 * alfa de bg-heap-plate.png (píxeles del fondo), con 4 px de margen hacia la roca.
 */
const HEAP_ROCK_MASK: [number, number][] = (
  [
    [1433, 0], [1920, 0], [1920, 1080], [0, 1080], [0, 585], [1250, 584], [1269, 574], [1277, 564],
    [1291, 544], [1349, 534], [1352, 524], [1360, 504], [1368, 484], [1378, 474], [1411, 464],
    [1414, 454], [1423, 434], [1432, 424],
  ] as [number, number][]
).map(([x, y]) => [x / 1920, y / 1080]);

/** Las rocas de las esquinas de abajo, en px del fondo (contornos de Codex, /lab/foreground?scene=adv-heap). */
const HEAP_FRONT_ROCKS: { id: string; side: "left" | "right"; mask: [number, number][] }[] = [
  {
    id: "heap-rocks-left", side: "left", mask: [
      [0, 814], [59, 796], [78, 796], [143, 818], [156, 837], [179, 863], [194, 880], [212, 914],
      [224, 927], [240, 923], [264, 916], [278, 920], [313, 934], [324, 947], [350, 1001], [369, 1010],
      [382, 1028], [403, 1080], [0, 1080],
    ],
  },
  {
    id: "heap-rocks-right", side: "right", mask: [
      [1490, 1080], [1505, 1045], [1514, 1041], [1514, 1034], [1539, 982], [1546, 976], [1578, 969],
      [1589, 971], [1621, 987], [1646, 927], [1653, 922], [1701, 905], [1727, 903], [1787, 918],
      [1827, 806], [1835, 795], [1898, 773], [1910, 772], [1920, 774], [1920, 1080],
    ],
  },
];
/** Máscara normalizada con margen hacia dentro de la roca (antialias del recorte). */
const heapRockMask = ({ side, mask }: (typeof HEAP_FRONT_ROCKS)[number], pixels: number): [number, number][] => mask.map(([x, y]) => [
  x === 0 || x === 1920 ? x / 1920 : Math.max(0, Math.min(1, (x + (side === "left" ? pixels : -pixels)) / 1920)),
  y === 1080 ? 1 : Math.max(0, (y - pixels) / 1080),
]);

const HEAP_PLANES: ScenePlane[] = [
  {
    id: "heap-vista",
    image: `${BG}/bg-heap-vista.jpg`,
    emissive: `${BG}/bg-heap-vista-emissive.jpg`,
    rect: HEAP_VISTA_RECT,
    depth: -0.35,
    // Su propio grupo (20.18): la calima entre la vista y la cueva.
    group: "heap-far",
    living: {
      flow: { speed: 0.9, path: HEAP_RIVER_PATH, pulse: 0.2 },
      glyphs: { path: HEAP_RIVER_PATH, speed: 0.03, spacing: 0.024, size: 0.05, color: "#ffd36a", seed: 7 },
      emit: { count: 4, color: "#ff8a3a", intensity: 0.75, radius: 9, profile: "flame" },
    },
  },
  // La cueva cercana con la abertura transparente: tapa la vista salvo por la abertura. Sus capas
  // oscura y emisiva tienen la misma alfa; va a la profundidad del fondo (sin parallax propio).
  {
    id: "heap-cave",
    image: `${BG}/bg-heap-plate.png`,
    dark: `${BG}/bg-heap-plate-dark.png`,
    emissive: `${BG}/bg-heap-plate-emissive.png`,
    depth: 0,
  },
  // Estados de la fuga (ADR-0013), sobre la cueva. Son recortes del fondo antiguo, que por la
  // abertura enseñaría el río de antes: la máscara los limita a la roca.
  {
    id: "leak-dry",
    image: `${BG}/states/leak-dry.png`,
    rect: [1250 / 1920, 390 / 1080, 430 / 1920, 370 / 1080],
    mask: HEAP_ROCK_MASK,
    depth: 0,
    when: cond.not(cond.flag("leak.fixed")),
  },
  { id: "heap-bucket", image: `${BG}/bg-heap-bucket.png`, mask: HEAP_ROCK_MASK, depth: 0, when: cond.flag("leak.fixed") },
  // Rocas de abajo (20.14, Codex en /lab/foreground): recortadas del propio fondo, SIEMPRE delante
  // de David y con parallax; debajo (después de la cueva, que las tiene pintadas), el suelo limpio.
  ...HEAP_FRONT_ROCKS.map((rock): ScenePlane => ({ id: `${rock.id}-floor`, image: `${BG}/bg-heap-clean.jpg`, mask: heapRockMask(rock, 8), depth: 0 })),
  ...HEAP_FRONT_ROCKS.map((rock): ScenePlane => ({ id: rock.id, mask: heapRockMask(rock, 2), depth: 0.15 })),
];

const HEAP_LIGHTING: SceneLighting = {
  ambient: { color: "#8f7fbf", intensity: 0.32 },
  dark: `${BG}/bg-heap-dark.jpg`,
  emissive: `${BG}/bg-heap-emissive.jpg`,
  lights: [
    // El chorro de malloc() que cae en el charco de la derecha.
    { id: "malloc-spill", kind: "point", position: boxOver(1495, 560, 1535, 640, 700).position, color: "#ffa64d", intensity: 0.85, radius: 7, profile: "flame", groups: ["background", "heap-far"] },
    // La lámpara que flota al fondo, sobre la vista.
    { id: "floating-lamp", kind: "point", position: boxOver(985, 30, 1015, 60, 610).position, color: "#ffd38a", intensity: 0.6, radius: 7, profile: "bulb", groups: ["background", "heap-far"] },
  ],
};
const heap: GameSceneConfig = {
  id: "adv-heap",
  label: "scene.adv-heap",
  background: `${BG}/bg-heap.jpg`,
  // El goteo animado; la fuga seca y el cubo puesto van en `HEAP_PLANES` (recortados por la abertura).
  overlays: [
    {
      id: "leak-flow", image: `${BG}/states/leak-flow-0.png`,
      rect: [1480 / 1920, 415 / 1080, 105 / 1920, 240 / 1080],
      animation: { frames: [0, 1, 2, 3].map((n) => `${BG}/states/leak-flow-${n}.png`), fps: 8 },
      when: cond.not(cond.flag("leak.fixed")),
    },
  ],
  // El río de magma se ve por la abertura de la cueva (ADR-0015, 20.09): la cueva es un plano con
  // la abertura transparente y, detrás, la vista del río es un plano vivo con parallax.
  planes: HEAP_PLANES,
  lighting: HEAP_LIGHTING,
  atmosphere: exteriorAtmosphere([{ group: "heap-far", fog: { color: "#9c3a18", density: 0.05 } }]),
  camera: { follow: { x: 1, y: 0.4, smoothing: 0.4 } },
  playerSpawn: standAt(900, 770),
  // Zona transitable fiel al dibujo (20.12): el suelo agrietado entre el río, la escalera de mano
  // y la pared de roca. Llega bajo las rocas de abajo (20.14), que tapan a David.
  ground: groundWalk([
    [0, 1075], [1915, 1075], [1915, 840], [1790, 835], [1800, 790], [1830, 720],
    [1700, 700], [1650, 640], [1580, 615], [1300, 592], [1000, 585], [700, 590], [500, 612],
    [300, 642], [200, 645], [195, 700], [130, 745], [20, 760], [0, 790],
  ]),
  // Sin puerta: la referencia es la escalera de mano de la izquierda.
  depthScale: HEAP_DEPTH,
  walls: [
  ],
  interactions: [],
  hotspots: [
    {
      id: "leak",
      label: "hotspot.leak",
      ...boxOver(1430, 220, 1820, 660, 690),
      verbs: {
        look: [otherwise(act.say("leak.look"))],
        use: [
          branch(cond.flag("leak.fixed"), act.say("leak.already")),
          otherwise(act.say("leak.use")),
        ],
      },
      useItem: {
        bucket: [
          branch(cond.flag("leak.fixed"), act.say("leak.already")),
          otherwise(
            act.removeItem("bucket"),
            act.setFlag("leak.fixed"),
            act.say("leak.bucket.david"),
            act.say("leak.bucket.programmer", "programmer"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("leak.nothing"))],
    },
  ],
  npcs: [programmer([0, 3, 25])],
  transitions: [
    // La escalera de mano de la izquierda, de vuelta arriba.
    exit("heap-to-engine", "adv-engine", floorZone(60, 610, 260, 730), ARRIVE.engineHatch),
  ],
};

export const adventureScenes: GameSceneConfig[] = [room, town, mine, backlog, engine, heap];
