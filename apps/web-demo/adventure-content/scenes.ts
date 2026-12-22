// Escenas de la aventura "No es un bug, es una feature".
//
// Lo que se coloca (fondo, suelo, muros, planos, luces, hotspots, salidas, NPCs, ítems…) está en
// layout/<id>.json, en mundo y con el formato del editor de escenas (21.03, ADR-0018); se colocó en
// píxeles del fondo 1920×1080 y se comprobó con capturas. Aquí va la lógica de cada escena, por id:
// condiciones, verbos, guiones y diálogos (`SceneLogic`). Ver docs/authoring/01-scenes-and-hotspots.md.
// Cada transicion deja al jugador junto a la puerta por la que entra (`spawnPosition`).
//
//   adv-room (inicial) <-> adv-town <-> adv-mine <-> adv-backlog
//                              ^
//                              +-> adv-engine <-> adv-heap
import { act, branch, cond, otherwise, type GameSceneConfig, type GameSceneNpc } from "@pointclick-engine/engine-core";

import { adventureItems } from "./items";
import { loadLayout } from "./scene-layouts";
import { sceneFromLayout, type SceneLogic } from "../editor-model/sceneDoc";
import { applyAdventureLighting } from "./lighting";
import { GLITCH_DIALOGUE_ID, GLITCH_FREE_DIALOGUE_ID, HELIX_DIALOGUE_ID } from "./dialogues";

export const ADVENTURE_INITIAL_SCENE_ID = "adv-room";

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

// Noche y niebla del exterior, preparadas para que el owner las pruebe (/lab/exterior, C-013):
// la historia no pone estos flags. Cada escena con exterior tiene, por grupo, una entrada de noche,
// una de niebla y la de día (sin condición), en ese orden.
const EXTERIOR_NIGHT = cond.flag("exterior.night");
const EXTERIOR_FOG = cond.flag("exterior.fog");
/** Las condiciones de esa atmósfera: noche y niebla de cada uno de los `groups` grupos, por posición. */
const exteriorAtmosphereLogic = (groups: number): NonNullable<SceneLogic["atmosphere"]> => Object.fromEntries([
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${i}`, { when: EXTERIOR_NIGHT }]),
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${groups + i}`, { when: EXTERIOR_FOG }]),
]);

// ---------------------------------------------------------------------------------------------
// adv-room: tutorial. La puerta pintada no tiene transicion hasta que se repara (puzzle 1); al
// repararla (20.07) se abre a un pasillo: el marco y el muro son planos con hueco y linea de suelo,
// el pasillo se ve por el hueco con parallax y David lo cruza tapado por las jambas.
// ---------------------------------------------------------------------------------------------
const DOOR_OPEN = cond.flag("door.fixed");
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

// ---------------------------------------------------------------------------------------------
// adv-town: nudo. El glitch en bucle bloquea el paso al motor (puzzles 2, 3 y 5).
// Plaza v6 (layout/adv-town.json): casa arriba a la derecha, mina arriba a la izquierda y portón WIP
// a la izquierda; cielo, montañas y horizonte por capas con margen para el seguimiento de cámara.
// ---------------------------------------------------------------------------------------------
const TOWN_LOGIC: SceneLogic = {
  id: "adv-town",
  music: { trackUrl: "/assets/audio/music/town-loop.mp3", volume: 0.6, fadeMs: 800 },
  // La luz cian del portón, abierto al liberar al glitch.
  lights: { "engine-door-glow": { when: cond.flag("glitch.fixed") } },
  // La mina y el portón abiertos, con su oscuridad y su emisiva propias.
  planes: { "mine-open": { when: cond.flag("backlog.open") }, "gate-open": { when: cond.flag("glitch.fixed") } },
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    "mine-door": {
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
  },
  npcs: {
    // El glitch en bucle, dando vueltas en el circulo de huellas. Se oculta al liberarlo; en su
    // lugar aparece `glitch-free`, apartado (el `speaker` debe ser el id del NPC visible).
    glitch: {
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
    "glitch-free": { visibleWhen: cond.flag("glitch.fixed"), dialogueId: GLITCH_FREE_DIALOGUE_ID },
  },
  transitions: {
    "town-to-mine": { when: cond.flag("backlog.open"), blocked: [act.say("mine.locked")] },
    "town-to-engine": {
      when: cond.flag("glitch.fixed"),
      blocked: [act.say("glitch.welcome", "glitch"), act.say("glitch.blocked.david")],
    },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-mine (20.13, 20.20, 20.23): el túnel entre el pueblo y el backlog. Sin puzzles: se cruza.
// Montada por piezas sobre un fondo vacío (assets-src/generated/mine-layers.mjs): postes y objetos son
// planos a profundidad 0 que se pintan por sus pies (`baseZ`) y tapan a David cuando está detrás; postes
// y cajas proyectan la sombra de la linterna y del farol (ADR-0017) sobre las paredes de roca
// (`shadowWalls`, 20.22); las rocas de abajo siempre tapan a David. En penumbra: la linterna (20.21),
// que espera sobre las cajas TODO, es la luz principal. La luz es la de lighting/mine.json, revisada por
// el owner.
// ---------------------------------------------------------------------------------------------
const MINE_LOGIC: SceneLogic = {
  id: "adv-mine",
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.45, fadeMs: 1200 },
  hotspots: {
    "mine-crates": { verbs: { look: [otherwise(act.say("mine.crates"))], use: [otherwise(act.say("mine.crates.use"))] } },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-backlog: el heroe importado y el material que nadie mira (puzzle 4).
// ---------------------------------------------------------------------------------------------
const BACKLOG_LOGIC: SceneLogic = {
  id: "adv-backlog",
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.5, fadeMs: 1200 },
  npcs: {
    // El id `helix` se conserva (dialogos, guardado); el personaje es el heroe importado, de pie
    // sobre el pedestal `imported_asset_FINAL_v3`.
    helix: {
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
  },
};

// ---------------------------------------------------------------------------------------------
// adv-engine: la sala de maquinas. Consola de build e interfono (puzzles 6 y 8). La puerta del
// pueblo se ve por capas (20.18) con seguimiento de cámara.
// ---------------------------------------------------------------------------------------------
/** Con los dos errores resueltos, la pantalla de la consola pasa de rojo a verde. */
const ENGINE_OK = cond.all(cond.flag("programmer.awake"), cond.flag("leak.fixed"));
const ENGINE_LOGIC: SceneLogic = {
  id: "adv-engine",
  overlays: { "engine-ok": { when: ENGINE_OK } },
  // La pantalla de la consola: roja con los errores, verde cuando compila. Solo una a la vez.
  lights: { "console-errors": { when: cond.not(ENGINE_OK) }, "console-ok": { when: ENGINE_OK } },
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    console: {
      verbs: {
        look: [otherwise(act.say("console.look"))],
        use: [
          // Ya compilado (esta rama lee `game.finished`).
          branch(cond.flag("game.finished"), act.say("console.done")),
          // Los dos errores resueltos: compila. El flag va primero; el `call` al final, para que
          // los creditos salgan tras el ultimo bocadillo.
          branch(
            ENGINE_OK,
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
    intercom: {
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
  },
};

// ---------------------------------------------------------------------------------------------
// adv-heap: la fuga de memoria (puzzle 7). El río de magma se ve por la abertura de la cueva
// (ADR-0015, 20.09): la cueva es un plano con la abertura transparente y, detrás, la vista del río
// es un plano vivo (flujo, glifos y luces) con parallax.
// ---------------------------------------------------------------------------------------------
const LEAK_FIXED = cond.flag("leak.fixed");
const HEAP_LOGIC: SceneLogic = {
  id: "adv-heap",
  // El goteo animado y la fuga seca, hasta poner el cubo.
  overlays: { "leak-flow": { when: cond.not(LEAK_FIXED) } },
  planes: { "leak-dry": { when: cond.not(LEAK_FIXED) }, "heap-bucket": { when: LEAK_FIXED } },
  atmosphere: exteriorAtmosphereLogic(1),
  hotspots: {
    leak: {
      verbs: {
        look: [otherwise(act.say("leak.look"))],
        use: [
          branch(LEAK_FIXED, act.say("leak.already")),
          otherwise(act.say("leak.use")),
        ],
      },
      useItem: {
        bucket: [
          branch(LEAK_FIXED, act.say("leak.already")),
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
  },
};

/** La lógica de cada escena; su colocación, en `layout/<id>.json` (21.03). `validateLayout` comprueba que casen. */
export const ADVENTURE_LAYOUT_LOGIC: readonly SceneLogic[] = [ROOM_LOGIC, TOWN_LOGIC, MINE_LOGIC, BACKLOG_LOGIC, ENGINE_LOGIC, HEAP_LOGIC];

export const adventureScenes: GameSceneConfig[] = ADVENTURE_LAYOUT_LOGIC
  .map((logic) => sceneFromLayout(logic, loadLayout(logic.id)))
  .map(applyAdventureLighting);
