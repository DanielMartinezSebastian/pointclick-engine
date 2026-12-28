// Piezas comunes de las salas importadas de la ampliación (rooms.json): escala, suelo, máscaras y objetos.
import { act, cond, otherwise, sceneAuthoring, type Action, type Branch, type Condition, type GameSceneConfig, type GameSceneHotspot, type NpcFacing } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { BASS_HOVER } from "../bass-ref";
import { GRID_CLEARANCE } from "../bass-opening/ids";
import rooms from "./rooms.json";

export const FRAME: [number, number] = [1600, 1152];
export const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: FRAME }, groundHalfWidth: DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0] / FRAME[1] / 2 });
/** Pies en el píxel nativo (x, y): coordenadas del juego menos 128. */
export const at = (x: number, y: number) => kit.standAt(x * 5, y * 6);
/** Suelo de una sala. La rejilla del juego ya cuenta con el ancho de Foster: se anda hasta casi su borde. */
export const gridGround = (outline: number[][]) => {
  const ground = kit.groundWalk(outline.map(([x, y]): [number, number] => [x! * 5, y! * 6]));
  return { ...ground, walkable: { ...ground.walkable, clearance: GRID_CLEARANCE } };
};
export const say = (...ids: number[]): Action[] => ids.map((id) => act.say(`t.${id}`));
export const line = (speaker: "player" | "joey" | "jobsworth" | "reich", id: number) => act.say(`t.${id}`, speaker);
export const player = (name: string) => act.animate("player", name, { wait: true });
export const shrug = () => player("shrug");
/** Un ciclo del juego son 80 ms (`gameSpeed` de sky.cpp). */
export const cycles = (n: number) => act.wait(n * 80);

export type Box = [number, number, number, number];
export type HoverWhen = { flag?: string; notFlag?: string };
export interface Behaviour {
  look: Branch[]; use: Branch[]; when?: HoverWhen; area?: Box; exit?: "left" | "right";
  approach?: [number, number, NpcFacing?];
}
export const hoverCondition = (when: HoverWhen): Condition => cond.all(...[
  when.flag ? cond.flag(when.flag) : null, when.notFlag ? cond.not(cond.flag(when.notFlag)) : null,
].filter((c): c is Condition => c !== null));

/** Suelo, máscaras y creador de objetos de una sala; cada objeto registra también su zona de cursor, en orden de lista. */
export function importedRoom(key: keyof typeof rooms.rooms, sceneId: string) {
  const r = rooms.rooms[key];
  const ground = gridGround(r.walk.outline);
  const base = {
    background: r.background, ground, pixelArt: { frame: FRAME, scale: [5, 6] as [number, number] },
    // Entre cajas solapadas gana la primera, como en las listas de ratón del juego.
    hotspotPick: "listOrder", walls: [], interactions: [],
    planes: r.masks.map(({ id, file, box: [x0, y0, x1, y1], baseY }) => ({ id, image: file,
      rect: [x0! / 320, y0! / 192, (x1! - x0!) / 320, (y1! - y0!) / 192], depth: 0, baseZ: kit.floorZ(baseY! * 6), receivesLight: false })),
  } satisfies Partial<GameSceneConfig>;
  const hot = (id: string, behaviour: Behaviour): GameSceneHotspot => {
    const obj = r.objects.find((o) => o.id === id);
    if (!obj) throw new Error(`Objeto no importado: ${id}`);
    const area = behaviour.area ?? obj.box as Box;
    // Algunas salidas originales miden 300 px de alto: fuera de la pantalla, el clic no las alcanzaría.
    const [x0, y0, x1, y1] = [Math.max(0, area[0]), Math.max(0, area[1]), Math.min(320, area[2]), Math.min(191, area[3])];
    const [ax, ay, facing] = behaviour.approach ?? ("approach" in obj ? obj.approach as [number, number, NpcFacing?] : []);
    const { when } = behaviour;
    (BASS_HOVER[sceneId] ??= []).push({ box: area, label: `t.${obj.name}`, hotspotId: id, ...when, ...(behaviour.exit ? { exit: behaviour.exit } : {}) });
    return {
      id, label: `t.${obj.name}`, ...kit.boxOver(x0 * 5, y0 * 6, x1 * 5, y1 * 6, y1 * 6),
      ...(ax !== undefined && ay !== undefined ? { approach: at(ax, ay), approachExact: true, ...(facing ? { approachFacing: facing } : {}) } : {}),
      ...(behaviour.exit ? { walkInto: true } : {}),
      verbs: { look: behaviour.look, use: behaviour.use }, useItemDefault: [otherwise(shrug())],
      ...(when ? { visibleWhen: hoverCondition(when) } : {}),
    };
  };
  return { ground, base, hot };
}
