// A room with its depth: where each thing is in the world, and what has to be written to take it somewhere else, to turn it or to make it bigger. It is the same room as in `room.ts`, seen
// from any side. Pure.
import type { GameScene, GameVec2, GameVec3, GroundArea, SceneAuthoring, SceneLight, SceneModel, ScenePlane } from "@pointclick-engine/engine-core";
import { areaHeightAt, characterHeightAt, modelCorners, modelOutline, modelPoint } from "@pointclick-engine/engine-core/advanced";
import type { Piece } from "../stage/stage";
import { pathOf, readAt, type ContentTree } from "./content";
import { listPath, outlined, type Change, type Thing, type ThingKind } from "./room";
import { withTouches } from "./touches";

export type BodyKind = ThingKind | "target" | "piece";
type Three = readonly [x: boolean, y: boolean, z: boolean];
/** How it is seen. */
export type Form =
  | { what: "box"; half: GameVec3; turn: number }
  | { what: "outline"; points: readonly GameVec2[]; /** How high each corner is. */ heights: readonly number[]; closed: boolean }
  | { what: "person"; height: number }
  | { what: "light"; reach: number; colour: string; cone: { direction: GameVec3; angle: number } | null }
  | { what: "card"; /** Its corners, and where each one is in its picture. */ corners: readonly { at: GameVec3; uv: GameVec2 }[]; image: string }
  | { what: "model"; corners: readonly GameVec3[]; outline: readonly GameVec2[] | null }
  | { what: "camera"; target: GameVec3; fov: number }
  | { what: "point" };
export interface Body {
  kind: BodyKind; id: string;
  /** In the content; that of a piece is `piece:<id>`. */
  path: string;
  /** Where its arrows are: the feet of who stands, the foot of a model, the middle of the rest. */
  at: GameVec3;
  form: Form;
  /** Degrees around each axis. */
  turn: GameVec3;
  /** Along which axes it is moved, turned and made bigger. */
  moves: Three; turns: Three; sizes: Three;
  /** Where one goes before using it. */
  approach?: GameVec3;
  conditional: boolean;
}
type Kit = SceneAuthoring;
type Entry = Record<string, unknown> & { id?: string; position?: GameVec3; halfSize?: GameVec3; rotationY?: number; when?: unknown };
/** From the feet to the middle of the body, that is what is written. */
const BODY = 0.95;
const ALL: Three = [true, true, true], NONE: Three = [false, false, false], UPRIGHT: Three = [false, true, false], STILL: GameVec3 = [0, 0, 0];
const two = (n: number) => Math.round(n * 100) / 100 || 0, four = (n: number) => Math.round(n * 10000) / 10000 || 0, round = (at: GameVec3) => at.map(two) as GameVec3, sum = (a: GameVec3, b: GameVec3) => a.map((n, i) => two(n + b[i]!)) as GameVec3, less = (a: GameVec3, b: GameVec3) => a.map((n, i) => n - b[i]!) as GameVec3;
const degrees = (radians: number) => (radians * 180) / Math.PI, radians = (turned: number) => (turned * Math.PI) / 180;
/** Which way each one looks, in degrees around y. */
const FACES = { south: 0, east: 90, north: 180, west: 270 } as const, facingOf = (degrees: number) => (Object.keys(FACES) as (keyof typeof FACES)[])[Math.round((((degrees % 360) + 360) % 360) / 90) % 4]!;
const NAMELESS: readonly ThingKind[] = ["walls", "holes", "initialItems"];

/** A room that is not seen with the fixed camera of the painted ones: it has its own, or nothing painted. */
export const hasVolume = (scene: unknown): boolean => { const room = scene as Partial<GameScene> | undefined; return Boolean(room && (room.camera?.view || room.background === "")); };
/** How high the feet are. */
export const feetOf = (scene: Pick<GameScene, "ground">) => scene.ground.y + 0.2;
/** What somebody measures there. */
export const tallAt = (scene: Pick<GameScene, "depthScale">, z: number, x?: number): number => (scene.depthScale ? characterHeightAt(scene.depthScale, z, x) : 5);
/** Where the floor ends and the wall at the back begins, and its front edge. */
export function depthsOf(scene: GameScene, kit: Kit): { back: number; front: number } {
  const outline = scene.ground.walkable?.outline, back = outline?.length ? Math.min(...outline.map(([, z]) => z)) : scene.ground.minZ + 1.55;
  return { back, front: hasVolume(scene) ? scene.ground.maxZ : kit.projection.floorZ(kit.projection.camera.frame[1], kit.FEET_Y) };
}

/** A painted plane stands at its line of the floor; without one, against the back wall or in front of everything. */
const planeZ = (plane: Pick<ScenePlane, "baseZ" | "depth">, { back, front }: { back: number; front: number }) => plane.baseZ ?? ((plane.depth ?? 0) < 0 ? back + plane.depth * 10 : (plane.depth ?? 0) > 0 ? front + 1 : back);
const cornersOf = ([x, y, w, h]: readonly number[]): GameVec2[] => [[x!, y! + h!], [x! + w!, y! + h!], [x! + w!, y!], [x!, y!]];
/** Something painted, standing in the room: where it is seen from the front, it covers what it covers in the picture. */
function card(kit: Kit, { image, rect, mask }: { image?: string; rect?: readonly number[]; mask?: readonly GameVec2[] }, background: string, z: number): { at: GameVec3; form: Form } {
  const [wide, high] = kit.projection.camera.frame, [rx, ry, rw, rh] = rect ?? [0, 0, 1, 1], points = mask && mask.length > 2 ? mask : cornersOf([rx!, ry!, rw!, rh!]);
  const corners = points.map(([x, y]) => ({ at: kit.projection.pixelToWorld([x * wide, y * high], z), uv: (image ? [(x - rx!) / rw!, 1 - (y - ry!) / rh!] : [x, 1 - y]) as GameVec2 })), middle = (i: number) => (Math.min(...corners.map(({ at }) => at[i]!)) + Math.max(...corners.map(({ at }) => at[i]!))) / 2;
  return { at: [middle(0), middle(1), z], form: { what: "card", corners, image: image ?? background } };
}
const middleOf = (points: readonly GameVec2[]): GameVec2 => [0, 1].map((i) => (Math.min(...points.map((p) => p[i]!)) + Math.max(...points.map((p) => p[i]!))) / 2) as GameVec2;

/** Everything that there is in a room, where it is in the world. */
export function bodiesOf(tree: ContentTree, room: string, kit: Kit): Body[] {
  const scene = tree.scenes[room] as unknown as GameScene | undefined, out: Body[] = []; if (!scene) return out; const feet = feetOf(scene), depths = depthsOf(scene, kit);
  const add = (kind: BodyKind, id: string, path: string, at: GameVec3, form: Form, more: Partial<Body> = {}, when?: unknown) => out.push({ kind, id, path, at, form, turn: STILL, moves: ALL, turns: NONE, sizes: NONE, conditional: when !== undefined, ...more });
  const each = (kind: ThingKind, what: (entry: Entry, id: string, path: string) => void) => ((readAt(tree, listPath(room, kind)) ?? []) as readonly Entry[]).forEach((entry, i) => { const id = NAMELESS.includes(kind) ? String(i) : entry.id!; what(entry, id, `${listPath(room, kind)}/${pathOf(id)}`); });
  const box = (entry: Entry): { form: Form; turn: GameVec3 } => ({ form: { what: "box", half: entry.halfSize!, turn: entry.rotationY ?? 0 }, turn: [0, degrees(entry.rotationY ?? 0), 0] }), floor = (points: readonly GameVec2[], high = feet): Form => ({ what: "outline", points, heights: points.map(() => high), closed: false });
  const stood = ([x, y, z]: GameVec3): GameVec3 => [x, y - BODY, z], coming = (entry: Entry) => (entry.approach ? { approach: stood(entry.approach as GameVec3) } : {});
  each("hotspots", (one, id, path) => add("hotspots", id, path, one.position!, box(one).form, { turn: box(one).turn, turns: UPRIGHT, sizes: ALL, ...coming(one) }, one.visibleWhen));
  each("npcs", (one, id, path) => { const at = stood(one.position!); add("npcs", id, path, at, { what: "person", height: (one.height as number | undefined) ?? tallAt(scene, at[2], at[0]) }, { ...coming(one), turn: [0, FACES[(one.facing as keyof typeof FACES | undefined) ?? "south"], 0], turns: UPRIGHT }, one.visibleWhen); });
  each("transitions", (one, id, path) => add("transitions", id, path, one.position!, { what: "box", half: one.halfSize!, turn: 0 }, { sizes: ALL }, one.when));
  each("initialItems", (one, id, path) => add("initialItems", id, path, (one.item as { worldPosition: GameVec3 }).worldPosition, { what: "box", half: [0.25, 0.25, 0.25], turn: 0 }, {}, one.when));
  { const at = stood(scene.playerSpawn); add("spawn", "spawn", listPath(room, "spawn"), at, { what: "person", height: tallAt(scene, at[2], at[0]) }); }
  const { walkable } = scene.ground; if (walkable) { const [x, z] = middleOf(walkable.outline); add("floor", "floor", listPath(room, "floor"), [x, feet, z], floor(walkable.outline), { moves: [true, false, true] }); }
  each("holes", (one, id, path) => { const points = one as unknown as GameVec2[], [x, z] = middleOf(points); add("holes", id, path, [x, feet, z], { ...floor(points), closed: true } as Form, { moves: [true, false, true] }); });
  each("areas", (one, id, path) => { const area = one as unknown as GroundArea, [x, z] = middleOf(area.outline), heights = area.outline.map(([px, pz]) => feet + areaHeightAt(area, px, pz)); add("areas", id, path, [x, feet + areaHeightAt(area, x, z), z], { what: "outline", points: area.outline, heights, closed: Boolean(area.blocked) }, { moves: [true, typeof area.height !== "object", true] }, area.when); });
  each("walls", (one, id, path) => add("walls", id, path, one.position!, box(one).form, { turn: box(one).turn, turns: UPRIGHT, sizes: ALL }, one.when));
  each("lights", (one, id, path) => { const light = one as unknown as SceneLight; add("lights", id, path, light.position, { what: "light", reach: light.radius, colour: light.color, cone: light.kind === "spot" ? { direction: light.direction ?? [0, -1, 0], angle: light.angle ?? Math.PI / 3 } : null }, { turns: light.kind === "spot" ? [true, false, true] : NONE, sizes: ALL }, light.when); });
  each("particles", (one, id, path) => add("particles", id, path, one.position!, { what: "box", half: (one.spread as GameVec3).map((n) => n / 2) as GameVec3, turn: 0 }, { sizes: ALL }));
  each("models", (entry, id, path) => { const model = entry as unknown as SceneModel; add("models", id, path, model.position, { what: "model", corners: modelCorners(model), outline: modelOutline(model) }, { turn: model.rotation ?? STILL, turns: ALL, sizes: ALL }, model.when); });
  for (const kind of ["overlays", "planes"] as const) each(kind, (one, id, path) => { const plane = one as unknown as ScenePlane, z = kind === "planes" ? planeZ(plane, depths) : depths.back, made = card(kit, plane, scene.background, z); add(kind, id, path, made.at, made.form, { moves: [true, true, kind === "planes" && plane.baseZ !== undefined] }, plane.when); });
  const view = scene.camera?.view; if (view) { const path = listPath(room, "camera"); add("camera", "camera", path, view.position, { what: "camera", target: view.target, fov: view.fov ?? 42 }); add("target", "target", `${path}/target`, view.target, { what: "point" }); }
  return out;
}

/** A piece of the editor, that stands in the room as anything else that is painted. `row`: how far it is, in the floor. */
export function bodyOfPiece(piece: Piece, pose: { image: string; rect: readonly number[] }, kit: Kit): Body {
  const z = kit.projection.floorZ(piece.depthRow ?? piece.y, kit.FEET_Y), [, , , high] = pose.rect, made = card(kit, pose, "", z), [x, y] = kit.projection.pixelToWorld([piece.x, piece.y], z);
  return { kind: "piece", id: piece.id, path: `piece:${piece.id}`, at: [x, Math.min(y, made.at[1] + high!), z], form: made.form, turn: [0, -piece.angle, 0], moves: piece.locked ? NONE : ALL, turns: piece.locked || piece.kind !== "model" ? NONE : UPRIGHT, sizes: piece.locked ? NONE : ALL, conditional: false };
}
/** Where a piece has to be to stand there: whatever changes its depth leaves it where it is seen. */
export function pieceAt(piece: Piece, body: Body, to: GameVec3, kit: Kit): { x: number; y: number; depthRow?: number } {
  const moved = (i: number) => Math.abs(to[i]! - body.at[i]!) > 0.005, [x, y] = kit.projection.worldToPixel([to[0], to[1], body.at[2]]), from = kit.projection.worldToPixel(body.at);
  return { x: Math.round(piece.x + x - from[0]), y: Math.round(piece.y + y - from[1]), ...(moved(2) ? { depthRow: Math.round(kit.projection.floorRow(to[2], kit.FEET_Y)) } : piece.depthRow === undefined ? {} : { depthRow: piece.depthRow }) };
}

/** Takes it there. Whoever goes to use it still goes beside it. */
export function carried(tree: ContentTree, room: string, body: Body, to: GameVec3, kit: Kit): Change[] {
  const { kind, path, moves } = body, [dx, dy, dz] = less(to, body.at).map((n, i) => (moves[i] ? n : 0)) as GameVec3; if (!dx && !dy && !dz) return [];
  const by = (at: GameVec3, up = dy): GameVec3 => sum(at, [dx, up, dz]), entry = readAt(tree, path) as Entry, scene = tree.scenes[room] as unknown as GameScene, [wide, high] = kit.projection.camera.frame;
  switch (kind) {
    case "spawn": case "target": return [[path, by(entry as unknown as GameVec3)]];
    case "camera": { const view = entry as unknown as { position: GameVec3; target: GameVec3 }; return [[`${path}/position`, by(view.position)]]; }
    case "npcs": case "hotspots": return [[`${path}/position`, by(entry.position!)], ...(entry.approach ? [[`${path}/approach`, by(entry.approach as GameVec3, kind === "npcs" ? dy : 0)] as const] : [])];
    case "initialItems": return [[`${path}/item/worldPosition`, by((entry.item as { worldPosition: GameVec3 }).worldPosition)]];
    case "models": return withTouches(tree, path, [[`${path}/position`, by(entry.position!)]]);
    case "transitions": case "walls": case "lights": case "particles": return [[`${path}/position`, by(entry.position!)]];
    case "floor": case "holes": case "areas": {
      const points = (body.form as { points: readonly GameVec2[] }).points.map(([x, z]): GameVec2 => [two(x + dx), two(z + dz)]), height = (entry as { height?: unknown }).height;
      if (kind !== "areas") return reshaped(tree, room, body, points, kit);
      const sloped = typeof height === "object" && height !== null ? (height as { from: GameVec2; to: GameVec2; heights: GameVec2 }) : null, shift = ([x, z]: GameVec2): GameVec2 => [two(x + dx), two(z + dz)];
      return [[`${path}/outline`, points], ...(sloped ? [[`${path}/height`, { ...sloped, from: shift(sloped.from), to: shift(sloped.to) }] as const] : dy ? [[`${path}/height`, two(((height as number | undefined) ?? 0) + dy)] as const] : [])];
    }
    case "overlays": case "planes": {
      const plane = entry as unknown as ScenePlane, across = dx / kit.UNIT / wide, down = (-dy * kit.projection.cos) / kit.UNIT / high, changes: Change[] = [];
      if (dx || dy) { if (plane.mask) changes.push([`${path}/mask`, plane.mask.map(([x, y]) => [four(x + across), four(y + down)])]); if (plane.rect || !plane.mask) { const [x, y, w, h] = plane.rect ?? [0, 0, 1, 1], inside = (n: number, size: number) => (kind === "planes" ? n : Math.min(1 - size, Math.max(0, n))); changes.push([`${path}/rect`, [inside(x + across, w), inside(y + down, h), w, h].map(four)]); } }
      if (dz && plane.baseZ !== undefined) changes.push([`${path}/baseZ`, two(plane.baseZ + dz)]); return changes;
    }
    default: return scene ? [] : [];
  }
}

/** A direction, turned as three turns things: first around z, then y and last x. */
const turned = (direction: GameVec3, by: GameVec3) => modelPoint({ position: STILL, rotation: by }, direction);
/** Turns it until those degrees. A light that is a cone turns them from where it points now. */
export function rotated(tree: ContentTree, body: Body, to: GameVec3): Change[] {
  const { kind, path, turns, turn } = body, wanted = to.map((n, i) => (turns[i] ? two(n) : turn[i]!)) as GameVec3; if (!turns.some(Boolean) || wanted.every((n, i) => n === turn[i])) return [];
  if (kind === "models") return withTouches(tree, path, [[`${path}/rotation`, wanted]]); if (kind === "npcs") { const facing = facingOf(wanted[1]); return facing === facingOf(turn[1]) ? [] : [[`${path}/facing`, facing]]; }
  if (kind === "hotspots" || kind === "walls") return [[`${path}/rotationY`, four(radians(wanted[1]))]];
  return body.form.what === "light" && body.form.cone ? [[`${path}/direction`, turned((readAt(tree, path) as SceneLight).direction ?? [0, -1, 0], wanted).map(four)]] : [];
}

/** As many times as big, along each axis. */
export function grown(tree: ContentTree, body: Body, by: GameVec3): Change[] {
  const { kind, path, sizes } = body, times = by.map((n, i) => (sizes[i] ? Math.max(0.01, Math.abs(n)) : 1)) as GameVec3; if (times.every((n) => n === 1)) return []; const entry = readAt(tree, path) as Entry, scaled = (size: GameVec3, least = 0.05) => size.map((n, i) => Math.max(least, two(n * times[i]!))) as GameVec3;
  switch (kind) {
    // A plain shape is that big; something that was brought keeps saying what it measured.
    case "models": { const model = entry as unknown as SceneModel; if (!model.src) return withTouches(tree, path, [[`${path}/size`, scaled(model.size ?? [1, 1, 1])]]); const { scale = 1 } = model, was = typeof scale === "number" ? ([scale, scale, scale] as GameVec3) : scale, next = was.map((n, i) => Math.max(0.0001, four(n * times[i]!))) as GameVec3, one = next.every((n) => Math.abs(n - next[0]) < 0.0002) ? next[0] : next; return withTouches(tree, path, typeof scale === typeof one ? [[`${path}/scale`, one]] : [[path, { ...model, scale: one }]]); }
    case "hotspots": case "walls": case "transitions": return [[`${path}/halfSize`, scaled(entry.halfSize!)]];
    case "particles": return [[`${path}/spread`, scaled(entry.spread as GameVec3)]];
    case "lights": { const most = times.reduce((a, b) => (Math.abs(b - 1) > Math.abs(a - 1) ? b : a)); return [[`${path}/radius`, Math.max(0.1, two((entry.radius as number) * most))]]; }
    default: return [];
  }
}

/** Its corners somewhere else, in (x, z) of the world. */
export function reshaped(tree: ContentTree, room: string, body: Body, points: readonly GameVec2[], kit: Kit): Change[] {
  const { kind, path } = body, next = points.map(([x, z]): GameVec2 => [two(x), two(z)]);
  if (kind === "models") return [[`${path}/solid`, unturned(readAt(tree, path) as SceneModel, next)]];
  if (kind !== "floor" && kind !== "holes" && kind !== "areas") return [];
  // `outlined` also makes room for the floor in the square it is in; in its pixels, and back, nothing is lost that is bigger than a hundredth.
  const thing = { kind, path, outline: next } as unknown as Thing, seen = next.map(([x, z]) => kit.projection.worldToPixel([x, kit.FEET_Y, z])); return outlined(tree, room, thing, seen, kit).map(([where, value]): Change => (Array.isArray(value) ? [where, next] : [where, value]));
}
/** An outline of the floor, as the model came: before it was turned and scaled. */
function unturned(model: SceneModel, points: readonly GameVec2[]): GameVec2[] {
  const [ox, , oz] = modelPoint(model, [0, 0, 0]), [ax, , az] = modelPoint(model, [1, 0, 0]), [bx, , bz] = modelPoint(model, [0, 0, 1]), a = ax - ox, b = bx - ox, c = az - oz, d = bz - oz, all = a * d - b * c; if (Math.abs(all) < 1e-9) return [...points];
  return points.map(([x, z]) => [four((d * (x - ox) - b * (z - oz)) / all), four((a * (z - oz) - c * (x - ox)) / all)]);
}
/** The place where one goes before using it. */
export const approachedFrom = (body: Body, at: GameVec3): Change[] => (body.kind === "hotspots" || body.kind === "npcs" ? [[`${body.path}/approach`, round([at[0], at[1] + BODY, at[2]])]] : []);
/** The middle and the size of what a body takes, to look at it whole. */
export function extentOf({ at, form }: Body): { middle: GameVec3; reach: number } {
  const points: GameVec3[] = form.what === "box" ? [less(at, form.half), sum(at, form.half)] : form.what === "outline" ? form.points.map(([x, z], i) => [x, form.heights[i]!, z]) : form.what === "person" ? [at, [at[0], at[1] + form.height, at[2]]] : form.what === "card" ? form.corners.map((one) => one.at) : form.what === "model" ? [...form.corners] : [at];
  const ends = [0, 1, 2].map((i) => [Math.min(...points.map((p) => p[i]!)), Math.max(...points.map((p) => p[i]!))] as const); return { middle: ends.map(([a, b]) => (a + b) / 2) as GameVec3, reach: Math.max(1.5, Math.hypot(...ends.map(([a, b]) => b - a)) / 2) };
}

export type Backdrop = readonly { at: GameVec3; uv: GameVec2 }[][];
/** The picture of a painted room, taken to its floor and to the wall at the back: seen from the front, it is the picture. */
export function backdropOf(scene: GameScene, kit: Kit): Backdrop {
  if (!scene.background || hasVolume(scene)) return []; const { back } = depthsOf(scene, kit), [wide, high] = kit.projection.camera.frame, row = Math.max(0, Math.min(high, kit.projection.floorRow(back, kit.FEET_Y)));
  const quad = (top: number, bottom: number, z?: number) => ([[0, bottom], [wide, bottom], [wide, top], [0, top]] as const).map(([x, y]) => ({ at: kit.projection.pixelToWorld([x, y], z ?? kit.projection.floorZ(y, kit.FEET_Y)), uv: [x / wide, 1 - y / high] as GameVec2 }));
  // What is painted further away than the wall (a sea, a sky) is painted over the picture: the wall is behind it.
  const far = Math.min(back, ...(scene.planes ?? []).map((plane) => planeZ(plane, depthsOf(scene, kit)) - 0.3)); return [quad(row, high), quad(0, row, far)];
}
