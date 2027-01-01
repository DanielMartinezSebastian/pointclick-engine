// The orders to make an adventure: its rooms, what there is in each one, what happens, its conversations and its objects.
import { getGameRuntime, type Branch, type GameScene, type GameVec2, type GameVec3, type SceneShape } from "@pointclick-engine/engine-core";
import { done, failed, type Result } from "../result";
import { authoringOf } from "../stage/native";
import type { Stage } from "../stage/stage";
import type { Word } from "../panels/words";
import type { Args, Command } from "./command";
import { issuesOf, pathOf, readAt, namesOf, type ContentTree } from "./content";
import { charactersOf, copiedThing, madeChoice, madeDialogue, madeItem, madeLine, madeRoom, madeThing, madeVolume, MAKEABLE, phrased, restOf, withoutLine, type Made, type Makeable, type Wanted } from "./making";
import { approachedAt, movedBy, outlined, SINGLE, sizedTo, thingsOf, type Change, type Spot, type Thing } from "./room";
import { reachIssues } from "./reach";
import { bodiesOf, carried, extentOf, hasVolume, tallAt } from "./space";
import { castOf, type Brought } from "./cast";
import { castCommands } from "./castCommands";
import { exploreCommands } from "./exploreCommands";
import type { Explorer } from "../explore/explorer";
import { touchesOf } from "./touches";
import { spaceCommands, type SpaceHands } from "./spaceCommands";
import { slotsOf, storyChange } from "./story";
import type { WorkView } from "./view";

export interface AdventureDesk {
  t: (word: Word | (string & {})) => string;
  stage: Stage;
  sceneId: string;
  /** The language that is being written. */
  locale: string;
  view: WorkView;
  setView: (patch: Partial<WorkView>) => void;
  written: ContentTree | null;
  /** The file that the person chooses, or what is at an address, to be written in the game; `null`, none. */
  bring(what: "image" | "audio", url?: string): Promise<Result<string> | null>;
  /** A model that the person chooses, or that is at an address, with what it measures next to somebody that tall; `null`, none. */
  bringModel?(tall: number, url?: string): Promise<Result<{ name: string; src: string; size: GameVec3; scale: number; solid: GameVec2[] | true; clips: string[] }> | null>;
  /** Somebody with volume, with every clip they have. `onto`: the file of somebody that is already in the game, that is given more. */
  bringCharacter?(url?: string, onto?: string): Promise<Result<Brought> | null>;
  /** Whoever looks at the room from any side. */
  space?: SpaceHands;
  /** Who plays the game by itself. */
  explorer?: Explorer;
  showPanel(id: string, on: boolean): void;
  /** Something more in a room. The orders do it themselves. */
  addThing(kind: Makeable, wanted: Wanted & { room: string }): Result<{ id: string; path: string }>;
}
export const THING_NAMES: Record<Thing["kind"], Word> = { hotspots: "Cosa que se toca", npcs: "Personaje", transitions: "Salida", initialItems: "Objeto en la sala", spawn: "Donde se empieza", floor: "Suelo", holes: "Hueco del suelo", areas: "Zona del suelo", walls: "Muro", lights: "Luz", particles: "Partículas", overlays: "Imagen encima", planes: "Plano", models: "Modelo 3D", camera: "Cámara" };

/** What a text says in the language that is seen; one that is not in the dictionary is what it says. */
export const wordsOf = (tree: ContentTree, key: unknown, locale: string): string => (typeof key === "string" ? tree.texts[locale]?.[key] ?? key : "");
/** Every room of the game, also those that have just been made. */
export const roomsOf = (tree: ContentTree | null, given: readonly { id: string; label: string }[], locale: string): { id: string; label: string }[] => (tree ? Object.values(tree.scenes).map((scene) => { const id = String(scene.id); const label = String(scene.label), own = tree.texts[locale]?.[label]; return { id, label: own ?? given.find((one) => one.id === id)?.label ?? label }; }) : [...given]);
export const kitOf = (tree: ContentTree, room: string) => authoringOf(tree.scenes[room] as unknown as GameScene);
export const nameOf = (tree: ContentTree, { kind, id, path }: Pick<Thing, "kind" | "id" | "path">, locale: string): string => { const one = readAt(tree, path) as Record<string, unknown> | undefined; return kind === "hotspots" || kind === "npcs" ? wordsOf(tree, one?.label ?? one?.name, locale) || id : kind === "initialItems" ? wordsOf(tree, (one?.item as { name?: string } | undefined)?.name, locale) : kind === "transitions" ? `→ ${wordsOf(tree, tree.scenes[String(one?.targetSceneId)]?.label, locale)}` : id; };
export const goTo = (room: string): Result => { const runtime = getGameRuntime(); if (!runtime) return failed("no-game", "There is no game under way."); runtime.executeCommand({ type: "scene:set", sceneId: room }); return done(undefined); };

const isSpot = (value: unknown): value is Spot => Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === "number" && Number.isFinite(n));

const isPlace = (value: unknown): value is GameVec3 => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n));
export const SHAPES: readonly (readonly [SceneShape, string])[] = [["box", "Caja"], ["cylinder", "Cilindro"], ["ramp", "Rampa"], ["stairs", "Escalera"]];

export function adventureCommands(given: Omit<AdventureDesk, "addThing">): Command[] {
  const desk: AdventureDesk = { ...given, get view() { return given.view; }, addThing: (kind, { room, ...wants }) => { const now = given.stage.content(); return now ? make(madeThing(now, room, kind, kitOf(now, room), wants, given.locale), room === given.sceneId ? select : undefined) : failed("no-game", "There is no game under way."); } };
  const { t, stage, view, setView, locale, sceneId } = desk, noGame = desk.written ? undefined : t("No hay ninguna partida en marcha."), tree = () => stage.content(), none = () => failed("no-game", "There is no game under way.", "Begin it first.");
  /** In the room that is told, or in the one that is seen. */
  const inRoom = (what: (tree: ContentTree, room: string, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => { const now = tree(), room = String(args.room ?? sceneId); return !now ? none() : !now.scenes[room] ? failed("no-such-room", `There is no room "${room}".`, `There are: ${Object.keys(now.scenes).join(", ")}.`) : what(now, room, args); };
  const make = (made: Result<Made>, then?: (made: Made) => void): Result<{ id: string; path: string }> => { if (!made.ok) return made; const put = stage.editAll(made.value.changes); if (!put.ok) return put; then?.(made.value); return done({ id: made.value.id, path: made.value.path }); };
  const write = (changes: Result<Change[]>, stroke = ""): Result => { if (!changes.ok) return changes; const put = stage.editAll(changes.value, stroke); return put.ok ? done(undefined) : put; };
  const wanted = ({ name, id, at, place, to, item, character }: Args, image?: string): Wanted => ({ ...(isPlace(place) ? { place } : {}), ...(typeof name === "string" ? { name } : {}), ...(typeof id === "string" ? { id } : {}), ...(isSpot(at) ? { at } : {}), ...(image ? { image } : {}), ...(typeof to === "string" ? { to } : {}), ...(typeof item === "string" ? { item } : {}), ...(typeof character === "string" ? { character } : {}) });
  /** One of the things of the room: the one that is told (its path, or its name in the room), or the one that is selected. */
  const onThing = (what: (tree: ContentTree, room: string, thing: Thing, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => {
    const now = tree(); if (!now) return none(); const asked = args.id ?? view.thing, room = typeof asked === "string" && asked.startsWith("scenes/") ? namesOf(asked)[1]! : sceneId; if (!now.scenes[room]) return failed("no-such-room", `There is no room "${room}".`); if (asked === null || asked === undefined) return failed("no-such-thing", "Nothing is selected in the room.", "`things.list` tells what there is.");
    const all = thingsOf(now, room, kitOf(now, room)), thing = all.find(({ path }) => path === asked) ?? all.find(({ id }) => id === asked); return thing ? what(now, room, thing, args) : failed("no-such-thing", `There is no "${String(asked)}" in "${room}".`, `There are: ${all.map(({ path }) => path).join(", ")}.`);
  };
  const { thing: chosen } = view, nothing = noGame ?? (chosen ? undefined : t("Elige antes algo de la sala.")), PICTURED: readonly Makeable[] = ["overlays"], select = ({ path }: Made) => setView({ thing: path, room: true });
  /** A GLB of whoever is making it, or a plain shape. */
  const addingModel = inRoom(async (now, room, args) => {
    const scene = now.scenes[room] as unknown as GameScene, { shape, url } = args; if (shape !== undefined) return SHAPES.some(([one]) => one === shape) ? make(madeThing(now, room, "models", kitOf(now, room), { ...wanted(args), name: typeof args.name === "string" ? args.name : t(SHAPES.find(([one]) => one === shape)![1]), model: { shape: shape as SceneShape } }, locale), room === sceneId ? select : undefined) : failed("bad-value", `There is no shape "${String(shape)}".`, `There are: ${SHAPES.map(([one]) => one).join(", ")}.`);
    const brought = await desk.bringModel?.(tallAt(scene, scene.playerSpawn[2], scene.playerSpawn[0]), typeof url === "string" ? url : undefined); if (!brought) return done(null); if (!brought.ok) return brought; const { name, src, size, scale, solid, clips } = brought.value;
    return make(madeThing(tree()!, room, "models", kitOf(tree()!, room), { ...wanted(args), name: typeof args.name === "string" ? args.name : name, model: { src, size, ...(scale === 1 ? {} : { scale }), solid, ...(clips.length ? { animation: clips[0]! } : {}) } }, locale), room === sceneId ? select : undefined);
  });
  const adding = (kind: Makeable) => kind === "models" ? addingModel : inRoom(async (_, room, args) => {
    let image: string | undefined; if (typeof args.url === "string" || PICTURED.includes(kind)) { const file = await desk.bring("image", typeof args.url === "string" ? args.url : undefined); if (!file) return done(null); if (!file.ok) return file; image = file.value; }
    const now = tree()!; return make(madeThing(now, room, kind, kitOf(now, room), wanted(args, image), locale), room === sceneId ? select : undefined);
  });
  const order = (id: string, menu: string, args: string, run: Command["run"]): Command => ({ id, menu, section: "orders", label: id, args, silent: true, run });
  const flat = (thing: Thing, now: ContentTree) => ({ path: thing.path, kind: thing.kind, id: thing.id, name: nameOf(now, thing, locale), at: thing.spot.map(Math.round), box: [thing.box.x, thing.box.y, thing.box.width, thing.box.height].map(Math.round), ...(thing.outline ? { points: thing.outline.map((p) => p.map(Math.round)) } : {}), ...(thing.approach ? { approach: thing.approach.map(Math.round) } : {}), conditional: thing.conditional });

  return [
    { id: "room.edit", menu: "room", section: "room", label: t("Editar la sala con el ratón"), keys: "Shift+E", on: view.room, why: noGame, args: "{ on? }", run: ({ on }) => { const now = typeof on === "boolean" ? on : !view.room; setView({ room: now, ...(now ? (hasVolume(tree()?.scenes[sceneId]) && !view.space ? { space: "free" } : {}) : { thing: null, space: null }) }); if (now) desk.showPanel("room", true); return done(undefined); } },
    { id: "room.new", menu: "room", section: "room", label: t("Nueva sala"), why: noGame, args: "{ name?, id?, url?: its background, go?: false } → { id, path }", run: async (args) => {
      const now = tree(); if (!now) return none(); let image: string | undefined; if (typeof args.url === "string") { const file = await desk.bring("image", args.url); if (!file?.ok) return file ?? done(null); image = file.value; }
      const like = now.scenes[sceneId] ?? Object.values(now.scenes)[0]!; return make(madeRoom(now, like as unknown as GameScene, authoringOf(like as unknown as GameScene), wanted(args, image), locale), ({ id }) => { if (args.go !== false) { goTo(id); setView({ room: true, thing: null }); desk.showPanel("room", true); } });
    } },
    { id: "room.new3d", menu: "room", section: "room", label: t("Nueva sala 3D"), why: noGame, args: "{ name?, id?, go?: false } → { id, path }: a room with volume, with a floor, a wall, a lamp and a camera in perspective", run: (args) => { const now = tree(); return now ? make(madeVolume(now, wanted(args), locale), ({ id }) => { if (args.go !== false) { goTo(id); setView({ room: true, thing: null, space: "free" }); desk.showPanel("room", true); } }) : none(); } },
    { id: "room.background", menu: "room", section: "room", label: t("Cambiar el fondo"), why: noGame, args: "{ room?, url? }", run: inRoom(async (_, room, { url }) => { const file = await desk.bring("image", typeof url === "string" ? url : undefined); return !file ? done(null) : file.ok ? write(done([[pathOf("scenes", room, "background"), file.value]])) : file; }) },
    { id: "room.floor", menu: "room", section: "room", label: t("Dibujar el suelo"), why: noGame, args: "{ room?, points?: [[x, y], …] }: where one can walk, in pixels of the room", run: inRoom((now, room, { points }) => {
      const kit = kitOf(now, room), [w, h] = kit.projection.camera.frame, had = readAt(now, pathOf("scenes", room, "ground", "walkable")); if (points !== undefined && !(Array.isArray(points) && points.length > 2 && points.every(isSpot))) return failed("bad-value", "`points` is a list of at least three places: [[x, y], …].");
      const made = points || !had ? write(done([[pathOf("scenes", room, "ground"), { ...(now.scenes[room]!.ground as object), ...kit.groundWalk((points as [number, number][] | undefined) ?? [[w * 0.05, h * 0.68], [w * 0.95, h * 0.68], [w * 0.95, h * 0.96], [w * 0.05, h * 0.96]]), y: (now.scenes[room]!.ground as { y: number }).y }]])) : done(undefined); if (made.ok && room === sceneId) setView({ room: true, thing: pathOf("scenes", room, "ground", "walkable") }); return made;
    }) },
    { id: "room.remove", menu: "room", section: "room", label: t("Quitar esta sala del juego"), why: noGame ?? (Object.keys(tree()?.scenes ?? {}).length > 1 ? undefined : t("Es la única que hay.")), args: "{ room? }", run: inRoom((now, room) => { if (Object.keys(now.scenes).length < 2) return failed("only-one", "It is the only room of the game."); setView({ thing: null }); return stage.drop(pathOf("scenes", room)); }) },
    ...MAKEABLE.map((kind): Command => ({ id: `things.add.${kind}`, menu: "room", section: "Añadir", label: t(THING_NAMES[kind]), why: noGame, args: "{ room?, name?, id?, at?: [x, y] in its pixels | place?: [x, y, z] on its floor, url?: its picture, or its model, shape?: box, cylinder, ramp or stairs, to?: the room of an exit, item?: the object that is laid, character? } → { id, path }", run: adding(kind) })),
    ...SHAPES.map(([shape, label]): Command => ({ id: `things.shape.${shape}`, menu: "room", section: "Añadir un volumen", label: t(label), why: noGame, args: "{ room?, name?, id?, place? } → { id, path }", run: (args) => addingModel({ ...args, shape }) })),
    { id: "things.duplicate", menu: "room", section: "Lo elegido", label: t("Duplicar"), keys: "Ctrl+D", near: "room", why: nothing, args: "{ id? }", run: onThing((now, room, thing) => { const made = copiedThing(now, room, thing.kind, thing.id); if (!made.ok) return made; const put = make(made); if (!put.ok) return put; const next = tree()!, twin = thingsOf(next, room, kitOf(next, room)).find(({ path }) => path === made.value.path); setView({ thing: made.value.path }); if (twin?.kind === "models" || (twin && hasVolume(next.scenes[room]))) { const body = bodiesOf(next, room, kitOf(next, room)).find(({ path }) => path === twin.path); if (body) stage.editAll(carried(next, room, body, [body.at[0] + extentOf(body).reach, body.at[1], body.at[2]], kitOf(next, room))); } else if (twin) stage.editAll(movedBy(next, room, twin, twin.box.width / 2 + 4, 0, kitOf(next, room))); return put; }) },
    { id: "things.remove", menu: "room", section: "Lo elegido", label: t("Quitar"), keys: "Delete", near: "room", why: nothing, args: "{ id? }: a model, with what is touched of it", run: onThing(async (now, room, thing) => { if (thing.kind === "camera") { const { view: _, ...rest } = (now.scenes[room] as unknown as GameScene).camera ?? {}; if (!now.scenes[room]!.background) return failed("always-there", "This room has no painted background: without its camera nothing would be seen."); const put = stage.editAll([[pathOf("scenes", room, "camera"), rest]]); if (put.ok) setView({ thing: null }); return put.ok ? done(undefined) : put; } if (SINGLE.includes(thing.kind)) return failed("always-there", "Every room has one."); const rest = restOf(now, room, thing.kind, thing.id), parts = thing.kind === "models" ? touchesOf(now, room, thing.id) : [], made: Result<unknown> = rest ? stage.editAll(rest) : !parts.length ? stage.drop(thing.path) : await stage.batch(async () => { for (const { id } of parts) { const part = stage.drop(pathOf("scenes", room, "hotspots", id)); if (!part.ok) return part; } return stage.drop(thing.path); }); if (made.ok) setView({ thing: null }); return made.ok ? done(undefined) : made; }) },
    { id: "things.none", menu: "room", section: "Lo elegido", label: t("No seleccionar nada"), keys: "Escape", near: "room", why: nothing, run: () => { setView({ thing: null, aim: null }); return done(undefined); } },
    { id: "things.story", menu: "room", section: "Lo elegido", label: t("Qué pasa con ello"), keys: "Enter", near: "room", why: nothing, args: "{ id? }", run: onThing((_, __, { path }) => { setView({ story: path }); desk.showPanel("story", true); return done(undefined); }) },

    ...spaceCommands(desk),
    ...castCommands(desk),

    order("room.list", "room", "() → every room, with what it is called", () => { const now = tree(); return now ? done(roomsOf(now, [], locale)) : none(); }),
    order("things.list", "room", "{ room? } → what there is in a room besides its pictures, where it is in its pixels, and its paths", inRoom((now, room) => done({ frame: kitOf(now, room).projection.camera.frame, things: thingsOf(now, room, kitOf(now, room)).map((thing) => flat(thing, now)) }))),
    order("things.select", "room", "{ id }: its path, or its name in the room that is seen", onThing((_, __, { path }) => { setView({ thing: path, room: true }); return done(undefined); })),
    order("things.move", "room", "{ id?, dx?, dy? | at: [x, y] }: in pixels of the room. Who stands goes by the feet, and the rest by the middle", onThing((now, room, thing, { dx = 0, dy = 0, at }) => { const by = isSpot(at) ? [at[0] - thing.spot[0], at[1] - thing.spot[1]] : [Number(dx), Number(dy)]; return by.every(Number.isFinite) ? write(done(movedBy(now, room, thing, by[0]!, by[1]!, kitOf(now, room))), `move ${thing.path}`) : failed("bad-value", "`dx` and `dy` are numbers."); })),
    order("things.size", "room", "{ id?, box: [x, y, width, height] }: what it takes of the room", onThing((now, room, thing, { box }) => (Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0 ? (thing.sized ? write(done(sizedTo(now, thing, { x: box[0], y: box[1], width: box[2], height: box[3] }, kitOf(now, room)))) : failed("no-size", "That has no size of its own.", thing.outline ? "It has corners: `things.points`." : undefined)) : failed("bad-value", "`box` is [x, y, width, height], in pixels of the room.")))),
    order("things.points", "room", "{ id?, points: [[x, y], …] }: the outline of a floor, a hole, an area or a cut plane", onThing((now, room, thing, { points }) => (!thing.outline ? failed("no-outline", "That has no corners.") : Array.isArray(points) && points.length > 2 && points.every(isSpot) ? write(done(outlined(now, room, thing, points, kitOf(now, room)))) : failed("bad-value", "`points` is a list of at least three places: [[x, y], …].")))),
    order("things.approach", "room", "{ id?, at: [x, y] | null }: where one goes before using it", onThing((now, room, thing, { at }) => (thing.kind !== "hotspots" && thing.kind !== "npcs" ? failed("no-approach", "Only what is used or talked to has one.") : at === null ? without(stage, now, thing.path, "approach") : isSpot(at) ? write(done(approachedAt(thing, at, kitOf(now, room)))) : failed("bad-value", "`at` is [x, y].")))),

    // What happens.
    order("story.read", "room", "{ path }: a thing, somebody, an area of the floor, a room or an object → what can be done with it, and what happens then (`branches`, as the engine plays them)", ({ path }) => { const now = tree(); if (!now) return none(); if (readAt(now, String(path)) === undefined) return failed("no-such-path", `There is no "${String(path)}".`, "`things.list` tells the paths of a room."); return done(slotsOf(now, String(path)).map(({ id, kind, branches }) => ({ slot: id, kind, branches }))); }),
    order("story.write", "room", "{ path, slot, branches: [{ when?, do: [orders] }], texts?: { key: text } }: what happens. An empty list, nothing. `texts`: the phrases that are new. In a slot of its own, something with an object: `withItem/use/key`", ({ path, slot, branches, texts }) => {
      const now = tree(); if (!now) return none(); if (typeof path !== "string" || typeof slot !== "string" || !Array.isArray(branches) || !(branches as Branch[]).every((one) => Array.isArray(one?.do))) return failed("bad-value", "It needs `path`, `slot` and `branches`: [{ do: [{ say: \"key\" }] }].", "`story.read` tells what there is."); if (readAt(now, path) === undefined) return failed("no-such-path", `There is no "${path}".`);
      return write(done([...Object.entries((texts ?? {}) as Record<string, string>).flatMap(([key, text]) => phrased(now, key, String(text), locale)), storyChange(now, path, slot, branches as Branch[])]));
    }),
    order("story.open", "room", "{ path }: shows it in its window", ({ path }) => { setView({ story: String(path) }); desk.showPanel("story", true); return done(undefined); }),
    order("texts.write", "room", "{ key, text, locale? }: a phrase; a new one is written in every language", ({ key, text, locale: one = locale }) => { const now = tree(); return !now ? none() : typeof key !== "string" || !key || typeof text !== "string" ? failed("bad-value", "It needs `key` and `text`.") : write(done(phrased(now, key, text, String(one))), `text ${key}`); }),

    // Conversations.
    { id: "dialogue.new", menu: "room", section: "Más", label: t("Nueva conversación"), why: noGame, args: "{ id?, who?: somebody of the room, room?, text? } → { id, path }", run: inRoom((now, room, { id, who, text }) => { const asked = who ?? (chosen && namesOf(chosen)[2] === "npcs" ? namesOf(chosen)[3] : undefined); return make(madeDialogue(now, { ...(typeof id === "string" ? { id } : {}), ...(typeof asked === "string" ? { who: { room, id: asked } } : {}), ...(typeof text === "string" ? { text } : {}) }, locale), (made) => { setView({ dialogue: made.id }); desk.showPanel("dialogues", true); }); }) },
    order("dialogue.line", "room", "{ id, after?: a line, choice?: one of its answers, speaker?, text } → { id }: something more that is said", ({ id, after, choice, speaker, text }) => { const now = tree(); return now ? make(madeLine(now, String(id), { ...(typeof after === "string" ? { after } : {}), ...(typeof choice === "number" ? { choice } : {}), ...(typeof speaker === "string" ? { speaker } : {}), ...(typeof text === "string" ? { text } : {}) }, locale)) : none(); }),
    order("dialogue.answer", "room", "{ id, node, text }: something that can be answered to a line", ({ id, node, text }) => { const now = tree(); return now ? write(madeChoice(now, String(id), String(node), typeof text === "string" ? text : "…", locale)) : none(); }),
    order("dialogue.cut", "room", "{ id, node }: takes a line away; what came before it goes to what comes after", ({ id, node }) => { const now = tree(); return now ? write(withoutLine(now, String(id), String(node))) : none(); }),
    order("dialogue.remove", "room", "{ id }", ({ id }) => stage.drop(pathOf("dialogues", String(id)))),

    // What is carried.
    { id: "items.new", menu: "room", section: "Más", label: t("Nuevo objeto para llevar"), why: noGame, args: "{ name?, id?, url?: its picture } → { id, path }", run: async (args) => { if (!tree()) return none(); let image: string | undefined; if (typeof args.url === "string") { const file = await desk.bring("image", args.url); if (!file?.ok) return file ?? done(null); image = file.value; } return make(madeItem(tree()!, wanted(args, image), locale), ({ id }) => { setView({ item: id }); desk.showPanel("items", true); }); } },
    order("items.picture", "room", "{ id, url? }", async ({ id, url }) => {
      const now = tree(); if (!now) return none(); if (!now.items[String(id)]) return failed("no-such-item", `There is no object "${String(id)}".`, `There are: ${Object.keys(now.items).join(", ")}.`); const file = await desk.bring("image", typeof url === "string" ? url : undefined); if (!file) return done(null); if (!file.ok) return file;
      // Those that are laid in a room have their own copy of its picture.
      return write(done([[pathOf("items", String(id), "spriteUrl"), file.value], ...Object.keys(tree()!.scenes).flatMap((room) => ((readAt(tree()!, pathOf("scenes", room, "initialItems")) ?? []) as { item: { itemId: string } }[]).flatMap(({ item }, i): Change[] => (item.itemId === id ? [[pathOf("scenes", room, "initialItems", i, "item", "spriteUrl"), file.value]] : [])))]));
    }),
    order("items.remove", "room", "{ id }", ({ id }) => stage.drop(pathOf("items", String(id)))),

    { id: "game.check", menu: "game", section: "check", label: t("Comprobar la aventura"), why: noGame, args: "() → what is wrong: rooms and places nobody gets to, models that are walked through or that hide who is played, objects nobody gives, flags nobody sets, texts that are missing…", run: () => { const { written } = desk, now = tree(); if (!written || !now) return none(); desk.showPanel("check", true); return done([...issuesOf(written, stage.getState().edits), ...reachIssues(now), ...missingTexts(now)]); } },
    ...(desk.explorer ? exploreCommands({ ...desk, explorer: desk.explorer }) : []),
    order("game.people", "game", "() → the characters that are used in the game, by the name that the viewport knows them by", () => { const now = tree(); return now ? done([...new Set([...castOf(now).map(({ id }) => id), ...charactersOf(now)])]) : none(); }),
  ];
}
/** Without something that could be there. */
function without(stage: Stage, tree: ContentTree, path: string, key: string): Result { const { [key]: _, ...rest } = (readAt(tree, path) ?? {}) as Record<string, unknown>, made = stage.editAll([[path, rest]]); return made.ok ? done(undefined) : made; }
export const withoutKey = without;

/** Phrases that are asked for, and that are not written in some language. */
export function missingTexts(tree: ContentTree): { severity: "warning"; code: string; where: string; message: string }[] {
  const asked = new Map<string, string>(), languages = Object.keys(tree.texts), look = (value: unknown, where: string): void => { if (Array.isArray(value)) value.forEach((one, i) => look(one, `${where}/${(one as { id?: string } | null)?.id ?? i}`)); else if (typeof value === "object" && value !== null) for (const [key, one] of Object.entries(value)) { if (["say", "line"].includes(key) && typeof one === "string") { if (!asked.has(one)) asked.set(one, where); } else look(one, `${where}/${key}`); } };
  for (const kind of ["scenes", "items", "dialogues"] as const) look(tree[kind], kind);
  return [...asked].flatMap(([key, where]) => { const gone = languages.filter((one) => tree.texts[one]![key] === undefined); return gone.length ? [{ severity: "warning" as const, code: "missing-text", where, message: `"${key}" is not written in: ${gone.join(", ")}` }] : []; });
}
