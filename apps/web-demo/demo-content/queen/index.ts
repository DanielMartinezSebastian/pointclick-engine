// Prueba de *Flight of the Amazon Queen* (freeware, © John Passfield y Steven Stamatiadis): una sala, para ver cómo responde
// el motor antes de portar el juego. Todo sale de `j4.json`, que escribe el extractor a partir de las tablas del juego.
import { act, DEFAULT_SCENE_CAMERA, otherwise, sceneAuthoring, sceneProjection, type GameContent, type GameRuleConfig, type GameSceneConfig, type GameSceneHotspot, type NpcFacing } from "@pointclick-engine/engine-core";
import type { CharacterClip, CharacterDefinition } from "@pointclick-engine/engine-renderer-r3f";
import data from "./j4.json";

/** Píxeles del fondo por píxel del juego: 320x200 en una pantalla 4:3. */
export const SCALE: [number, number] = [5, 6];
export const NATIVE = data.size as [number, number];
const FRAME: [number, number] = [NATIVE[0] * SCALE[0], NATIVE[1] * SCALE[1]];
/** Un ciclo del juego dura 100 ms. */
const FPS = 10;
/** Alto de Joe a escala 100 (píxeles del juego). */
export const JOE_HEIGHT = 59;
const camera = { ...DEFAULT_SCENE_CAMERA, frame: FRAME };
const kit = sceneAuthoring({ camera, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0]) / FRAME[1] / 2 });
export const projection = sceneProjection(camera);
const at = (x: number, y: number) => kit.standAt(x * SCALE[0], y * SCALE[1]);

/** Cuánto mide Joe en cada fila: el juego lo da por rectángulos del suelo; donde coinciden dos, la media. */
function depthScale() {
  const spans: [number, number, number, number][] = [];
  for (let i = 0; i < data.scales.length; i += 2) spans.push([...(data.scales[i] as [number, number]), ...(data.scales[i + 1] as [number, number])]);
  const rows = [...new Set(data.scales.map(([row]) => row!))].sort((a, b) => a - b);
  const points = rows.map((row) => {
    const here = spans.filter(([y0, , y1]) => row >= y0 && row <= y1).map(([y0, s0, y1, s1]) => s0 + ((s1 - s0) * (row - y0)) / Math.max(1, y1 - y0));
    const percent = here.reduce((sum, s) => sum + s, 0) / here.length;
    return { z: kit.floorZ(row * SCALE[1]), height: kit.spriteHeight(JOE_HEIGHT * SCALE[1] * (percent / 100)) };
  });
  return { far: points[0]!, steps: points.slice(1, -1), near: points.at(-1)! };
}

export interface QueenObject { id: string; name: string; box: number[]; stand: number[]; facing: string; exit: boolean; pages: string[]; voices: (string | null)[] }
export const OBJECTS: QueenObject[] = data.objects;
export const QUEEN_START = "queen-j4";

const scene: GameSceneConfig = {
  id: QUEEN_START, label: "queen.room", background: data.background, playerSpawn: at(60, 146),
  ground: kit.groundWalk(data.outline.map(([x, y]) => [x! * SCALE[0], y! * SCALE[1]] as [number, number])),
  pixelArt: { frame: FRAME, scale: SCALE, depthScaled: true, walkSpeed: 60 }, depthScale: depthScale(), hotspotPick: "listOrder", walls: [], interactions: [],
  sprites: data.sprites.map(({ id, foot, frames }) => ({ id, animation: "play", baseZ: kit.floorZ(foot * SCALE[1]), animations: { play: { fps: FPS, loop: true, frames: frames.map(({ image, rect }) => ({ image, rect: rect as [number, number, number, number] })) } } })),
  hotspots: OBJECTS.map(({ id, box: [x0, y0, x1, y1], stand, facing }): GameSceneHotspot => ({
    id, label: `queen.name.${id}`, ...kit.boxOver(x0! * SCALE[0], y0! * SCALE[1], x1! * SCALE[0], y1! * SCALE[1], stand[1]! * SCALE[1]),
    approach: at(stand[0]!, stand[1]!), approachFacing: facing as NpcFacing, verbs: { look: [otherwise(act.say(`queen.${id}`))] },
  })),
};
// El suelo ya es donde el juego deja poner los pies: no hay que separarse de su borde.
scene.ground.walkable!.clearance = [0.05, 0.05];

export const QUEEN_CONTENT: GameContent = { scenes: [scene], items: [] };
export const QUEEN_RULES: GameRuleConfig[] = [
  { key: "queen.room", phrases: ["Waterfall"] },
  ...OBJECTS.flatMap(({ id, name, pages }) => [{ key: `queen.name.${id}`, phrases: [name] }, { key: `queen.${id}`, phrases: [pages.join(" ")] }]),
];

const clip = (frames: string[], fps = FPS): CharacterClip => ({ frames, fps, loop: true });
/** De espaldas no se le ve hablar: se queda quieto. */
const four = (prefix: "" | "stand_" | "talk_", fps?: number) => ({ north: clip(prefix === "talk_" ? data.joe.stand_north : data.joe[`${prefix}north`], fps), south: clip(data.joe[`${prefix}south`], fps), east: clip(data.joe[`${prefix}east`], fps), west: clip(data.joe[`${prefix}west`], fps) });
export const JOE: CharacterDefinition = { id: "joe", clips: { idle: clip(data.joe.stand_south), ...four("") }, stand: four("stand_"), speaking: clip(data.joe.talk_south, 6), speakingByDirection: four("talk_", 6) };
