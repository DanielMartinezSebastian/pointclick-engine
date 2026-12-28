// *Flight of the Amazon Queen* (freeware, © John Passfield y Steven Stamatiadis): las 126 salas del juego. Salen de
// `rooms.json`, que escribe el extractor a partir de los datos originales; la lógica está en `logic/`.
import { cond, sceneAuthoring, type GameContent, type GameSceneConfig, type GameVec3, type SceneSprite, type SceneToneMap } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, sceneProjection } from "@pointclick-engine/engine-core/advanced";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import data from "./rooms.json";
import tones from "./tones.json";
import voices from "./voices.json";
import { objectKey, TABLES, TEXTS, VERBS } from "./logic/world";

/** Píxeles del fondo por píxel del juego: 320x200 en una pantalla 4:3. */
export const SCALE: [number, number] = [5, 6];
/** Lo que se ve de una vez: las salas anchas se desplazan. */
export const VIEW: [number, number] = [320, 150];
/** Un ciclo del juego dura 100 ms. */
const FPS = 10;
/** Alto de Joe a escala 100 (píxeles del juego). */
const JOE_HEIGHT = 59;
export const ASSETS = "/assets/demos/queen";

/** `person`, `bank`, `stands`, `at`, `scale` e `ink`: quién es, de qué dibujos sale, el de estar de pie, su sitio, su tamaño y el color de su letra. */
export interface RoomSprite { id: string; foot?: number; /** No se mueve: solo le cambian los colores. */ still?: boolean; /** [dibujo, pasos que dura, x, y, ancho, alto]. */ draws: [string, number, number, number, number, number][]; object?: number; look?: number; person?: string; bank?: string; stands?: number; at?: number[]; scale?: number; ink?: string; state?: number[] }
/** `backstage`: solo sale en escenas, no se puede ir a ella. `map`: se elige adónde ir, sin Joe. */
export interface QueenRoom { id: number; name: string; backstage?: boolean; map?: boolean; size: [number, number]; outline: number[][]; holes?: number[][][]; scales: number[][]; sprites: RoomSprite[] }
export const ROOMS = data.rooms as unknown as QueenRoom[];
export const VOICES: string[] = voices;
export const sceneOf = (room: number) => `queen-${room}`;
export const roomOf = (room: number) => ROOMS[room - 1];

/** De píxeles del juego al mundo y al revés, en un encuadre de `columns` x `rows`. */
function frameKit(columns: number, rows: number) {
  const frame: [number, number] = [columns * SCALE[0], rows * SCALE[1]], camera = { ...DEFAULT_SCENE_CAMERA, frame };
  const kit = sceneAuthoring({ camera, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * frame[0]) / frame[1] / 2 }), projection = sceneProjection(camera);
  return {
    kit, frame,
    /** Los pies en un píxel del juego. */
    at: (x: number, y: number) => kit.standAt(x * SCALE[0], y * SCALE[1]),
    /** El píxel del juego que pisa quien está en `position`. */
    footAt: (position: GameVec3) => ({ x: Math.round(projection.worldToPixel(position)[0] / SCALE[0]), y: Math.round(projection.floorRow(position[2], kit.FEET_Y) / SCALE[1]) }),
    /** La profundidad de una fila, para ordenar los dibujos. */
    depthOf: (row: number) => kit.floorZ(row * SCALE[1]),
  };
}
const kits = new Map<string, ReturnType<typeof frameKit>>();
/** Las medidas de una sala. */
export function placeOf(room: number) {
  const size = roomOf(room)?.size ?? VIEW, key = size.join();
  let kit = kits.get(key);
  if (!kit) kits.set(key, kit = frameKit(...size));
  return kit;
}

/** Filas por debajo de la sala: allí Joe mide lo que su dibujo, que es la referencia del motor. */
const BEYOND = 400;
/** Cuánto mide Joe: el juego lo da por rectángulos del suelo, que son las zonas. Fuera de ellos, la media de los de esa fila. */
function depthScale({ id, scales }: QueenRoom) {
  const { kit, depthOf, at } = placeOf(id), sized = (percent: number) => kit.spriteHeight((JOE_HEIGHT * SCALE[1] * percent) / 100), rows = [...new Set(scales.flatMap(([y0, , y1]) => [y0!, y1!]))].sort((a, b) => a - b);
  const points = rows.map((row) => {
    const here = scales.filter(([y0, , y1]) => row >= y0! && row <= y1!).map(([y0, s0, y1, s1]) => s0! + ((s1! - s0!) * (row - y0!)) / Math.max(1, y1! - y0!));
    return { z: depthOf(row), height: sized(here.reduce((sum, s) => sum + s, 0) / here.length) };
  });
  const zones = (TABLES.areas[id - 1] ?? []).map(([, x0, y0, x1, y1], i) => {
    const [top, a, bottom, b] = scales[i]!, [left, , far] = at(x0! - 0.5, y0! - 0.5), [right, , near] = at(x1! + 0.5, y1! + 0.5);
    return { area: [left, far, right, near] as [number, number, number, number], far: { z: depthOf(top!), height: sized(a!) }, near: { z: depthOf(bottom!), height: sized(b!) } };
  });
  return { far: points[0]!, steps: points.slice(1), near: { z: depthOf(rows.at(-1)! + BEYOND), height: sized(100) }, zones };
}

/** Cuándo se ve un dibujo: su objeto está a la vista con ese aspecto o, si es alguien, la marca le da ese papel. */
function visibleWhen({ object, look, state }: RoomSprite) {
  const here = cond.flag(objectKey(object!, "name"), { gte: 1 });
  return look === undefined ? cond.all(here, cond.flag(`q.g${state![0]}`, { equals: state![1]! })) : cond.all(here, cond.flag(objectKey(object!, "image"), { equals: look }));
}
/** En la misma fila, Joe se pinta antes que los demás: queda detrás. */
export const BEHIND = 0.5;
function sprite(room: QueenRoom, s: RoomSprite): SceneSprite {
  const [columns, rows] = room.size;
  const frames = s.draws.flatMap(([name, hold, x, y, w, h]) => Array.from({ length: hold }, () => ({ image: `${ASSETS}/r${room.id}/${name}.png`, rect: [x / columns, y / rows, w / columns, h / rows] as [number, number, number, number] })));
  return { id: s.id, animation: "play", ...(s.foot === undefined ? {} : { baseZ: placeOf(room.id).depthOf(s.foot + BEHIND) }), ...(s.object ? { when: visibleWhen(s) } : {}), animations: { play: { fps: FPS, loop: true, frames } } };
}
/** Lo que miran los dibujos de una sala: hay que escribirlo al entrar, aunque siga como al principio. */
export const watchedBy = (room: QueenRoom) => ({ objects: [...new Set(room.sprites.flatMap(({ object }) => object ?? []))], slots: [...new Set(room.sprites.flatMap(({ state }) => state?.[0] ?? []))] });

/** La luz de cada sala sobre Joe. Las casillas vienen agrupadas: «12a3b» son doce del primer tono y tres del segundo. */
export const TONES = Object.fromEntries(Object.entries(tones as unknown as Record<string, { columns: number; map: string; tones: [number, number, number][] }>).map(([room, { columns, map, tones }]): [string, SceneToneMap] =>
  [room, { cell: [4, 4], columns, tones, map: map.replace(/([0-9]+)([a-h])/g, (_, n, tone) => String(tone.charCodeAt(0) - 97).repeat(Number(n))) }]));

const scaled = (points: number[][]) => points.map(([x, y]) => [x! * SCALE[0], y! * SCALE[1]] as [number, number]);
const scenes = ROOMS.map((room): GameSceneConfig => {
  const { kit, at, frame } = placeOf(room.id), ground = kit.groundWalk(scaled(room.outline), (room.holes ?? []).map(scaled));
  // El suelo ya es donde el juego deja poner los pies: no hay que separarse de su borde.
  ground.walkable = { ...ground.walkable!, clearance: [0.05, 0.05] };
  const [x, y] = room.outline[0]!;
  return {
    id: sceneOf(room.id), label: `queen.${room.name}`, background: `${ASSETS}/r${room.id}/back.png`, playerSpawn: at(x!, y!), ground,
    pixelArt: { frame, scale: SCALE, depthScaled: true, walkSpeed: 60, playerTones: TONES[room.id] }, depthScale: depthScale(room), walls: [], interactions: [], sprites: room.sprites.map((s) => sprite(room, s)),
  };
});
export const QUEEN_CONTENT: GameContent = { scenes, items: [], verbs: VERBS };

/** La zona del ratón de cada objeto, que no cambia aunque el objeto sea otro. */
export const boxOf = (object: number) => TABLES.boxes[object - 1] as [number, number, number, number];
export const nameOf = (id: number) => TEXTS.names[Math.abs(id) - 1] ?? "";
export const iconOf = (frame: number) => `${ASSETS}/ui/item-${frame}.png`;

/** Joe con su ropa, en calzoncillos o de bailarina: el orden es el de la marca del juego. */
export const COATS = ["joe", "joeu", "joed"] as const;
type Frames = Record<"north" | "south" | "east" | "west" | `stand_${"north" | "south" | "east" | "west"}`, string[]>;
const clip = (frames: string[]): CharacterClip => ({ frames, fps: FPS, loop: true });
const four = (joe: Frames, prefix: "" | "stand_") => ({ north: clip(joe[`${prefix}north`]), south: clip(joe[`${prefix}south`]), east: clip(joe[`${prefix}east`]), west: clip(joe[`${prefix}west`]) });
export const JOES = COATS.map((coat): CharacterDefinition => { const joe = (data.joe as unknown as Record<string, Frames>)[coat]!; return { id: coat, clips: { idle: clip(joe.stand_south), ...four(joe, "") }, stand: four(joe, "stand_") }; });
