import { sceneSpace, type GameSceneConfig, type GameVec2, type GameVec3 } from "@pointclick-engine/engine-core";
import { entityKey, entityPath, getIn, type DocPath, type EntityRef } from "./commands";
import { sceneFromLayout, type EntityKind, type SceneDoc, type SceneLogic } from "./sceneDoc";

/**
 * How each thing is dragged in the game view:
 * - `point`: lights, particles and targets: they keep their depth (they move on the plane of the screen).
 * - `body`: NPCs and the start: their feet go along the floor.
 * - `item`: items: along the floor; one on top of something keeps its depth.
 * - `floor-box`: exits and walls: their base goes along the floor, at the same height.
 * - `box`: hotspots: like `point`, with their box.
 */
export type Anchor = "point" | "body" | "item" | "floor-box" | "box";

export interface Placement {
  ref: EntityRef;
  key: string;
  /** Path of the position in the document (the one `move` changes). */
  path: DocPath;
  position: GameVec3;
  anchor: Anchor;
  /** Half extents of the box (hotspots, exits, walls, targets) or of the volume (particles). */
  halfSize?: GameVec3;
}

const ANCHORS: Partial<Record<EntityKind, Anchor>> = {
  light: "point", particles: "point", interaction: "box", hotspot: "box", npc: "body", spawn: "body", item: "item",
  transition: "floor-box", wall: "floor-box",
};

const space = sceneSpace();
const projection = space.kit.projection;
const standing = (p: GameVec3) => Math.abs(p[1] - space.kit.BODY_Y) < 1e-3;

/** Everything that has a position in the document, in the order of the hierarchy. */
export function placements(doc: SceneDoc): Placement[] {
  const out: Placement[] = [];
  const add = (kind: EntityKind, id: string, entity: { position?: GameVec3; worldPosition?: GameVec3; halfSize?: GameVec3; spread?: GameVec3 }) => {
    const ref = { kind, id };
    const base = entityPath(doc, ref)!;
    const field = kind === "item" ? "worldPosition" : "position";
    const position = entity[field];
    if (!position) return;
    const halfSize = entity.halfSize ?? (entity.spread && (entity.spread.map((v) => v / 2) as GameVec3));
    // A body that does not tread the floor (the Programmer, high up) moves like a point.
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

/** Where the handle of each thing is drawn, in pixels of the background (bodies, by the feet; floor boxes, by their base). */
export function handlePixel(p: Placement): GameVec2 {
  if (p.anchor === "body") return space.toPixels(p.position, "body").px;
  if (p.anchor === "floor-box" && p.halfSize) return projection.worldToPixel([p.position[0], p.position[1] - p.halfSize[1], p.position[2]]);
  return projection.worldToPixel(p.position);
}

/** The new position on dropping the handle at `pixel` (pixels of the background, camera at rest), rounded to hundredths. */
export function dragTo(p: Placement, pixel: GameVec2): GameVec3 {
  const [, y, z] = p.position;
  switch (p.anchor) {
    case "body":
      return round(space.toWorld({ px: pixel }, "body"));
    case "item":
      // On the floor, along the floor; on top of something (the flashlight on the crates), at its depth.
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

/** The eight corners of a box, in pixels of the background (to draw it). */
export function boxPixels([x, y, z]: GameVec3, [w, h, d]: GameVec3): GameVec2[] {
  return [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => projection.worldToPixel([x + a * w, y + b * h, z + c * d]))));
}
export const BOX_EDGES: readonly [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** A point of the floor (x, z of the walkable area) in pixels of the background. */
export const floorPixel = ([x, z]: GameVec2): GameVec2 => projection.worldToPixel([x, space.kit.FEET_Y, z]);

/** The document without what is hidden in the hierarchy (the eye): what is seen in the views. The document does not change. */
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
 * The scene the game view paints: whatever is visible of the document with its logic, and the camera still at the authoring frame (without
 * following), so that the markers match the pixels of the background.
 */
export function previewScene(doc: SceneDoc, logic: SceneLogic, hidden: ReadonlySet<string>): GameSceneConfig {
  const scene = sceneFromLayout(logic, JSON.parse(JSON.stringify(withoutHidden(doc, hidden))) as SceneDoc);
  if (scene.camera?.follow) scene.camera = { ...scene.camera, follow: undefined };
  return scene;
}

/** The flags of the conditions of a scene: what can be switched on to see its states (open door…). */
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

/** The entity as it is in the document. */
export const entityOf = (doc: SceneDoc, ref: EntityRef): unknown => {
  const path = entityPath(doc, ref);
  return path ? getIn(doc, path) : undefined;
};

/** A polygon that is edited by dragging its vertices: where it is in the document, and how to go to pixels. */
export interface EditablePolygon {
  key: string;
  label: string;
  path: DocPath;
  points: GameVec2[];
  /** `floor`: x, z of the floor (walkable area); `frame`: normalised to the frame (masks). */
  space: "floor" | "frame";
  closed: boolean;
  /** Routes of living layers: they are in coordinates of the image of the plane (`rect`), not of the frame. */
  rect?: [number, number, number, number];
  /**
   * How a new list of points is written. By default, the points at `path`. A living route also writes its widths (`change` says which vertex was
   * added or removed, to keep one width per point).
   */
  encode?: (points: GameVec2[], change?: { insert?: number; remove?: number }) => { path: DocPath; value: unknown };
}

/** Writes the points of a polygon (through its `encode` if it has one). */
export const encodePolygon = (polygon: EditablePolygon, points: GameVec2[], change?: { insert?: number; remove?: number }) =>
  polygon.encode ? polygon.encode(points, change) : { path: polygon.path, value: points };

const W = 1920, H = 1080;
const r4 = (n: number) => Math.round(n * 10000) / 10000;

/** A point of the polygon in pixels of the background. */
export const polygonPixel = (polygon: Pick<EditablePolygon, "space" | "rect">, p: GameVec2): GameVec2 => {
  if (polygon.space === "floor") return floorPixel(p);
  const [rx, ry, rw, rh] = polygon.rect ?? [0, 0, 1, 1];
  return [(rx + p[0] * rw) * W, (ry + p[1] * rh) * H];
};

/** A pixel of the background as a point of the polygon (on the floor, or normalised and inside the frame). */
export function polygonPoint(polygon: Pick<EditablePolygon, "space" | "rect">, [px, py]: GameVec2): GameVec2 {
  if (polygon.space === "frame" && polygon.rect) {
    const [rx, ry, rw, rh] = polygon.rect;
    return [r4((px / W - rx) / rw), r4((py / H - ry) / rh)];
  }
  if (polygon.space === "frame") return [r4(Math.min(1, Math.max(0, px / W))), r4(Math.min(1, Math.max(0, py / H)))];
  const z = projection.floorZ(py, space.kit.FEET_Y);
  return [Math.round(projection.pixelToWorld([px, py], z)[0] * 100) / 100, Math.round(z * 100) / 100];
}

/** The polygons of the selection that can be edited in the game view. */
export function editablePolygons(doc: SceneDoc, key: string | null): EditablePolygon[] {
  if (!key) return [];
  const at = key.indexOf(":");
  const kind = key.slice(0, at), id = key.slice(at + 1);
  const out: EditablePolygon[] = [];
  if (kind === "ground" && doc.ground.walkable) {
    out.push({ key: "outline", label: "zona transitable", path: ["ground", "walkable", "outline"], points: doc.ground.walkable.outline, space: "floor", closed: true });
    doc.ground.walkable.holes?.forEach((hole, i) => out.push({ key: `hole-${i}`, label: `hueco ${i + 1}`, path: ["ground", "walkable", "holes", i], points: hole, space: "floor", closed: true }));
  }
  if (kind === "plane") {
    const index = doc.planes?.findIndex((p) => p.id === id) ?? -1;
    const plane = index >= 0 ? doc.planes![index]! : undefined;
    if (plane?.mask) out.push({ key: "mask", label: "máscara", path: ["planes", index, "mask"], points: plane.mask, space: "frame", closed: true });
    // Routes of the living layer (flow and glyphs): in coordinates of the image; the width of each point goes with it.
    for (const which of ["flow", "glyphs"] as const) {
      const route = plane?.living?.[which]?.path;
      if (!plane || !route) continue;
      const routePath: DocPath = ["planes", index, "living", which, "path"];
      out.push({ key: `living-${which}`, label: which === "flow" ? "cauce" : "ruta de glifos", path: [...routePath, "points"], points: route.points,
        space: "frame", closed: false, rect: plane.rect ?? [0, 0, 1, 1],
        encode: (points, change) => {
          let widths = route.widths?.slice();
          if (widths && change?.insert !== undefined) widths.splice(change.insert, 0, widths[change.insert - 1] ?? widths[0] ?? 0);
          if (widths && change?.remove !== undefined) widths.splice(change.remove, 1);
          if (widths && widths.length !== points.length) widths = undefined;
          return { path: routePath, value: widths ? { ...route, points, widths } : { ...route, points } };
        } });
    }
    if (plane && typeof plane.castShadow === "object" && plane.castShadow.silhouette) {
      out.push({ key: "silhouette", label: "silueta de la sombra", path: ["planes", index, "castShadow", "silhouette"], points: plane.castShadow.silhouette, space: "frame", closed: true });
    }
  }
  if (kind === "shadow-wall") {
    const index = doc.lighting?.shadowWalls?.findIndex((w) => w.id === id) ?? -1;
    const wall = index >= 0 ? doc.lighting!.shadowWalls![index]! : undefined;
    if (wall) {
      out.push({ key: "mask", label: "máscara", path: ["lighting", "shadowWalls", index, "mask"], points: wall.mask, space: "frame", closed: true });
      out.push({ key: "base", label: "línea de pie", path: ["lighting", "shadowWalls", index, "base"], points: wall.base, space: "frame", closed: false });
    }
  }
  return out;
}

/** Moving several things by the same offset in pixels: each one its own way (`dragTo`). */
export function moveByPixels(list: readonly Placement[], delta: GameVec2): { placement: Placement; position: GameVec3 }[] {
  return list.map((placement) => {
    const [x, y] = handlePixel(placement);
    return { placement, position: dragTo(placement, [x + delta[0], y + delta[1]]) };
  });
}

/** An editing handle of the selection: where it is drawn, and which value it leaves on being dropped at a pixel. */
export interface EditHandle {
  id: string;
  label: string;
  pixel: GameVec2;
  /** Where the guide line comes from (the owner), if it has one. */
  from?: GameVec2;
  shape: "square" | "diamond" | "circle";
  apply(pixel: GameVec2): { path: DocPath; value: unknown };
}

const min5 = (n: number) => Math.max(0.05, Math.round(Math.abs(n) * 100) / 100);

/** The handles for size, radius, direction, corners and approach of the entity `key`. */
export function editHandles(doc: SceneDoc, key: string | null): EditHandle[] {
  if (!key) return [];
  const at = key.indexOf(":");
  const kind = key.slice(0, at) as EntityKind, id = key.slice(at + 1);
  const base = entityPath(doc, { kind, id });
  if (!base) return [];
  const entity = getIn(doc, base) as Record<string, unknown> | undefined;
  // Whatever is not in this document (the flashlight is in the settings of the adventure) has no handles.
  if (!entity || typeof entity !== "object" || Array.isArray(entity)) return [];
  const out: EditHandle[] = [];
  const P = (p: GameVec3) => projection.worldToPixel(p);

  // Boxes: width (x), and height (y) or depth (z) depending on whether they go along the floor; those on the floor grow without leaving it.
  const box = ["hotspot", "transition", "wall", "interaction"].includes(kind) ? entity as { position: GameVec3; halfSize: GameVec3 } : undefined;
  if (box?.position && box.halfSize) {
    const [cx, cy, cz] = box.position, [hx, hy, hz] = box.halfSize;
    const floor = ANCHORS[kind] === "floor-box";
    const bottom = cy - hy;
    for (const sign of [1, -1]) {
      out.push({ id: `size-x${sign > 0 ? "+" : "-"}`, label: "ancho", shape: "square", pixel: P([cx + sign * hx, floor ? bottom : cy, cz]),
        apply: (px) => ({ path: [...base, "halfSize"], value: [min5(projection.pixelToWorld(px, cz)[0] - cx), hy, hz] }) });
    }
    if (floor) {
      out.push({ id: "size-z", label: "profundidad", shape: "square", pixel: P([cx, bottom, cz + hz]),
        apply: (px) => ({ path: [...base, "halfSize"], value: [hx, hy, min5(projection.floorZ(px[1], bottom) - cz)] }) });
      out.push({ id: "size-y", label: "alto", shape: "square", pixel: P([cx, cy + hy, cz]),
        apply: (px) => {
          const top = projection.pixelToWorld(px, cz)[1];
          const half = min5((top - bottom) / 2);
          return { path: base, value: { ...entity, position: [cx, Math.round((bottom + half) * 100) / 100, cz], halfSize: [hx, half, hz] } };
        } });
    } else {
      for (const sign of [1, -1]) {
        out.push({ id: `size-y${sign > 0 ? "+" : "-"}`, label: "alto", shape: "square", pixel: P([cx, cy + sign * hy, cz]),
          apply: (px) => ({ path: [...base, "halfSize"], value: [hx, min5(projection.pixelToWorld(px, cz)[1] - cy), hz] }) });
      }
    }
  }

  // Rectangles of the frame (planes with an image and no mask, layers): by the corners, with the opposite one fixed.
  const rect = (kind === "overlay" || (kind === "plane" && !entity.mask)) ? (entity.rect as [number, number, number, number] | undefined) ?? [0, 0, 1, 1] : undefined;
  if (rect) {
    const [x, y, w, h] = rect;
    const corners: GameVec2[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    corners.forEach((corner, i) => {
      const opposite = corners[(i + 2) % 4]!;
      out.push({ id: `corner-${i}`, label: "esquina", shape: "square", pixel: [corner[0] * W, corner[1] * H],
        apply: ([px, py]) => {
          const [ax, ay] = [r4(px / W), r4(py / H)];
          const x0 = Math.min(ax, opposite[0]), y0 = Math.min(ay, opposite[1]);
          return { path: [...base, "rect"], value: [x0, y0, r4(Math.max(0.005, Math.abs(ax - opposite[0]))), r4(Math.max(0.005, Math.abs(ay - opposite[1])))] };
        } });
    });
  }

  // Lights: radius (to the right), direction of the spotlight and size of the area.
  if (kind === "light") {
    const light = entity as { position: GameVec3; radius: number; kind: string; direction?: GameVec3; size?: [number, number] };
    const [lx, ly, lz] = light.position;
    out.push({ id: "radius", label: "radio", shape: "circle", pixel: P([lx + light.radius, ly, lz]), from: P(light.position),
      apply: (px) => ({ path: [...base, "radius"], value: Math.max(0.1, Math.round(Math.abs(projection.pixelToWorld(px, lz)[0] - lx) * 100) / 100) }) });
    if (light.kind === "spot") {
      const d = light.direction ?? [0, -1, 0];
      const len = Math.hypot(d[0], d[1], d[2]) || 1;
      const reach = Math.min(light.radius, 3);
      out.push({ id: "direction", label: "dirección", shape: "diamond", from: P(light.position),
        pixel: P([lx + (d[0] / len) * reach, ly + (d[1] / len) * reach, lz + (d[2] / len) * reach]),
        apply: (px) => {
          const [wx, wy] = projection.pixelToWorld(px, lz);
          const v: GameVec3 = [wx - lx, wy - ly, d[2] / len];
          const n = Math.hypot(...v) || 1;
          return { path: [...base, "direction"], value: v.map((c) => Math.round((c / n) * 1000) / 1000) };
        } });
    }
    if (light.kind === "area") {
      const [sw, sh] = light.size ?? [2, 2];
      out.push({ id: "area", label: "tamaño", shape: "square", pixel: P([lx + sw / 2, ly + sh / 2, lz]),
        apply: (px) => {
          const [wx, wy] = projection.pixelToWorld(px, lz);
          return { path: [...base, "size"], value: [min5(2 * (wx - lx)), min5(2 * (wy - ly))] };
        } });
    }
  }

  // Scale by depth: the far line and the near one, draggable along the floor (the height, in the inspector).
  if (kind === "depth-scale") {
    for (const end of ["far", "near"] as const) {
      const point = entity[end] as { z: number; height: number } | undefined;
      if (!point) continue;
      const row = projection.floorRow(point.z, space.kit.FEET_Y);
      out.push({ id: `depth-${end}`, label: end === "far" ? "fila lejana" : "fila cercana", shape: "diamond", pixel: [80, row], from: [1840, row],
        apply: ([, py]) => ({ path: [...base, end, "z"], value: Math.round(projection.floorZ(py, space.kit.FEET_Y) * 100) / 100 }) });
    }
  }

  // Where David goes before acting (hotspots and NPCs).
  const approach = entity.approach as GameVec3 | undefined;
  if (approach && (kind === "hotspot" || kind === "npc")) {
    const owner = placements(doc).find((p) => p.key === key);
    out.push({ id: "approach", label: "acercamiento", shape: "diamond", pixel: space.toPixels(approach, "body").px, from: owner ? handlePixel(owner) : undefined,
      apply: (px) => ({ path: [...base, "approach"], value: round(space.toWorld({ px }, "body")) }) });
  }
  return out;
}
