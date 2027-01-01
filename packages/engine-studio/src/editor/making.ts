// What is new in a game: rooms, things to touch, people, exits, objects and conversations. Each one is a list of what has to be written, that is done and undone as one. Pure.
import type { DialogueNode, GameScene, GameVec2, GameVec3, SceneAuthoring, SceneModel, SceneShape } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";
import { gridOf } from "../stage/native";
import { pathOf, readAt, type ContentTree } from "./content";
import { depthsOf, feetOf, hasVolume, tallAt } from "./space";
import { listPath, type Change, type Spot, type ThingKind } from "./room";
import { touchesOf } from "./touches";

/** What was made: where it is, and what has to be written. */
export interface Made { path: string; id: string; changes: Change[] }
type Entry = Record<string, unknown> & { id: string };

const slug = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
/** A name for the game to know it by: that of whoever asks, if nobody has it. */
export function freeId(wanted: string, taken: Iterable<string>): string { const all = new Set(taken), base = slug(wanted) || "thing"; for (let n = 1; ; n++) { const id = n > 1 ? `${base}-${n}` : base; if (!all.has(id)) return id; } }
/** Written, wherever it goes: if what it is in is not there yet, with it. */
export function written(tree: ContentTree, names: readonly string[], value: unknown): Change {
  let at = names.length - 1, out = value; while (at > 2 && readAt(tree, pathOf(...names.slice(0, at))) === undefined) { out = { [names[at]!]: out }; at--; } return [pathOf(...names.slice(0, at + 1)), out];
}
/** A text, in every language of the game if it is new; if not, only in that one. */
export function phrased(tree: ContentTree, key: string, text: string, locale: string): Change[] {
  const languages = Object.keys(tree.texts), known = languages.some((one) => tree.texts[one]![key] !== undefined); return (known ? languages.filter((one) => one === locale) : languages).map((one) => [pathOf("texts", one, key), text]);
}
/** A key that no text has. */
export function freeKey(tree: ContentTree, base: string): string { const taken = new Set(Object.values(tree.texts).flatMap(Object.keys)); if (!taken.has(base)) return base; for (let n = 2; ; n++) if (!taken.has(`${base}.${n}`)) return `${base}.${n}`; }

const NAMES: Record<Exclude<ThingKind, "spawn" | "floor" | "camera">, readonly [es: string, en: string]> = { hotspots: ["Cosa", "Thing"], npcs: ["Persona", "Person"], transitions: ["Salida", "Exit"], initialItems: ["Objeto", "Item"], holes: ["Hueco", "Hole"], areas: ["Zona", "Area"], walls: ["Muro", "Wall"], lights: ["Luz", "Light"], particles: ["Polvo", "Dust"], overlays: ["Imagen", "Picture"], planes: ["Plano", "Plane"], models: ["Modelo", "Model"] };
export type Makeable = keyof typeof NAMES;
export const MAKEABLE = Object.keys(NAMES) as Makeable[];
export interface Wanted { name?: string; id?: string; /** In the pixels of the room; in the middle if it is not said. */ at?: Spot; /** Or on its floor, in the world. */ place?: GameVec3; /** A plain volume, or what a model that was brought is. */ model?: Partial<SceneModel>; /** What it is drawn with. */ image?: string; /** The room that an exit goes to. */ to?: string; /** The object that is laid. */ item?: string; character?: string }

/** Something else in a room. */
export function madeThing(tree: ContentTree, room: string, kind: Makeable, kit: SceneAuthoring, { name, id: wished, at, place, model, image, to, item, character }: Wanted, locale: string): Result<Made> {
  const scene = tree.scenes[room] as unknown as GameScene | undefined; if (!scene) return failed("no-such-room", `There is no room "${room}".`); const [wide, high] = kit.projection.camera.frame, [x, y] = at ?? [wide / 2, high * 0.75], list = (readAt(tree, listPath(room, kind)) ?? []) as readonly Entry[], called = name?.trim() || NAMES[kind][locale.startsWith("es") ? 0 : 1];
  // What can be touched and who can be talked to share their names.
  const taken = kind === "hotspots" || kind === "npcs" ? [...(scene.hotspots ?? []), ...(scene.npcs ?? [])].map(({ id }) => id) : list.map((one) => one.id), id = wished ?? freeId(called, taken); if (taken.includes(id)) return failed("id-taken", `There is already "${id}" in this room.`);
  const names = ["scenes", room, ...namesIn(kind)], entry = (value: Record<string, unknown>, more: readonly Change[] = []): Result<Made> => (kind === "lights" || kind === "particles") && readAt(tree, pathOf("scenes", room, "lighting")) === undefined ? done({ id, path: pathOf(...names, id), changes: [[pathOf("scenes", room, "lighting"), { ...DARK, [kind]: [{ id, ...value }] }]] }) : done({ id, path: pathOf(...names, id), changes: [...more, readAt(tree, pathOf(...names)) === undefined ? written(tree, names, [{ id, ...value }]) : [pathOf(...names, id), { id, ...value }]] });
  const last = (value: unknown): Result<Made> => done({ id: String(list.length), path: pathOf(...names, list.length), changes: [written(tree, names, [...list, value])] });
  const key = freeKey(tree, `name.${id}`), saying = () => phrased(tree, key, called, locale), w = wide / 16, h = high / 8, floor = kit.standAt(x, Math.max(y, high * 0.55));
  // With volume there are no pixels to go by: a place of its floor, and the size of whoever walks there.
  if (place || hasVolume(scene) || kind === "models") { const made = inSpace(scene, kind, place ?? (at && !hasVolume(scene) ? feetAt(floor) : middleOf(scene, kit))); if (made) return made === "last" ? last(volumes()) : entry({ ...(kind === "hotspots" ? { label: key } : kind === "npcs" ? { name: key, characterId: character ?? charactersOf(tree)[0] ?? "person" } : {}), ...made }, kind === "hotspots" || kind === "npcs" ? saying() : []); }
  function volumes(): unknown { const [px, , pz] = place ?? middleOf(scene!, kit), tall = tallAt(scene!, pz, px), ring = (w: number, d: number): GameVec2[] => [[px - w, pz - d], [px + w, pz - d], [px + w, pz + d], [px - w, pz + d]].map((p) => p.map(two) as GameVec2); return kind === "holes" ? ring(tall * 0.4, tall * 0.3) : { position: [two(px), two(scene!.ground.y + tall * 0.6), two(pz)], halfSize: [two(tall * 0.8), two(tall * 0.6), two(tall * 0.08)], rotationY: 0 }; }
  function inSpace(room: GameScene, what: Makeable, [px, py, pz]: GameVec3): Record<string, unknown> | "last" | null {
    const tall = tallAt(room, pz, px), up = (n: number): GameVec3 => [two(px), two(py + n), two(pz)], ring = (w: number, d: number): GameVec2[] => [[px - w, pz - d], [px + w, pz - d], [px + w, pz + d], [px - w, pz + d]].map((p) => p.map(two) as GameVec2);
    switch (what) {
      case "models": return { position: [two(px), two(py), two(pz)], ...(model?.src ? {} : plainShape(model?.shape ?? "box", tall)), ...model };
      case "hotspots": return { position: up(tall * 0.35), halfSize: [two(tall * 0.3), two(tall * 0.35), two(tall * 0.25)], approach: [two(px), two(py + 0.95), two(pz + tall * 0.7)], verbs: {} };
      case "npcs": return { position: up(0.95), facing: "south", approach: [two(px - tall * 0.7), two(py + 0.95), two(pz + 0.1)], approachFacing: "east", verbs: {} };
      case "transitions": { const target = to ?? Object.keys(tree.scenes).find((one) => one !== room.id); return target && tree.scenes[target] ? { kind: "collision", targetSceneId: target, position: up(tall / 2), halfSize: [two(tall * 0.5), two(tall / 2), two(tall * 0.25)] } : null; }
      case "areas": return { outline: ring(tall * 0.6, tall * 0.4), onEnter: [] };
      case "lights": return { kind: "point", position: up(tall * 1.5), color: "#ffc857", intensity: 1, radius: two(tall * 4) };
      case "particles": return { kind: "dust", position: up(tall), spread: [two(tall * 2), two(tall * 1.5), two(tall * 2)], count: 30, color: "#fff3d0", size: 0.04, speed: 0.3, opacity: 0.6 };
      case "walls": return "last";
      case "holes": return room.ground.walkable ? "last" : null;
      default: return null;
    }
  }
  switch (kind) {
    case "models": return failed("bad-value", "It needs a place.");
    case "hotspots": return entry({ label: key, ...kit.boxOver(x - w, y - h, x + w, y + h, Math.min(high, Math.max(y + h, high * 0.6))), approach: kit.standAt(x, Math.min(high * 0.95, y + h + high * 0.05)), verbs: {} }, saying());
    case "npcs": return entry({ name: key, characterId: character ?? charactersOf(tree)[0] ?? "person", position: floor, facing: "south", approach: kit.standAt(x - w * 1.6, Math.max(y, high * 0.55)), approachFacing: "east", verbs: {} }, saying());
    case "transitions": {
      const target = to ?? Object.keys(tree.scenes).find((one) => one !== room); if (!target) return failed("one-room", "There is no other room to go to.", "Make another one first: `room.new`."); if (!tree.scenes[target]) return failed("no-such-room", `There is no room "${target}".`, `There are: ${Object.keys(tree.scenes).join(", ")}.`);
      return entry({ kind: "collision", targetSceneId: target, ...kit.floorZone(x - w, y - high * 0.03, x + w, y + high * 0.03) });
    }
    case "initialItems": {
      const what = item ?? Object.keys(tree.items)[0], found = what === undefined ? undefined : (tree.items[what] as { name: string; spriteUrl: string } | undefined); if (!found) return failed("no-such-item", what === undefined ? "The game has no objects yet." : `There is no object "${what}".`, "Make it first: `items.new`."); const all = list as unknown as { item: { id: string } }[];
      return last({ item: { id: freeId(`${room}-${what}`, all.map((one) => one.item.id)), itemId: what, interactionId: `${room}-${what}`, name: found.name, spriteUrl: found.spriteUrl, worldPosition: place || hasVolume(scene) ? (([px, , pz]) => [two(px), two(scene.ground.y + 0.85), two(pz)])(place ?? middleOf(scene, kit)) : kit.itemAt(x, y), canPickup: true } });
    }
    case "walls": return last(kit.floorBlock(x - w, y - high * 0.03, x + w, y + high * 0.03));
    case "holes": if (!scene.ground.walkable) return failed("no-floor", "This room has no floor drawn, so there is nothing to make a hole in.", "Draw it first: `room.floor`."); return last(kit.walkArea([[x - w, y - high * 0.04], [x + w, y - high * 0.04], [x + w, y + high * 0.04], [x - w, y + high * 0.04]]).outline);
    case "areas": return entry({ outline: kit.walkArea([[x - w, y - high * 0.04], [x + w, y - high * 0.04], [x + w, y + high * 0.04], [x - w, y + high * 0.04]]).outline, onEnter: [] });
    case "lights": return entry({ kind: "point", position: kit.lightAt(x, y, Math.max(y, high * 0.7)), color: "#ffc857", intensity: 1, radius: 6 });
    case "particles": return entry({ kind: "dust", position: kit.lightAt(x, y, Math.max(y, high * 0.7)), spread: [6, 3, 3], count: 30, color: "#fff3d0", size: 0.08, speed: 0.3, opacity: 0.6 });
    case "overlays": return image ? entry({ image, rect: [0.4, 0.4, 0.2, 0.2] }) : failed("no-picture", "It needs a picture.", "`url`: its address.");
    case "planes": return entry(image ? { image, rect: [0.4, 0.4, 0.2, 0.2], depth: 0, baseZ: kit.floorZ(Math.max(y, high * 0.6)) } : { mask: kit.bgPolygon([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]), depth: 0, baseZ: kit.floorZ(Math.min(high, Math.max(y + h, high * 0.6))) });
  }
}
const namesIn = (kind: ThingKind): string[] => listPath("", kind).split("/").slice(2);
const two = (n: number) => Math.round(n * 100) / 100 || 0, feetAt = ([x, y, z]: GameVec3): GameVec3 => [x, two(y - 0.95), z];
/** Where something new goes if nobody says where: in front of where one begins, or in the middle. */
const middleOf = (scene: GameScene, kit: SceneAuthoring): GameVec3 => { const { back, front } = depthsOf(scene, kit), target = scene.camera?.view?.target; return [target ? target[0] : scene.playerSpawn[0], feetOf(scene), two(target ? Math.max(back, Math.min(front, target[2])) : scene.playerSpawn[2] - 1)]; };
/** A plain volume to lay out a room with, next to somebody that tall. */
const plainShape = (shape: SceneShape, tall: number): Partial<SceneModel> => { const [w, h, d] = { box: [0.55, 0.5, 0.55], cylinder: [0.4, 0.6, 0.4], ramp: [0.8, 0.5, 1.6], stairs: [0.8, 0.5, 1.2] }[shape] as [number, number, number]; return { shape, size: [two(w * tall), two(h * tall), two(d * tall)], color: "#8b93a8", ...(shape === "ramp" || shape === "stairs" ? { climb: true } : { solid: true }) }; };
/** A room that has no light of its own is seen as it is painted; its first light needs it to be a little dark. */
const DARK = { ambient: { color: "#8fa6d0", intensity: 0.6 }, lights: [], particles: [] };
export const charactersOf = (tree: ContentTree): string[] => [...new Set(Object.values(tree.scenes).flatMap((scene) => ((scene.npcs ?? []) as { characterId: string }[]).map(({ characterId }) => characterId)))];

/** Another one like it, a little aside. */
export function copiedThing(tree: ContentTree, room: string, kind: ThingKind, id: string): Result<Made> {
  const list = (readAt(tree, listPath(room, kind)) ?? []) as readonly Entry[], names = ["scenes", room, ...namesIn(kind)], found = readAt(tree, pathOf(...names, id)); if (found === undefined || kind === "spawn" || kind === "floor" || kind === "camera") return failed("cannot-copy", "That is only once in each room.");
  if (kind === "walls" || kind === "holes") return done({ id: String(list.length), path: pathOf(...names, list.length), changes: [[pathOf(...names), [...list, found]]] });
  if (kind === "initialItems") { const one = found as { item: { id: string } }, all = list as unknown as { item: { id: string } }[]; return done({ id: String(list.length), path: pathOf(...names, list.length), changes: [[pathOf(...names), [...list, { ...one, item: { ...one.item, id: freeId(one.item.id, all.map(({ item }) => item.id)) } }]]] }); }
  const scene = tree.scenes[room] as unknown as GameScene, other = freeId(id.replace(/-\d+$/, ""), [...list, ...(kind === "hotspots" ? scene.npcs ?? [] : kind === "npcs" ? scene.hotspots ?? [] : [])].map((one) => one.id)); return done({ id: other, path: pathOf(...names, other), changes: [[pathOf(...names, other), { ...(found as Entry), id: other }], ...(kind === "models" ? touchesCopied(tree, room, id, other) : [])] });
}
/** What is touched of a model, for its copy. */
function touchesCopied(tree: ContentTree, room: string, model: string, copy: string): Change[] {
  const { hotspots = [], npcs = [] } = tree.scenes[room] as unknown as GameScene, taken = [...hotspots, ...npcs].map(({ id }) => id);
  return touchesOf(tree, room, model).map((touch): Change => { const id = freeId(touch.id.replace(/-\d+$/, ""), taken); taken.push(id); return [pathOf("scenes", room, "hotspots", id), { ...touch, id, model: copy }]; });
}
/** Those of a list without a name are taken away by writing the rest; `null`, it goes by its name. */
export function restOf(tree: ContentTree, room: string, kind: ThingKind, id: string): Change[] | null {
  if (kind !== "walls" && kind !== "holes" && kind !== "initialItems") return null; const list = (readAt(tree, listPath(room, kind)) ?? []) as readonly unknown[]; return [[listPath(room, kind), list.filter((_, i) => String(i) !== id)]];
}

/** A room to begin with: a wall and a floor, in flat colours. */
export function blankPicture([columns, rows]: readonly [number, number], back = 0.62): string {
  const foot = Math.round(rows * back), line = Math.max(1, Math.round(rows / 90)); return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${columns}" height="${rows}" shape-rendering="crispEdges"><rect width="${columns}" height="${rows}" fill="#26324a"/><rect y="${foot}" width="${columns}" height="${rows - foot}" fill="#3a3346"/><rect y="${foot - line * 2}" width="${columns}" height="${line * 2}" fill="#1a2234"/></svg>`)}`;
}
/** A new room, of the same size and with the same people's height as the one that is seen. */
export function madeRoom(tree: ContentTree, like: Pick<GameScene, "pixelArt" | "ground" | "depthScale" | "camera">, kit: SceneAuthoring, { name, id: wished, image }: Wanted, locale: string): Result<Made> {
  const called = name?.trim() || (locale.startsWith("es") ? "Sala" : "Room"), taken = Object.keys(tree.scenes), id = wished ?? freeId(called, taken); if (taken.includes(id)) return failed("id-taken", `There is already a room "${id}".`); const [wide, high] = kit.projection.camera.frame, key = freeKey(tree, `room.${id}`), back = high * 0.64;
  return done({ id, path: pathOf("scenes", id), changes: [...phrased(tree, key, called, locale), [pathOf("scenes", id), {
    id, label: key, background: image ?? blankPicture(gridOf(like)), playerSpawn: kit.standAt(wide / 2, high * 0.85), ground: kit.groundWalk([[wide * 0.03, back], [wide * 0.97, back], [wide * 0.97, high * 0.97], [wide * 0.03, high * 0.97]]), walls: [], hotspots: [], npcs: [], transitions: [],
    ...(like.camera?.follow ? { camera: { follow: like.camera.follow } } : {}), ...(like.depthScale ? { depthScale: like.depthScale } : {}), ...(like.pixelArt ? { pixelArt: like.pixelArt } : {}),
  }]] });
}

/** A new room with volume: a floor and a wall of plain shapes, a lamp, and a camera in perspective. Somebody measures 1.8 there. */
export function madeVolume(tree: ContentTree, { name, id: wished }: Wanted, locale: string): Result<Made> {
  const called = name?.trim() || (locale.startsWith("es") ? "Sala 3D" : "3D room"), taken = Object.keys(tree.scenes), id = wished ?? freeId(called, taken); if (taken.includes(id)) return failed("id-taken", `There is already a room "${id}".`); const key = freeKey(tree, `room.${id}`);
  return done({ id, path: pathOf("scenes", id), changes: [...phrased(tree, key, called, locale), [pathOf("scenes", id), {
    id, label: key, background: "", playerSpawn: [0, 0.95, 2.5], depthScale: { far: { z: -40, height: 1.8 }, near: { z: 40, height: 1.8 } }, walls: [], hotspots: [], npcs: [], transitions: [],
    ground: { minX: -9, maxX: 9, minZ: -6, maxZ: 6, y: -0.2, walkSpeed: [4, 4], walkable: { outline: [[-7, -4], [7, -4], [7, 4.5], [-7, 4.5]] } },
    models: [{ id: "slab", position: [0, -0.2, 0.25], size: [15, 0.2, 9.5], color: "#4b4a5e", castShadow: false }, { id: "back-wall", position: [0, 0, -4.65], size: [15, 4, 0.3], color: "#5d5a78" }],
    lighting: { ambient: { color: "#aeb4c8", intensity: 0.5 }, lights: [{ id: "lamp", kind: "point", position: [-3, 3.2, -1.5], color: "#ffc98a", intensity: 1.1, radius: 11 }], particles: [] },
    camera: { view: { position: [0, 5, 12], target: [0, 1, -0.5], fov: 40, follow: { x: 2.5, z: 1 } } },
  }]] });
}

/** A new object to carry. */
export function madeItem(tree: ContentTree, { name, id: wished, image }: Wanted, locale: string): Result<Made> {
  const called = name?.trim() || (locale.startsWith("es") ? "Objeto" : "Item"), taken = Object.keys(tree.items), id = wished ?? freeId(called, taken); if (taken.includes(id)) return failed("id-taken", `There is already an object "${id}".`); const key = freeKey(tree, `name.${id}`);
  return done({ id, path: pathOf("items", id), changes: [...phrased(tree, key, called, locale), [pathOf("items", id), { id, name: key, spriteUrl: image ?? PARCEL, interactionRules: {}, defaultRule: { outcome: "return" }, verbs: {} }]] });
}
/** For an object that nobody has drawn yet. */
const PARCEL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" shape-rendering="crispEdges"><rect x="5" y="9" width="22" height="18" fill="#a9713c"/><rect x="5" y="9" width="22" height="4" fill="#c98f52"/><rect x="14" y="9" width="4" height="18" fill="#ffc857"/></svg>')}`;

/** A conversation with its first line. `who`: somebody of a room, that starts it when one talks to them. */
export function madeDialogue(tree: ContentTree, { name, id: wished, who, text }: { name?: string; id?: string; who?: { room: string; id: string }; text?: string }, locale: string): Result<Made> {
  const taken = Object.keys(tree.dialogues), id = wished ?? freeId(name?.trim() || who?.id || "dialogue", taken); if (taken.includes(id)) return failed("id-taken", `There is already a conversation "${id}".`); const names = who && ["scenes", who.room, "npcs", who.id]; if (names && readAt(tree, pathOf(...names)) === undefined) return failed("no-such-person", `There is no "${who.id}" in "${who.room}".`);
  const key = freeKey(tree, `${id}.1`); return done({ id, path: pathOf("dialogues", id), changes: [...phrased(tree, key, text ?? (locale.startsWith("es") ? "Hola." : "Hello."), locale), [pathOf("dialogues", id), { id, start: "1", nodes: [{ id: "1", speaker: who?.id ?? "player", line: key }] }], ...(names ? [[pathOf(...names, "dialogueId"), id] as const] : [])] });
}
type Dialogue = { id: string; start: string; nodes: DialogueNode[] };
const dialogueOf = (tree: ContentTree, id: string) => tree.dialogues[id] as unknown as Dialogue | undefined;
/** What is said after a line; `choice`, as what an answer leads to. What came next goes on coming next. */
export function madeLine(tree: ContentTree, id: string, { after, choice, speaker, text }: { after?: string; choice?: number; speaker?: string; text?: string }, locale: string): Result<Made> {
  const found = dialogueOf(tree, id); if (!found) return failed("no-such-dialogue", `There is no conversation "${id}".`); const from = found.nodes.find((one) => one.id === (after ?? found.nodes.at(-1)?.id)); if (after !== undefined && !from) return failed("no-such-node", `"${id}" has no line "${after}".`);
  let n = found.nodes.length + 1; while (found.nodes.some((one) => one.id === String(n))) n++; const own = String(n), key = freeKey(tree, `${id}.${own}`), option = choice === undefined ? undefined : from?.choices?.[choice]; if (choice !== undefined && !option) return failed("no-such-choice", `That line has no answer ${choice}.`);
  const next = option ? option.next : from?.next, node: DialogueNode = { id: own, /* They take turns: an answer is given back by whoever asked. */ speaker: speaker ?? (option && from!.speaker !== "player" ? from!.speaker : from?.speaker === "player" ? found.nodes.find((one) => one.speaker !== "player")?.speaker : undefined) ?? "player", line: key, ...(next ? { next } : {}) }, at = from ? found.nodes.indexOf(from) : -1;
  const nodes = found.nodes.map((one) => (one !== from ? one : option ? { ...one, choices: one.choices!.map((each, i) => (i === choice ? { ...each, next: own } : each)) } : { ...one, next: own })); nodes.splice(at + 1, 0, node);
  return done({ id: own, path: pathOf("dialogues", id, "nodes", own), changes: [...phrased(tree, key, text ?? "…", locale), [pathOf("dialogues", id, "nodes"), nodes]] });
}
/** Without that line: whoever came to it goes to what came after. */
export function withoutLine(tree: ContentTree, id: string, node: string): Result<Change[]> {
  const found = dialogueOf(tree, id), gone = found?.nodes.find((one) => one.id === node); if (!found || !gone) return failed("no-such-node", `"${id}" has no line "${node}".`); if (found.nodes.length < 2) return failed("only-one", "It is the only line that it has."); const to = gone.next === node ? undefined : gone.next;
  const skip = <T extends { next?: string }>(one: T): T => { if (one.next !== node) return one; const { next: _, ...rest } = one; return (to ? { ...rest, next: to } : rest) as T; };
  const nodes = found.nodes.filter((one) => one !== gone).map((one) => { const next = skip(one); return next.choices?.some((choice) => choice.next === node) ? { ...next, choices: next.choices.map(skip) } : next; });
  return done([[pathOf("dialogues", id, "nodes"), nodes], ...(found.start === node ? [[pathOf("dialogues", id, "start"), to ?? nodes[0]!.id] as const] : [])]);
}
/** One more thing to answer to a line. */
export function madeChoice(tree: ContentTree, id: string, node: string, text: string, locale: string): Result<Change[]> {
  const found = dialogueOf(tree, id)?.nodes.find((one) => one.id === node); if (!found) return failed("no-such-node", `"${id}" has no line "${node}".`); const key = freeKey(tree, `${id}.${node}.answer`); return done([...phrased(tree, key, text, locale), [pathOf("dialogues", id, "nodes", node, "choices"), [...(found.choices ?? []), { text: key }]]]);
}
