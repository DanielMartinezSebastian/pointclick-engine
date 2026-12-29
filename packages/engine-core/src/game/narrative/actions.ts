import type { FocusRadii, GameVec3, NpcFacing, PlacedSceneItem } from "../types";
import type { FlagValue } from "../state/worldStateStore";
import type { SceneTransitionKind } from "../state/curtainStore";
import type { Condition } from "./conditions";

/**
 * Acciones: dato serializable que describe QUE pasa, en orden. El secuenciador
 * (sequencer.ts) las ejecuta despachando comandos existentes y esperando eventos.
 */
export type Action =
  | { branch: Branch[] }
  | { say: string; speaker?: string; voice?: string; ms?: number } // clave de dialogo; espera al cierre
  | { setFlag: string; value?: FlagValue } // por defecto true
  | { giveItem: string }
  | { removeItem: string }
  | { placeItem: PlacedSceneItem }
  | { removePlacedItem: string }
  | { changeScene: string; spawnPosition?: GameVec3; transition?: SceneTransitionKind; ms?: number } // con `transition`, espera a que la nueva se vea
  | { cover: SceneTransitionKind; ms?: number } // cierra el telon y espera a que tape
  | { uncover: true } // espera a que la escena este entera y abre el telon
  // Espera al fin o al aborto de la caminata. Con `through`, llega aunque el destino esté fuera de la zona transitable; con `straight`, además va en
  // línea recta y sin mirar el suelo: por dentro de una puerta o detrás de una pared.
  | { walkTo: GameVec3; through?: boolean; straight?: boolean }
  | { wait: number } // ms, via ClockPort
  | { waitForFlag: string; equals?: FlagValue }
  | { waitUntil: Condition } // espera a que se cumpla; se reevalua al cambiar marcas, inventario o escena
  | { addFlag: string; by: number } // suma a una marca numerica (sin valor cuenta como 0)
  | { setRandom: string; max: number } // entero al azar entre 0 y `max`, ambos incluidos
  // Repite `loop` mientras se cumpla `while` (se mira tras cada vuelta; sin el, sin fin). `leave` lo corta.
  | { loop: Script; while?: Condition; label?: string }
  // Sale del bucle `leave` (su `label`; `true`, el mas cercano); con `again`, empieza otra vuelta en vez de salir.
  | { leave: string | true; again?: boolean }
  | { playSfx: string }
  | { startDialogue: string } // tarea 07; espera al final
  | { lockInput: boolean }
  | { emit: string; payload?: unknown } // evento { type: "custom", name, payload }
  | { call: string; args?: unknown } // manejador registrado por el host
  | { focus: FocusRadii; ms?: number } // interpola los radios del foco por capas; espera `ms`
  // Animacion de "player", de un NPC o de un sprite de escena; con `wait`, espera a que acabe.
  | { animate: string; animation: string; wait?: boolean; sceneId?: string; durationMs?: number }
  // Manda un NPC a una posicion (o, con null, a seguir otra vez al jugador); con `wait`, espera a que llegue.
  // Con `sceneId`, `facing` lo deja mirando hacia allí al llegar (fnTurnTo tras un getTo en BASS).
  | { npcWalkTo: string; position: GameVec3 | null; wait?: boolean; sceneId?: string; from?: GameVec3; speed?: number; facing?: NpcFacing }
  | { placePlayer: GameVec3 } // coloca al jugador sin andar (tras una animacion que lo ha desplazado)
  | { playAs: string } // pasa a manejar a otro personaje
  // El jugador se gira hacia `face` y se queda de pie mirando hacia allí (no espera).
  | { face: NpcFacing };

export type Script = Action[];

/** Rama condicional: sin `when` se cumple siempre. */
export type Branch = { when?: Condition; do: Script };

export interface ScriptRun {
  /** Resuelve cuando el guion termina o se cancela (nunca rechaza). */
  done: Promise<"finished" | "cancelled">;
  /** Cancela el guion (en curso o en cola). Idempotente. */
  cancel(): void;
  /** Lo detiene al terminar la accion en curso; `resume` sigue donde se quedo (un personaje cuya sala no se ve). */
  pause(): void;
  resume(): void;
  /**
   * Por donde va: un camino serializable que, en `from` al volver a lanzar el MISMO guion, lo reanuda en la accion en
   * curso (que se repite entera). `null` si no ha empezado o ha terminado.
   */
  position(): number[] | null;
}

/** Constructores: devuelven objetos planos serializables. */
export const act = {
  branch: (...branches: Branch[]): Action => ({ branch: branches }),
  waitForFlag: (name: string, equals: FlagValue = true): Action => ({ waitForFlag: name, equals }),
  waitUntil: (condition: Condition): Action => ({ waitUntil: condition }),
  addFlag: (name: string, by = 1): Action => ({ addFlag: name, by }),
  setRandom: (name: string, max: number): Action => ({ setRandom: name, max }),
  /**
   * Bucle: ronda de un personaje, espera activa o bloque del que salir con `act.leave`. Con `while`, repite mientras
   * se cumpla al acabar cada vuelta. Una vuelta que no espera nada cede el turno al reloj antes de la siguiente.
   */
  loop: (script: Script, options: { while?: Condition; label?: string } = {}): Action => ({ loop: script, ...options }),
  leave: (label: string | true = true, options: { again?: boolean } = {}): Action => ({ leave: label, ...options }),
  /**
   * Dice una frase y espera a que acabe: con voz, lo que dure la grabación (`voice`, o la de su clave); sin ella, `ms` o lo que pida
   * su texto.
   */
  say: (key: string, speaker?: string, line: { voice?: string; ms?: number } = {}): Action =>
    speaker === undefined ? { say: key, ...line } : { say: key, speaker, ...line },
  setFlag: (name: string, value?: FlagValue): Action =>
    value === undefined ? { setFlag: name } : { setFlag: name, value },
  giveItem: (id: string): Action => ({ giveItem: id }),
  removeItem: (id: string): Action => ({ removeItem: id }),
  placeItem: (item: PlacedSceneItem): Action => ({ placeItem: item }),
  removePlacedItem: (id: string): Action => ({ removePlacedItem: id }),
  /**
   * Cambia de escena. Con `transition`, el guion sigue cuando la nueva ya se ve: `cut` corta de golpe (el último fotograma aguanta hasta que
   * está entera) y `fade` pasa por negro, `ms` en cada sentido. Sin él, el telón de siempre y sin esperar.
   */
  changeScene: (sceneId: string, spawnPosition?: GameVec3, options: { transition?: SceneTransitionKind; ms?: number } = {}): Action =>
    ({ changeScene: sceneId, ...(spawnPosition === undefined ? {} : { spawnPosition }), ...options }),
  /** Tapa la escena (de golpe o fundiendo) y espera. Lo que siga ocurre detrás del telón, hasta `uncover`: vestir la sala, colocar a los demás. */
  cover: (kind: SceneTransitionKind, ms?: number): Action => (ms === undefined ? { cover: kind } : { cover: kind, ms }),
  /** Destapa como se tapó, cuando la escena está entera, y espera a que se vea. */
  uncover: (): Action => ({ uncover: true }),
  walkTo: (position: GameVec3, options: { through?: boolean; straight?: boolean } = {}): Action => ({ walkTo: position, ...options }),
  placePlayer: (position: GameVec3): Action => ({ placePlayer: position }),
  /**
   * Pasa a manejar a otro de los `players`, donde se quedó y con lo suyo. Si está en otra escena, cambia a ella (entre `act.cover` y
   * `act.uncover`, si se quiere un fundido).
   */
  playAs: (playerId: string): Action => ({ playAs: playerId }),
  wait: (ms: number): Action => ({ wait: ms }),
  playSfx: (url: string): Action => ({ playSfx: url }),
  lockInput: (locked: boolean): Action => ({ lockInput: locked }),
  emit: (name: string, payload?: unknown): Action =>
    payload === undefined ? { emit: name } : { emit: name, payload },
  call: (name: string, args?: unknown): Action =>
    args === undefined ? { call: name } : { call: name, args },
  startDialogue: (id: string): Action => ({ startDialogue: id }),
  /** Cambia el foco por capas a estos radios (los que falten no cambian) en `ms` (0: de golpe). */
  focus: ({ ms, ...radii }: FocusRadii & { ms?: number }): Action =>
    ms === undefined ? { focus: radii } : { focus: radii, ms },
  /**
   * Reproduce `animation` en `target`: `"player"` (un clip de `CharacterDefinition.actions`), el id de un NPC
   * (igual, con su personaje) o el de un sprite de escena (`SceneSprite.animations`). Con `wait`, el guion
   * sigue cuando acaba (coger algo, empujar un globo); sin él, sigue enseguida (un objeto que cambia de bucle).
   */
  animate: (target: string, animation: string, options: { wait?: boolean; sceneId?: string; durationMs?: number } = {}): Action =>
    ({ animate: target, animation, ...options }),
  /**
   * Manda el NPC `id` a `position` (centro del cuerpo, como `playerSpawn`); con `wait`, el guion sigue cuando
   * llega. Un acompañante (`follow`) se queda allí hasta `npcWalkTo(id, null)`, que lo devuelve al jugador.
   */
  /** Gira al jugador hacia `facing` (de pie, sin andar): como `fnTurnTo` de los juegos clásicos. */
  face: (facing: NpcFacing): Action => ({ face: facing }),
  npcWalkTo: (id: string, position: GameVec3 | null, options: { wait?: boolean; sceneId?: string; from?: GameVec3; speed?: number; facing?: NpcFacing } = {}): Action =>
    ({ npcWalkTo: id, position, ...options }),
};

/** Rama con condicion: `branch(cond.flag("x"), act.say("a"), act.wait(10))`. */
export const branch = (when: Condition, ...actions: Action[]): Branch => ({ when, do: actions });

/** Rama por defecto (sin condicion); ponla la ultima. */
export const otherwise = (...actions: Action[]): Branch => ({ do: actions });
