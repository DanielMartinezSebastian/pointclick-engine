// Escenas de la aventura "No es un bug, es una feature".
//
// Geometría en un encuadre lógico 1920×1080. La plaza v6 convierte sus píxeles nativos en town-v6.ts.
// Las posiciones de los fondos de /assets/adventure/background/ se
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
import { loadLayout } from "./scene-layouts";
import { sceneFromLayout, type SceneLogic } from "../editor-model/sceneDoc";
import { applyAdventureLighting } from "./lighting";
import { FLASHLIGHT_ITEM_ID, flashlightOnCrates } from "./flashlight";
import { MINE_ATMOSPHERE, MINE_BACKGROUND, MINE_BOXES, MINE_DEPTH, MINE_LIGHTING, MINE_PLANES, MINE_POST_WALLS } from "./mine";
import { TOWN_ART, TOWN_ARRIVE, TOWN_DEPTH, TOWN_FOLLOW, TOWN_GROUND, TOWN_LIGHTING, TOWN_PLANES, townAt, townPx } from "./town-v6";
import { GLITCH_DIALOGUE_ID, GLITCH_FREE_DIALOGUE_ID, HELIX_DIALOGUE_ID } from "./dialogues";
import {
  boxOver,
  areaSize,
  depthScaleRows,
  floorBlock,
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
const BACKLOG_DEPTH = depthScaleRows({ by: 660, px: 400 }, { by: 1040, px: 600 });
const ENGINE_DEPTH = depthScaleRows({ by: 730, px: 430 }, { by: 1060, px: 620 });
const HEAP_DEPTH = depthScaleRows({ by: 610, px: 260 }, { by: 1060, px: 440 });

// Luz de cada escena (20.04, ADR-0015): ambiente bajo para que destaquen las fuentes pintadas, con
// las capas oscura y emisiva de cada fondo. Las luces van donde el fondo pinta su fuente
// (`lightAt`: píxel del fondo y fila del suelo de su profundidad). Cada calidad pinta al menos 6
// por escena: ninguna escena pasa de 4.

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
  townHouse: TOWN_ARRIVE.house,
  townMine: TOWN_ARRIVE.mine,
  mineEntry: standAt(960, 930),
  mineBack: standAt(960, 640),
  townGate: TOWN_ARRIVE.gate,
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

const DOOR_OPEN = cond.flag("door.fixed");
const bgPoint = (x: number, y: number): [number, number] => [x / 1920, y / 1080];
type Box = { x0: number; y0: number; x1: number; y1: number };
/** Rectángulo en px del fondo -> `rect` normalizado. */
const bgRect = (x0: number, y0: number, x1: number, y1: number): [number, number, number, number] => [x0 / 1920, y0 / 1080, (x1 - x0) / 1920, (y1 - y0) / 1080];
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
/** Una capa del exterior con su emisiva provisional (la `bg-window-lit.png` blanca, hasta la del exterior, Q-040). */
const outsideLayer = (plane: Omit<ScenePlane, "emissive">): ScenePlane => ({ ...plane, emissive: `${BG}/bg-window-lit.png` });
const bgBox = (r: Box): [number, number][] => [bgPoint(r.x0, r.y0), bgPoint(r.x1, r.y0), bgPoint(r.x1, r.y1), bgPoint(r.x0, r.y1)];

/** La lógica de `exteriorAtmosphere` para un JSON de colocación: noche y niebla de cada grupo, por posición. */
const exteriorAtmosphereLogic = (groups: number): NonNullable<SceneLogic["atmosphere"]> => Object.fromEntries([
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${i}`, { when: EXTERIOR_NIGHT }]),
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${groups + i}`, { when: EXTERIOR_FOG }]),
]);

// La colocación de la habitación está en layout/adv-room.json (21.03, ADR-0018); aquí, solo su lógica.
// Lo que hay en el JSON (ver docs/authoring/01-scenes-and-hotspots.md, «Colocación en JSON»):
// - Ventana del escritorio: el exterior por capas (cielo, montañas y horizonte, grupos "exterior" y
//   "exterior-far", 20.16) detrás del cristal y el marco encima.
// - Puerta reparada (20.07): el pasillo con mapa de profundidad visto por el hueco, la ventana del pasillo
//   con el mismo exterior, el muro y el marco con línea de suelo, que proyectan sombra de las luces del
//   pasillo (el marco, con su silueta en U), y la pared del fondo que recibe sombras (`shadowWalls`).
// - Zona transitable fiel al dibujo (20.12): rodea el escritorio y la cama y entra por el hueco de la puerta.
const ROOM_LOGIC: SceneLogic = {
  id: "adv-room",
  music: {
    trackUrl: "/assets/audio/music/personal-room-loop.mp3",
    persistAcrossScenes: false,
    volume: 0.55,
    fadeMs: 1000,
  },
  // Solo la primera vez: el flag, no `visited`.
  onEnter: [
    branch(
      cond.not(cond.flag("intro.done")),
      act.setFlag("intro.done"),
      act.say("intro.1", "programmer"),
      act.say("intro.2", "programmer"),
    ),
  ],
  // El hueco de la puerta, cerrado hasta repararla.
  walls: { "wall-0": { when: cond.not(DOOR_OPEN) } },
  overlays: { "bed-empty": { when: cond.flag("semicolon.found") } },
  // La lámpara del pasillo y la luz que entra por la puerta abierta.
  lights: { "hallway-lamp": { when: DOOR_OPEN }, "hallway-spill": { when: DOOR_OPEN } },
  // Lo que se ve y tapa por la puerta solo existe con ella reparada.
  planes: Object.fromEntries(
    ["hallway-window-sky", "hallway-window-mountains", "hallway-window-skyline", "room-hallway", "room-wall", "room-door-frame"]
      .map((id) => [id, { when: DOOR_OPEN }]),
  ),
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    // El jugador se acerca a la esquina del escritorio antes de actuar (`approach`, en el JSON).
    computer: {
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
    bed: {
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
    "room-door": {
      visibleWhen: cond.not(DOOR_OPEN),
      verbs: {
        look: [otherwise(act.say("door.blocked"))],
        use: [otherwise(act.say("door.blocked"))],
      },
      useItemDefault: [otherwise(act.say("door.blocked"))],
    },
  },
  transitions: {
    // Al fondo del pasillo (20.07): solo se llega con la puerta reparada (antes, el muro del hueco
    // lo cierra); el `blocked` se conserva para quien dispare la transición por su id.
    "room-to-town": { when: DOOR_OPEN, blocked: [act.say("door.blocked")] },
  },
};
const room = sceneFromLayout(ROOM_LOGIC, loadLayout("adv-room"));

// ---------------------------------------------------------------------------------------------
// adv-town: nudo. El glitch en bucle bloquea el paso al motor (puzzles 2, 3 y 5).
// Plaza v6: casa arriba a la derecha y portón WIP a la izquierda; geometría y capas en town-v6.ts.
// ---------------------------------------------------------------------------------------------

const town: GameSceneConfig = {
  id: "adv-town",
  label: "scene.adv-town",
  background: `${TOWN_ART}/base.png`,
  planes: TOWN_PLANES,
  atmosphere: exteriorAtmosphere(SUNSET),
  camera: { follow: TOWN_FOLLOW },
  playerSpawn: townAt(850, 650),
  ground: TOWN_GROUND,
  depthScale: TOWN_DEPTH,
  lighting: TOWN_LIGHTING,
  music: { trackUrl: "/assets/audio/music/town-loop.mp3", volume: 0.6, fadeMs: 800 },
  walls: [
    floorBlock(...townPx(442, 550), ...townPx(585, 595)), // huella de la caja flotante
  ],
  interactions: [],
  initialItems: [{ item: floorItem("empty-mug-floor", "empty-mug", "adv-town", itemAt(...townPx(930, 760))) }],
  hotspots: [
    {
      id: "mine-door",
      label: "hotspot.mine-door",
      // Diana frontal con la misma proyección: la suelta no queda detrás de otras mallas.
      ...boxOver(...townPx(275, 240), ...townPx(430, 355), townPx(0, 650)[1]),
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
      position: townAt(1100, 605),
      clickBox: npcClickBox(TOWN_DEPTH, townAt(1100, 605)),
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
      position: townAt(700, 435),
      clickBox: npcClickBox(TOWN_DEPTH, townAt(700, 435)),
      facing: "south",
      visibleWhen: cond.flag("glitch.fixed"),
      dialogueId: GLITCH_FREE_DIALOGUE_ID,
    },
    programmer([0, 3, 15]),
  ],
  transitions: [
    exit("town-to-room", "adv-room", floorZone(...townPx(1170, 425), ...townPx(1230, 448)), ARRIVE.roomDoor),
    exit("town-to-mine", "adv-mine", floorZone(...townPx(285, 365), ...townPx(395, 390)), ARRIVE.mineEntry, {
      when: cond.flag("backlog.open"),
      blocked: [act.say("mine.locked")],
    }),
    exit("town-to-engine", "adv-engine", floorZone(...townPx(90, 576), ...townPx(145, 622)), ARRIVE.engineDoor, {
      when: cond.flag("glitch.fixed"),
      blocked: [act.say("glitch.welcome", "glitch"), act.say("glitch.blocked.david")],
    }),
  ],
};

// ---------------------------------------------------------------------------------------------
// adv-mine (20.13, 20.20): el túnel entre el pueblo y el backlog. Fondo, postes, rocas, cajas y luz
// en adventure-content/mine.ts.
// ---------------------------------------------------------------------------------------------
const mine: GameSceneConfig = {
  id: "adv-mine",
  label: "scene.adv-mine",
  background: MINE_BACKGROUND,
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
  atmosphere: MINE_ATMOSPHERE,
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.45, fadeMs: 1200 },
  walls: [...MINE_BOXES.map((box) => box.wall), ...MINE_POST_WALLS],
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
    outsideLayer({ id: "engine-door-town", image: `${TOWN_ART}/engine-view.png`, group: "exterior", rect: bgRect(-145, 252, 359, 852), mask: bgBox(ENGINE_DOOR_VIEW), depth: -0.3 }),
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

/** La lógica de las escenas con JSON de colocación (21.03): `validateLayout` la comprueba contra su JSON. */
export const ADVENTURE_LAYOUT_LOGIC: readonly SceneLogic[] = [ROOM_LOGIC];

export const adventureScenes: GameSceneConfig[] = [room, town, mine, backlog, engine, heap].map(applyAdventureLighting);
