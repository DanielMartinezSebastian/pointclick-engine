// What a room has besides what is drawn: what can be touched, who is in it, its exits, its floor, its walls and its lights. Where each thing is in the pixels of the room, and what has to be
// written to move it, to make it bigger or to change its outline. Pure.
import type { GameScene, GameVec2, GameVec3, SceneAuthoring, SceneModel } from "@pointclick-engine/engine-core";
import { modelCorners } from "@pointclick-engine/engine-core/advanced";
import { pathOf, readAt, type ContentTree } from "./content";
import { withTouches } from "./touches";

export type Spot = readonly [x: number, y: number];
export interface Box { x: number; y: number; width: number; height: number }
/** A path of the content, and what is written there. */
export type Change = readonly [path: string, value: unknown];
export const THING_KINDS = ["hotspots", "npcs", "transitions", "initialItems", "spawn", "floor", "holes", "areas", "walls", "lights", "particles", "overlays", "planes", "models", "camera"] as const;
export type ThingKind = (typeof THING_KINDS)[number];
/** Where each kind is written, inside its room. */
const PLACES: Partial<Record<ThingKind, readonly string[]>> = { lights: ["lighting", "lights"], particles: ["lighting", "particles"], areas: ["ground", "areas"], holes: ["ground", "walkable", "holes"], floor: ["ground", "walkable"], spawn: ["playerSpawn"], camera: ["camera", "view"] };
/** Those that a room has once, and that have no name of their own. */
export const SINGLE: readonly ThingKind[] = ["spawn", "floor", "camera"];
export interface Thing {
  kind: ThingKind;
  /** In a list whose things have no name (walls, holes), its place in it. */
  id: string;
  path: string;
  /** What it takes of the room, in its pixels. */
  box: Box;
  /** What is dragged: the feet of who stands, the middle of the rest. */
  spot: Spot;
  /** Its corners, if it is not a box. */
  outline?: readonly Spot[];
  /** The place that one goes to before using it. */
  approach?: Spot;
  /** Its size can be changed. */
  sized: boolean;
  /** It is only there when something has happened. */
  conditional: boolean;
}
type Entry = Record<string, unknown> & { id?: string; position?: GameVec3; halfSize?: GameVec3 };
type Kit = SceneAuthoring;
type Room = Pick<GameScene, "ground" | "depthScale" | "pixelArt">;

export const listPath = (room: string, kind: ThingKind) => pathOf("scenes", room, ...(PLACES[kind] ?? [kind]));
const listOf = (tree: ContentTree, room: string, kind: ThingKind) => (readAt(tree, listPath(room, kind)) ?? []) as readonly Entry[];
/** Those that are known by their place in the list. */
const NAMELESS: readonly ThingKind[] = ["walls", "holes", "initialItems"];
const boxOf = (points: readonly Spot[]): Box => { const xs = points.map(([x]) => x), ys = points.map(([, y]) => y), x = Math.min(...xs), y = Math.min(...ys); return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }; };
const middle = ({ x, y, width, height }: Box): Spot => [x + width / 2, y + height / 2];
const two = (n: number) => Math.round(n * 100) / 100, four = (n: number) => Math.round(n * 10000) / 10000;

const feetOf = (kit: Kit, [x, y, z]: GameVec3): Spot => kit.projection.worldToPixel([x, y - (kit.BODY_Y - kit.FEET_Y), z]);
/** A body that stands somewhere else, as high over the floor as it was. */
const standing = (kit: Kit, [, y]: GameVec3, [bx, by]: Spot): GameVec3 => { const up = y - kit.BODY_Y; if (Math.abs(up) < 0.02) return kit.standAt(bx, by); const z = two(kit.projection.floorZ(by, kit.FEET_Y + up)); return [two(kit.projection.viewX(bx)), y, z]; };
const onFloor = (kit: Kit, [x, z]: GameVec2): Spot => kit.projection.worldToPixel([x, kit.FEET_Y, z]);
const toFloor = (kit: Kit, [bx, by]: Spot): GameVec2 => [two(kit.projection.viewX(bx)), kit.floorZ(by)];
/** Something upright, seen from the front. */
const frontOf = (kit: Kit, [x, y, z]: GameVec3, [w, h]: GameVec3): Box => boxOf([kit.projection.worldToPixel([x - w, y + h, z]), kit.projection.worldToPixel([x + w, y - h, z])]);
/** What something takes of the floor. */
const footOf = (kit: Kit, [x, , z]: GameVec3, [w, , d]: GameVec3): Box => boxOf([onFloor(kit, [x - w, z - d]), onFloor(kit, [x + w, z + d])]);
const person = (kit: Kit, room: Room, at: GameVec3, height?: number): Box => { const [x, y] = feetOf(kit, at), tall = kit.projection.heightToPixels(height ?? (room.depthScale ? kit.npcClickBox(room.depthScale, at).halfSize[1] * 2 : 5)); return { x: x - tall * 0.19, y: y - tall, width: tall * 0.38, height: tall }; };

/** Everything that there is in a room to be put somewhere else. */
export function thingsOf(tree: ContentTree, room: string, kit: Kit): Thing[] {
  const scene = tree.scenes[room] as unknown as GameScene | undefined, out: Thing[] = []; if (!scene) return out; const [wide, high] = kit.projection.camera.frame;
  const add = (kind: ThingKind, id: string, box: Box, more: Partial<Thing> = {}, when?: unknown) => out.push({ kind, id, path: SINGLE.includes(kind) ? listPath(room, kind) : `${listPath(room, kind)}/${pathOf(id)}`, box, spot: middle(box), sized: false, conditional: when !== undefined, ...more });
  const each = (kind: ThingKind, what: (entry: Entry, id: string) => void) => listOf(tree, room, kind).forEach((entry, i) => what(entry, NAMELESS.includes(kind) ? String(i) : entry.id!));
  each("hotspots", (one, id) => add("hotspots", id, frontOf(kit, one.position!, one.halfSize!), { sized: true, ...(one.approach ? { approach: feetOf(kit, one.approach as GameVec3) } : {}) }, one.visibleWhen));
  each("npcs", (one, id) => add("npcs", id, person(kit, scene, one.position!, one.height as number | undefined), { spot: feetOf(kit, one.position!), ...(one.approach ? { approach: feetOf(kit, one.approach as GameVec3) } : {}) }, one.visibleWhen));
  each("transitions", (one, id) => add("transitions", id, footOf(kit, one.position!, one.halfSize!), { sized: true }, one.when));
  each("initialItems", (one, id) => { const at = (one.item as { worldPosition: GameVec3 }).worldPosition, [x, y] = kit.projection.worldToPixel(at), size = high * 0.06; add("initialItems", id, { x: x - size / 2, y: y - size / 2, width: size, height: size }, {}, one.when); });
  add("spawn", "spawn", person(kit, scene, scene.playerSpawn), { spot: feetOf(kit, scene.playerSpawn) });
  const { walkable } = scene.ground; if (walkable) { const outline = walkable.outline.map((p) => onFloor(kit, p)); add("floor", "floor", boxOf(outline), { outline }); }
  each("holes", (one, id) => { const outline = (one as unknown as GameVec2[]).map((p) => onFloor(kit, p)); add("holes", id, boxOf(outline), { outline }); });
  each("areas", (one, id) => { const outline = (one.outline as GameVec2[]).map((p) => onFloor(kit, p)); add("areas", id, boxOf(outline), { outline }, one.when); });
  each("walls", (one, id) => add("walls", id, footOf(kit, one.position!, one.halfSize!), { sized: !one.rotationY }, one.when));
  each("lights", (one, id) => { const [x, y] = kit.projection.worldToPixel(one.position!), reach = (one.radius as number) / kit.UNIT; add("lights", id, { x: x - reach, y: y - reach, width: reach * 2, height: reach * 2 }, { sized: true }, one.when); });
  each("particles", (one, id) => add("particles", id, frontOf(kit, one.position!, (one.spread as GameVec3).map((n) => n / 2) as GameVec3), { sized: true }));
  each("models", (one, id) => { const model = one as unknown as SceneModel, outline = modelCorners(model).map((corner) => kit.projection.worldToPixel(corner)); add("models", id, boxOf(outline), { spot: kit.projection.worldToPixel(model.position) }, model.when); });
  if (scene.camera?.view) add("camera", "camera", { x: wide / 2, y: high / 2, width: 0, height: 0 });
  for (const kind of ["overlays", "planes"] as const) each(kind, (one, id) => {
    const mask = one.mask as GameVec2[] | undefined, [x, y, w, h] = (one.rect as [number, number, number, number] | undefined) ?? [0, 0, 1, 1], outline = mask?.map(([u, v]): Spot => [u * wide, v * high]);
    add(kind, id, outline ? boxOf(outline) : { x: x * wide, y: y * high, width: w * wide, height: h * high }, { ...(outline ? { outline } : { sized: true }) }, one.when);
  });
  return out;
}

/** Whoever walks has to have floor under all of the drawn one: the square it is in grows with it. */
function roomFor(tree: ContentTree, room: string, outline: readonly GameVec2[]): Change[] {
  const ground = readAt(tree, pathOf("scenes", room, "ground")) as GameScene["ground"], xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z), wanted = { minX: Math.min(...xs) - 1.55, maxX: Math.max(...xs) + 1.55, minZ: Math.min(...zs) - 1.55, maxZ: Math.max(...zs) + 1.55 };
  return (Object.keys(wanted) as (keyof typeof wanted)[]).flatMap((key): Change[] => ((key.startsWith("min") ? wanted[key] < ground[key] : wanted[key] > ground[key]) ? [[pathOf("scenes", room, "ground", key), two(wanted[key])]] : []));
}

/** Its corners somewhere else. */
export function outlined(tree: ContentTree, room: string, thing: Thing, points: readonly Spot[], kit: Kit): Change[] {
  const [wide, high] = kit.projection.camera.frame;
  if (thing.kind === "planes") return [[`${thing.path}/mask`, points.map(([x, y]) => [four(Math.min(1, Math.max(0, x / wide))), four(Math.min(1, Math.max(0, y / high)))])]];
  const floor = points.map((p) => toFloor(kit, p)); return thing.kind === "floor" ? [[`${thing.path}/outline`, floor], ...roomFor(tree, room, floor)] : [[thing.kind === "areas" ? `${thing.path}/outline` : thing.path, floor]];
}

/** That many pixels away. Each thing goes its own way: who stands goes along the floor, and what hangs stays as far as it was. */
export function movedBy(tree: ContentTree, room: string, thing: Thing, dx: number, dy: number, kit: Kit): Change[] {
  if (thing.outline) return outlined(tree, room, thing, thing.outline.map(([x, y]) => [x + dx, y + dy]), kit);
  const entry = readAt(tree, thing.path) as Entry, { path } = thing, to: Spot = [thing.spot[0] + dx, thing.spot[1] + dy], [wide, high] = kit.projection.camera.frame;
  const hanging = (at: GameVec3): GameVec3 => { const [px, py] = kit.projection.worldToPixel(at), [x, y, z] = kit.projection.pixelToWorld([px + dx, py + dy], at[2]); return [two(x), two(y), z]; };
  switch (thing.kind) {
    case "spawn": return [[path, standing(kit, entry as unknown as GameVec3, to)]];
    case "npcs": return [[`${path}/position`, standing(kit, entry.position!, to)], ...(entry.approach ? [[`${path}/approach`, standing(kit, entry.approach as GameVec3, [thing.approach![0] + dx, thing.approach![1] + dy])] as const] : [])];
    // Going to use it is still going beside it.
    case "hotspots": return [[`${path}/position`, hanging(entry.position!)], ...(entry.approach ? [[`${path}/approach`, standing(kit, entry.approach as GameVec3, [thing.approach![0] + dx, thing.approach![1]])] as const] : [])];
    case "initialItems": { const at = (entry.item as { worldPosition: GameVec3 }).worldPosition; return [[`${path}/item/worldPosition`, Math.abs(at[1] - kit.ITEM_Y) < 0.02 ? kit.itemAt(to[0], to[1]) : hanging(at)]]; }
    case "transitions": case "walls": { const { y } = thing.box, z = two((kit.floorZ(y + dy) + kit.floorZ(y + thing.box.height + dy)) / 2); return [[`${path}/position`, [two(kit.projection.viewX(to[0])), entry.position![1], z]]]; }
    case "lights": case "particles": return [[`${path}/position`, hanging(entry.position!)]];
    // It goes along the floor, as high as it was.
    case "models": return withTouches(tree, path, [[`${path}/position`, [two(kit.projection.viewX(to[0])), entry.position![1], two(kit.projection.floorZ(to[1], entry.position![1]))]]]);
    case "camera": return [];
    default: { const [x, y, w, h] = (entry.rect as number[] | undefined) ?? [0, 0, 1, 1]; return [[`${path}/rect`, inFrame(thing.kind, [x! + dx / wide, y! + dy / high, w!, h!])]]; }
  }
}
/** An overlay has to be in the picture; a plane can leave it. */
const inFrame = (kind: ThingKind, [x, y, w, h]: readonly [number, number, number, number]): number[] => { if (kind !== "overlays") return [x, y, w, h].map(four); const wide = Math.min(1, w), high = Math.min(1, h), left = four(Math.min(1 - wide, Math.max(0, x))), top = four(Math.min(1 - high, Math.max(0, y))); return [left, top, Math.min(four(wide), 1 - left), Math.min(four(high), 1 - top)]; };

/** As big as that box, in the pixels of the room. */
export function sizedTo(tree: ContentTree, thing: Thing, { x, y, width, height }: Box, kit: Kit): Change[] {
  const entry = readAt(tree, thing.path) as Entry, { path, kind } = thing, w = Math.max(1, width), h = Math.max(1, height), [wide, high] = kit.projection.camera.frame, z = entry.position?.[2] ?? 0;
  const upright = (): { position: GameVec3; half: GameVec3 } => { const [x0, y0] = kit.projection.pixelToWorld([x, y + h], z), [x1, y1] = kit.projection.pixelToWorld([x + w, y], z); return { position: [two((x0 + x1) / 2), two((y0 + y1) / 2), z], half: [Math.max(0.05, two((x1 - x0) / 2)), Math.max(0.05, two((y1 - y0) / 2)), 0.5] }; };
  switch (kind) {
    case "hotspots": { const { position, half } = upright(); return [[`${path}/position`, position], [`${path}/halfSize`, [half[0], half[1], entry.halfSize![2]]]]; }
    case "particles": { const { position, half } = upright(); return [[`${path}/position`, position], [`${path}/spread`, [two(half[0] * 2), two(half[1] * 2), (entry.spread as GameVec3)[2]]]]; }
    case "transitions": case "walls": { const zone = kit.floorZone(x, y, x + w, y + h, entry.halfSize![1]); return [[`${path}/position`, [zone.position[0], entry.position![1], zone.position[2]]], [`${path}/halfSize`, zone.halfSize.map((n) => Math.max(0.05, n))]]; }
    case "lights": return [[`${path}/radius`, Math.max(0.1, two((Math.max(w, h) / 2) * kit.UNIT))]];
    case "overlays": case "planes": return thing.outline ? [] : [[`${path}/rect`, inFrame(kind, [x / wide, y / high, w / wide, h / high])]];
    default: return [];
  }
}
/** Where one goes before using it. */
export const approachedAt = (thing: Thing, [x, y]: Spot, kit: Kit): Change[] => (thing.kind === "hotspots" || thing.kind === "npcs" ? [[`${thing.path}/approach`, kit.standAt(x, y)]] : []);

const inside = ([x, y]: Spot, points: readonly Spot[]) => { let odd = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [xi, yi] = points[i]!, [xj, yj] = points[j]!; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd; } return odd; };
/** Those that are only to be seen: they are chosen after the rest. */
export const PICTURED: readonly ThingKind[] = ["overlays", "planes", "particles"];
/** What is there, the smallest first. What fills the picture is only chosen in its list. */
export function under(things: readonly Thing[], [x, y]: Spot, [wide, high]: Spot): Thing[] {
  const near = Math.max(4, high / 40);
  return things.filter(({ kind, box, outline, spot }) => (kind === "lights" ? Math.hypot(x - spot[0], y - spot[1]) < near * 1.5 : outline ? inside([x, y], outline) : x >= box.x - 1 && x <= box.x + box.width + 1 && y >= box.y - 1 && y <= box.y + box.height + 1) && !(box.width >= wide * 0.98 && box.height >= high * 0.98)).sort((a, b) => Number(PICTURED.includes(a.kind)) - Number(PICTURED.includes(b.kind)) || (a.kind === "lights" ? 0 : a.box.width * a.box.height) - (b.kind === "lights" ? 0 : b.box.width * b.box.height));
}
