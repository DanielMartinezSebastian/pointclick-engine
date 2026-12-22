import { sceneSpace, type GameSceneConfig, type GameVec2, type GameVec3 } from "@pointclick-engine/engine-core";
import { entityKey, entityPath, getIn, type DocPath, type EntityRef } from "./commands";
import { sceneFromLayout, type EntityKind, type SceneDoc, type SceneLogic } from "./sceneDoc";

/**
 * Cómo se arrastra cada cosa en la vista de juego (21.08):
 * - `point`: luces, partículas y dianas: conservan su profundidad (se mueven en el plano de la pantalla).
 * - `body`: NPCs y el inicio: sus pies van por el suelo.
 * - `item`: ítems: por el suelo; uno subido a algo conserva su profundidad.
 * - `floor-box`: salidas y muros: su base va por el suelo, a la misma altura.
 * - `box`: hotspots: como `point`, con su caja.
 */
export type Anchor = "point" | "body" | "item" | "floor-box" | "box";

export interface Placement {
  ref: EntityRef;
  key: string;
  /** Ruta de la posición en el documento (la que cambia `move`). */
  path: DocPath;
  position: GameVec3;
  anchor: Anchor;
  /** Semiextensiones de la caja (hotspots, salidas, muros, dianas) o del volumen (partículas). */
  halfSize?: GameVec3;
}

const ANCHORS: Partial<Record<EntityKind, Anchor>> = {
  light: "point", particles: "point", interaction: "box", hotspot: "box", npc: "body", spawn: "body", item: "item",
  transition: "floor-box", wall: "floor-box",
};

const space = sceneSpace();
const projection = space.kit.projection;
const standing = (p: GameVec3) => Math.abs(p[1] - space.kit.BODY_Y) < 1e-3;

/** Todo lo que tiene posición en el documento, en el orden de la jerarquía. */
export function placements(doc: SceneDoc): Placement[] {
  const out: Placement[] = [];
  const add = (kind: EntityKind, id: string, entity: { position?: GameVec3; worldPosition?: GameVec3; halfSize?: GameVec3; spread?: GameVec3 }) => {
    const ref = { kind, id };
    const base = entityPath(doc, ref)!;
    const field = kind === "item" ? "worldPosition" : "position";
    const position = entity[field];
    if (!position) return;
    const halfSize = entity.halfSize ?? (entity.spread && (entity.spread.map((v) => v / 2) as GameVec3));
    // Un cuerpo que no pisa el suelo (el Programador, en lo alto) se mueve como un punto.
    const anchor = ANCHORS[kind] === "body" && !standing(position) ? "point" : ANCHORS[kind]!;
    out.push({ ref, key: entityKey(ref), path: [...base, field], position, anchor, ...(halfSize ? { halfSize } : {}) });
  };
  out.push({ ref: { kind: "spawn", id: "spawn" }, key: "spawn:spawn", path: ["playerSpawn"], position: doc.playerSpawn, anchor: standing(doc.playerSpawn) ? "body" : "point" });
  for (const w of doc.walls) add("wall", w.id, w);
  for (const i of doc.interactions) add("interaction", i.id, i);
  for (const t of doc.transitions ?? []) add("transition", t.id, t);
  for (const h of doc.hotspots ?? []) add("hotspot", h.id, h);
  for (const n of doc.npcs ?? []) add("npc", n.id, n);
  for (const item of doc.items ?? []) add("item", item.id, item);
  for (const l of doc.lighting?.lights ?? []) add("light", l.id, l);
  for (const p of doc.lighting?.particles ?? []) add("particles", p.id, p);
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const round = (v: GameVec3): GameVec3 => [r2(v[0]), r2(v[1]), r2(v[2])];

/** Dónde se dibuja el tirador de cada cosa, en píxeles del fondo (los cuerpos, por los pies; las cajas del suelo, por su base). */
export function handlePixel(p: Placement): GameVec2 {
  if (p.anchor === "body") return space.toPixels(p.position, "body").px;
  if (p.anchor === "floor-box" && p.halfSize) return projection.worldToPixel([p.position[0], p.position[1] - p.halfSize[1], p.position[2]]);
  return projection.worldToPixel(p.position);
}

/** La posición nueva al soltar el tirador en `pixel` (píxeles del fondo, cámara en reposo), redondeada a centésimas. */
export function dragTo(p: Placement, pixel: GameVec2): GameVec3 {
  const [, y, z] = p.position;
  switch (p.anchor) {
    case "body":
      return round(space.toWorld({ px: pixel }, "body"));
    case "item":
      // En el suelo, por el suelo; subido a algo (la linterna sobre las cajas), a su profundidad.
      return Math.abs(y - space.kit.ITEM_Y) < 1e-3 ? round(space.toWorld({ px: pixel }, "item")) : round(projection.pixelToWorld(pixel, z));
    case "floor-box": {
      const base = y - (p.halfSize?.[1] ?? 0);
      const nz = projection.floorZ(pixel[1], base);
      return round([projection.pixelToWorld(pixel, nz)[0], y, nz]);
    }
    default:
      return round(projection.pixelToWorld(pixel, z));
  }
}

/** Las ocho esquinas de una caja, en píxeles del fondo (para dibujarla). */
export function boxPixels([x, y, z]: GameVec3, [w, h, d]: GameVec3): GameVec2[] {
  return [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => projection.worldToPixel([x + a * w, y + b * h, z + c * d]))));
}
export const BOX_EDGES: readonly [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Un punto del suelo (x, z de la zona transitable) en píxeles del fondo. */
export const floorPixel = ([x, z]: GameVec2): GameVec2 => projection.worldToPixel([x, space.kit.FEET_Y, z]);

/** El documento sin lo oculto en la jerarquía (el ojo): lo que se ve en las vistas. El documento no cambia. */
export function withoutHidden(doc: SceneDoc, hidden: ReadonlySet<string>): SceneDoc {
  if (hidden.size === 0) return doc;
  const keep = (kind: EntityKind) => <T extends { id: string }>(list: T[] | undefined) => list?.filter((e) => !hidden.has(entityKey({ kind, id: e.id })));
  return {
    ...doc,
    walls: keep("wall")(doc.walls)!,
    interactions: keep("interaction")(doc.interactions)!,
    transitions: keep("transition")(doc.transitions),
    hotspots: keep("hotspot")(doc.hotspots),
    npcs: keep("npc")(doc.npcs),
    items: keep("item")(doc.items),
    overlays: keep("overlay")(doc.overlays),
    planes: keep("plane")(doc.planes),
    atmosphere: keep("atmosphere")(doc.atmosphere),
    lighting: doc.lighting && {
      ...doc.lighting,
      lights: keep("light")(doc.lighting.lights),
      particles: keep("particles")(doc.lighting.particles),
      shadowWalls: keep("shadow-wall")(doc.lighting.shadowWalls),
    },
  };
}

/**
 * La escena que pinta la vista de juego: lo visible del documento con su lógica, y la cámara quieta en el
 * encuadre de autor (sin seguimiento), para que los marcadores casen con los píxeles del fondo.
 */
export function previewScene(doc: SceneDoc, logic: SceneLogic, hidden: ReadonlySet<string>): GameSceneConfig {
  const scene = sceneFromLayout(logic, JSON.parse(JSON.stringify(withoutHidden(doc, hidden))) as SceneDoc);
  if (scene.camera?.follow) scene.camera = { ...scene.camera, follow: undefined };
  return scene;
}

/** Las flags de las condiciones de una escena: lo que se puede activar para ver sus estados (puerta abierta…). */
export function flagsOf(logic: SceneLogic): string[] {
  const found = new Set<string>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (k === "flag" && typeof v === "string") found.add(v);
        else walk(v);
      }
    }
  };
  walk(logic);
  return [...found].sort();
}

/** La entidad tal como está en el documento. */
export const entityOf = (doc: SceneDoc, ref: EntityRef): unknown => {
  const path = entityPath(doc, ref);
  return path ? getIn(doc, path) : undefined;
};
