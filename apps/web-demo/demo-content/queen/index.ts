// *Flight of the Amazon Queen* (freeware, © John Passfield y Steven Stamatiadis): la selva, ocho salas jugables con la lógica del
// juego entero (`logic/`). Las salas salen de `rooms.json`, que escribe el extractor a partir de los datos originales.
import { cond, DEFAULT_SCENE_CAMERA, sceneAuthoring, sceneProjection, type GameContent, type GameSceneConfig, type GameVec3, type SceneSprite } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import data from "./rooms.json";
import { objectKey, TABLES, TEXTS } from "./logic/world";

/** Píxeles del fondo por píxel del juego: 320x200 en una pantalla 4:3. */
export const SCALE: [number, number] = [5, 6];
export const NATIVE: [number, number] = [320, 150];
const FRAME: [number, number] = [NATIVE[0] * SCALE[0], NATIVE[1] * SCALE[1]];
/** Un ciclo del juego dura 100 ms. */
const FPS = 10;
/** Alto de Joe a escala 100 (píxeles del juego). */
export const JOE_HEIGHT = 59;
const camera = { ...DEFAULT_SCENE_CAMERA, frame: FRAME };
const kit = sceneAuthoring({ camera, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0]) / FRAME[1] / 2 });
export const projection = sceneProjection(camera);
/** Los pies en un píxel del juego. */
export const at = (x: number, y: number) => kit.standAt(x * SCALE[0], y * SCALE[1]);
/** El píxel del juego que pisa quien está en `position`. */
export const footAt = (position: GameVec3) => ({ x: Math.round(projection.worldToPixel(position)[0] / SCALE[0]), y: Math.round(projection.floorRow(position[2], kit.FEET_Y) / SCALE[1]) });
/** La profundidad de una fila, para ordenar los dibujos. */
export const depthOf = (row: number) => kit.floorZ(row * SCALE[1]);

/** `person`, `bank`, `stands`, `at`, `scale` e `ink`: quién es, de qué dibujos sale, el de estar de pie, su sitio, su tamaño y el color de su letra. */
export interface RoomSprite { id: string; foot?: number; frames: { image: string; rect: number[] }[]; object?: number; look?: number; person?: string; bank?: string; stands?: number; at?: number[]; scale?: number; ink?: string; state?: number[] }
/** `backstage`: solo sale en escenas, no se puede ir a ella. */
export interface QueenRoom { id: number; backstage?: boolean; name: string; background: string; outline: number[][]; holes: number[][][]; scales: number[][]; sprites: RoomSprite[] }
export const ROOMS = data.rooms as QueenRoom[];
export const VOICES: string[] = data.voices;
export const sceneOf = (room: number) => `queen-${room}`;
export const roomOf = (room: number) => ROOMS.find(({ id }) => id === room);

/** Cuánto mide Joe en cada fila: el juego lo da por rectángulos del suelo; donde coinciden dos, la media. */
function depthScale({ scales }: QueenRoom) {
  const rows = [...new Set(scales.flatMap(([y0, , y1]) => [y0!, y1!]))].sort((a, b) => a - b);
  const points = rows.map((row) => {
    const here = scales.filter(([y0, , y1]) => row >= y0! && row <= y1!).map(([y0, s0, y1, s1]) => s0! + ((s1! - s0!) * (row - y0!)) / Math.max(1, y1! - y0!));
    return { z: kit.floorZ(row * SCALE[1]), height: kit.spriteHeight(JOE_HEIGHT * SCALE[1] * (here.reduce((sum, s) => sum + s, 0) / here.length / 100)) };
  });
  return { far: points[0]!, steps: points.slice(1, -1), near: points.at(-1)! };
}

/** Cuándo se ve un dibujo: su objeto está a la vista con ese aspecto o, si es alguien, la marca le da ese papel. */
function visibleWhen({ object, look, state }: RoomSprite) {
  if (!object) return undefined;
  const here = cond.flag(objectKey(object, "name"), { gte: 1 });
  return look === undefined ? cond.all(here, cond.flag(`q.g${state![0]}`, { equals: state![1]! })) : cond.all(here, cond.flag(objectKey(object, "image"), { equals: look }));
}
const sprite = (s: RoomSprite): SceneSprite => ({
  id: s.id, animation: "play", ...(s.foot === undefined ? {} : { baseZ: kit.floorZ(s.foot * SCALE[1]) }), ...(s.object ? { when: visibleWhen(s) } : {}),
  animations: { play: { fps: FPS, loop: true, frames: s.frames.map(({ image, rect }) => ({ image, rect: rect as [number, number, number, number] })) } },
});
/** Lo que miran los dibujos de una sala: hay que escribirlo al entrar, aunque siga como al principio. */
export const watchedBy = (room: QueenRoom) => ({ objects: [...new Set(room.sprites.flatMap(({ object }) => object ?? []))], slots: [...new Set(room.sprites.flatMap(({ state }) => state?.[0] ?? []))] });

const scaled = (points: number[][]) => points.map(([x, y]) => [x! * SCALE[0], y! * SCALE[1]] as [number, number]);
const scenes = ROOMS.map((room): GameSceneConfig => {
  const ground = kit.groundWalk(scaled(room.outline), room.holes.map(scaled));
  // El suelo ya es donde el juego deja poner los pies: no hay que separarse de su borde.
  ground.walkable = { ...ground.walkable!, clearance: [0.05, 0.05] };
  const [, x0, y0, x1, y1] = TABLES.areas[room.id - 1]![0] ?? [0, 0, 140, NATIVE[0], NATIVE[1]];
  return {
    id: sceneOf(room.id), label: `queen.${room.name}`, background: room.background, playerSpawn: at(Math.round((x0! + x1!) / 2), Math.round((y0! + y1!) / 2)), ground, pixelArt: { frame: FRAME, scale: SCALE, depthScaled: true, walkSpeed: 60 },
    depthScale: depthScale(room), walls: [], interactions: [], sprites: room.sprites.map(sprite),
  };
});
export const QUEEN_CONTENT: GameContent = { scenes, items: [] };

/** La zona del ratón de cada objeto, que no cambia aunque el objeto sea otro. */
export const boxOf = (object: number) => TABLES.boxes[object - 1] as [number, number, number, number];
export const nameOf = (id: number) => TEXTS.names[Math.abs(id) - 1]!;

const { joe } = data, clip = (frames: string[], fps = FPS): CharacterClip => ({ frames, fps, loop: true });
/** De espaldas no se le ve hablar: se queda quieto. */
const four = (prefix: "" | "stand_" | "talk_", fps?: number) => ({ north: clip(prefix === "talk_" ? joe.stand_north : joe[`${prefix}north`], fps), south: clip(joe[`${prefix}south`], fps), east: clip(joe[`${prefix}east`], fps), west: clip(joe[`${prefix}west`], fps) });
export const JOE: CharacterDefinition = { id: "joe", clips: { idle: clip(joe.stand_south), ...four("") }, stand: four("stand_"), speaking: clip(joe.talk_south, 6), speakingByDirection: four("talk_", 6) };
