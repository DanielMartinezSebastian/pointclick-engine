// Everything that the editor can do, once: the menus, the keys and the agents (`window.__editor`) take it from this list. Something new goes here, and all three have it.
import type { StudioGame, StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { STYLES } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import type { Align, Piece, PieceChange, Stage } from "../stage/stage";
import type { Word } from "../panels/words";
import { getPauseState, getWorldState, getGameRuntime } from "@pointclick-engine/engine-core";
import type { Easel } from "../paint/easel";
import type { Spotted } from "../stage/easelOf";
import { countPainted } from "../paint/layers";
import { fromText, isHex, toText, type TextPicture } from "../paint/paint";
import { beatsOf } from "../paint/timeline";
import { helpCommands } from "./help";
import { drawCommands } from "./drawCommands";
import { TABLES, type TableId } from "./tables";
import { layoutCommands, type Arrangement } from "./layoutCommands";
import { pixelCommands } from "./pixelCommands";
import { adventureCommands, goTo, kitOf, roomsOf, type AdventureDesk } from "./adventureCommands";
import { measure, measureLayers } from "../perf/meter";
import { LAYERS as DRAWN, type Layer } from "../pixel/settings";
import { applied, childrenOf, found, playable, readAt, type ContentTree } from "./content";
import { SECTIONS } from "./fields";
import { layersOf } from "./layers";
import { bodiesOf, rotated } from "./space";
import { flagsOf, playAt, playDialogue, stopScripts } from "./live";
import type { Args, Command } from "./command";
import type { Kept } from "./keeper";
import type { WorkView } from "./view";

export { pressed, runCommand, type Args, type Command } from "./command";

export const MENUS = [["file", "Archivo"], ["edit", "Edición"], ["room", "Sala"], ["assets", "Assets"], ["draw", "Dibujo"], ["view", "Vista"], ["game", "Juego"], ["play", "Reproducir"], ["windows", "Ventanas"], ["help", "Ayuda"]] as const satisfies readonly (readonly [string, Word])[];
export type MenuId = (typeof MENUS)[number][0];
/** What the commands work on. */
export interface Desk extends Omit<AdventureDesk, "addThing"> {
  /** Whoever paints on the pieces. */
  easel: Easel<Spotted>;
  overrides: Readonly<StudioOverrides>;
  setOverrides: (patch: Partial<StudioOverrides>) => void;
  game: StudioGame | null;
  /** Opens one of the layers of the game as a piece, in its place. */
  openLayer(path: string): Promise<Result<unknown>>;
  /** The panels that there are now, and whether each one is seen. */
  panels: readonly { id: string; title: string; seen: boolean }[];
  showSides(on: boolean): void;
  /** How the panels are. */
  table?: Arrangement;
  /** Whether the sides are put away. */
  bare: boolean;
  /** Zooms that make sense in this window. */
  zooms: readonly number[];
  /** Asks the person for files. */
  pick(): void;
  /** Opens what is at an address. */
  fetch(args: Args): Promise<Result<unknown>>;
  download(): Promise<Result<unknown>>;
  /** Gives the person a file. */
  give(name: string, bytes: Uint8Array): void;
  copy(text: string): Promise<Result<unknown>>;
  leave(): void;
  /** Whether it can be saved, and there is something to. */
  saved: Kept;
  saveWork(force: boolean): Promise<Result<unknown>>;
  discardWork(): Promise<Result<unknown>>;
  /** Opens the way to find any order. */
  find?(): void;
  /** Goes to another working table. */
  goTo?(table: TableId): void;
}

export const LAYERS = [["lights", "Luces"], ["shadows", "Sombras"], ["atmosphere", "Atmósfera"], ["sky", "Luna y estrellas"], ["weather", "Lluvia y niebla"], ["particles", "Partículas"], ["cameraEffects", "Efectos de cámara"], ["time", "Tiempo en marcha"]] as const satisfies readonly (readonly [Exclude<keyof StudioOverrides, "quality">, Word])[];

export function commandsOf(desk: Desk): Command[] {
  const { t, stage, view, setView, overrides, setOverrides, game } = desk, { pieces, selected, picked, histories, undo, redo } = stage.getState(), here = pieces.filter((piece) => piece.scene === desk.sceneId), piece = here.find(({ id }) => id === selected);
  const say = (value: unknown = undefined) => done(value), noPiece = piece ? undefined : t("Elige antes una pieza."), held = game?.held() ?? [];
  /** On the piece that is told, or on the one that is selected. */
  const onPiece = (what: (piece: Piece, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => {
    const id = args.id ?? piece?.id, found = stage.getState().pieces.find((one) => one.id === id);
    return found ? what(found, args) : failed("no-such-piece", id === undefined ? "No piece is selected." : `There is no piece "${String(id)}".`, pieces.length ? `There are: ${pieces.map((one) => one.id).join(", ")}.` : "Open something first, with `file.import`.");
  };
  /** On those that are told (`ids`, a `group` of this room, or one `id`), or on all those that are selected. */
  const onPieces = (what: (ids: string[], args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => {
    const all = stage.getState(), ids = Array.isArray(args.ids) ? args.ids.map(String) : typeof args.group === "string" ? all.pieces.filter((one) => one.scene === desk.sceneId && one.group === args.group).map(({ id }) => id) : args.id !== undefined ? [String(args.id)] : [...all.picked];
    return ids.length ? what(ids, args) : typeof args.group === "string" ? failed("no-such-group", `There is no group "${args.group}" in this room.`, `There are: ${[...new Set(all.pieces.filter((one) => one.scene === desk.sceneId).flatMap(({ group }) => group ?? []))].join(", ") || "none"}.`) : failed("no-such-piece", "No piece is selected.");
  };
  const THOSE = "{ id? | ids? | group? }", chosen = here.filter(({ id }) => picked.includes(id)), few = chosen.length > 1 ? undefined : t("Elige antes varias piezas."), history = piece && histories[piece.id];
  const lineUp = (how: Align, label: Word): Command => ({ id: `edit.align.${how}`, menu: "edit", section: "Alinear", label: t(label), why: few, args: THOSE, run: onPieces((ids) => stage.align(ids, how)) });
  const { written } = desk, now = () => written && applied(written, stage.getState().edits), noGame = () => failed("no-game", "There is no game under way.", "Begin it first.");
  const onContent = (what: (tree: ContentTree, args: Args) => Result<unknown>) => (args: Args) => { const tree = now(); return tree ? what(tree, args) : noGame(); };
  const order = (id: string, args: string, run: Command["run"], menu: MenuId = "game"): Command => ({ id, menu, section: "orders", label: id, args, silent: true, run });
  const picture = (one: Piece, { frame = 0, layer }: Args) => { const seen = stage.inspect(one.id, Number(frame)), wanted = (layer ?? (one.lit ? "albedo" : "final")) as Layer; return !seen ? failed("no-such-frame", `There is no frame ${String(frame)}.`) : !(wanted in DRAWN) ? failed("bad-value", `There is no layer "${String(layer)}".`, `There are: ${Object.keys(DRAWN).join(", ")}.`) : done({ seen, data: { width: seen.width, height: seen.height, data: seen.layers[wanted] } }); };
  const frames = piece ? beatsOf(piece).length : 0, seen = Math.min(view.frame, Math.max(0, frames - 1)), noFrame = noPiece ?? (frames > 1 ? undefined : t("Solo hay un fotograma."));
  /** On a frame: the one that is told or, in the piece that is seen, the one that is seen. */
  const onFrame = (what: (piece: Piece, frame: number, args: Args) => Result<unknown> | Promise<Result<unknown>>) => onPiece((one, args) => what(one, args.frame === undefined ? (one.id === piece?.id ? seen : 0) : Number(args.frame), args));
  const frameOrder = (id: string, label: Word, why: string | undefined, what: (frame: number, count: number) => Parameters<Stage["frame"]>[2]): Command => ({ id: `frames.${id}`, menu: "draw", section: "Fotogramas", label: t(label), why, args: "{ id?, frame? } → the frame that it is now, and how many there are", run: onFrame(async (one, frame) => { const made = await stage.frame(one.id, frame, what(frame, beatsOf(one).length)); if (made.ok && one.id === piece?.id) setView({ frame: made.value.frame }); return made; }) });
  const flip = (id: string, section: string, label: Word, on: boolean, set: (on: boolean) => void, keys?: string): Command => ({ id, menu: "view", section, label: t(label), on, ...(keys ? { keys } : {}), args: "{ on? }", run: (args) => { set(typeof args.on === "boolean" ? args.on : !on); return say(); } });
  const mark = (id: string, label: Word, key: "lit" | "hidden" | "locked"): Command => ({ id, menu: "assets", section: "piece", label: t(label), on: Boolean(piece?.[key]), why: noPiece, args: "{ id? | ids? | group?, on? }", run: onPieces((ids, { on }) => { const all = stage.getState().pieces.filter(({ id }) => ids.includes(id)); return stage.changeAll(ids, { [key]: typeof on === "boolean" ? on : !all.every((one) => one[key]) }); }) });

  /** Something of the room (a model, a thing to touch), if it is told or if it is what is being edited. */
  const inRoom = ({ id, ids, group }: Args) => (typeof id === "string" ? (/^scenes\//.test(id) ? id : null) : ids === undefined && group === undefined && !piece ? view.thing : null);
  const turn = (args: Args, by?: number): Result<unknown> | Promise<Result<unknown>> => {
    const path = inRoom(args), to = args.to, more = by ?? args.by; if (typeof (to ?? more) !== "number" || !Number.isFinite(to ?? more)) return failed("bad-value", "It needs `by` or `to`, in degrees."); /* The angle of a piece is that of whoever looks at it: it goes the other way round. */ const turned = (from: number, way = 1) => (((typeof to === "number" ? to : from + (more as number) * way) % 360) + 360) % 360;
    if (path === null) return onPieces((ids) => stage.changeAll(ids, ({ angle }) => ({ angle: turned(angle, -1) })))(args);
    const tree = now(), room = path.split("/")[1]!, body = tree?.scenes[room] && bodiesOf(tree, room, kitOf(tree, room)).find((one) => one.path === path); if (!tree || !body) return failed("no-such-thing", `There is no "${path}".`, "`things.list` tells what there is.");
    return body.turns[1] ? stage.editAll(rotated(tree, body, [body.turn[0], turned(body.turn[1]), body.turn[2]]), `turn ${path}`) : failed("cannot-turn", t("Eso no gira."));
  };
  const noTurn = piece || view.thing ? undefined : t("Elige antes una pieza."), turning = (id: string, label: Word, keys: string, by: number): Command => ({ id: `edit.turn.${id}`, menu: "edit", section: "piece", label: t(label), keys, why: noTurn, args: "{ id? | ids? | group? }: fifteen degrees", run: (args) => turn(args, by) });

  return [
    { id: "file.import", menu: "file", section: "open", label: t("Importar modelo o imagen"), keys: "Ctrl+O", args: "{ url, id?, x?, y?, height? }", run: (args) => { if (args.url !== undefined) return desk.fetch(args); desk.pick(); return say(); } },
    { id: "file.save", menu: "file", section: "save", label: t("Guardar en el proyecto"), keys: "Ctrl+S", why: desk.saved.project ? undefined : t("Solo se puede mientras se desarrolla. Lo que haces se queda guardado en este navegador; para llevártelo, descarga el ZIP."), args: "{ force? } → which files were written. The game reads them the next time that it is opened. force: over what somebody else has saved", run: ({ force }) => desk.saveWork(force === true) },
    { id: "file.discard", menu: "file", section: "save", label: t(desk.saved.project ? "Volver a lo guardado en el proyecto" : "Empezar de cero"), why: desk.saved.dirty || desk.saved.project ? undefined : t("No hay nada que deshacer."), run: () => desk.discardWork() },
    { id: "file.download", menu: "file", section: "save", label: t("Descargar todo (ZIP)"), keys: "Ctrl+Shift+S", why: pieces.length || Object.keys(stage.getState().edits).length ? undefined : t("Todavía no has hecho nada."), run: () => desk.download() },
    { id: "file.aseprite", menu: "file", section: "save", label: t("Guardar la pieza como .aseprite"), why: noPiece, args: "{ id?, data? } → its layers, its frames and its tags. `whole`: those of the file it came from are in it. data: also the file itself, in base64", run: onPiece((one, { data }) => {
      const made = stage.aseprite(one.id); if (!made.ok) return made; const { bytes, ...said } = made.value, name = `${one.name.normalize("NFD").replace(/[^\w-]+/g, "-") || one.id}.aseprite`; if (data !== true) desk.give(name, bytes); let text = ""; if (data === true) for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); return done({ name, bytes: bytes.length, ...said, ...(data === true ? { data: btoa(text) } : {}) });
    }) },
    ...(game?.report ? [{ id: "file.report", menu: "file", section: "report", label: t("Copiar informe"), run: () => desk.copy(game.report!(false)) }, { id: "file.report-save", menu: "file", section: "report", label: t("Copiar informe con la partida"), run: () => desk.copy(game.report!(true)) }] satisfies Command[] : []),
    { id: "file.leave", menu: "file", section: "leave", label: t("Salir del editor"), run: () => { desk.leave(); return say(); } },

    { id: "edit.undo", menu: "edit", section: "history", label: t("Deshacer"), keys: "Ctrl+Z", why: undo ? undefined : t("No hay nada que deshacer."), run: () => stage.undo() },
    { id: "edit.redo", menu: "edit", section: "history", label: t("Rehacer"), keys: "Ctrl+Shift+Z", why: redo ? undefined : t("No hay nada que rehacer."), run: () => stage.redo() },
    { id: "edit.duplicate", menu: "edit", section: "piece", label: t("Duplicar"), keys: "Ctrl+D", why: noPiece, args: THOSE, run: onPieces(async (ids) => { const made = await stage.duplicateAll(ids); return made.ok && made.value.length === 1 ? done(made.value[0]) : made; }) },
    { id: "edit.copy", menu: "edit", section: "piece", label: t("Copiar"), keys: "Ctrl+C", soft: true, why: noPiece, args: THOSE, run: onPieces((ids) => stage.copy(ids)) },
    { id: "edit.paste", menu: "edit", section: "piece", label: t("Pegar en esta sala"), keys: "Ctrl+V", soft: true, why: stage.kept() ? undefined : t("No has copiado nada."), args: "{ at?: [x, y] }: where its foot goes", run: ({ at }) => stage.paste(Array.isArray(at) && at.length === 2 && at.every(Number.isFinite) ? (at as [number, number]) : undefined) },
    { id: "edit.remove", menu: "edit", section: "piece", label: t("Quitar"), keys: "Delete", why: noPiece, args: THOSE, run: onPieces((ids) => stage.removeAll(ids)) },
    { id: "edit.group", menu: "edit", section: "group", label: t("Agrupar"), keys: "Ctrl+G", why: noPiece, args: "{ ids?, name? }", run: onPieces((ids, { name }) => stage.group(ids, typeof name === "string" ? name : undefined)) },
    { id: "edit.ungroup", menu: "edit", section: "group", label: t("Desagrupar"), keys: "Ctrl+Shift+G", why: noPiece ?? (chosen.some(({ group }) => group) ? undefined : t("No están en ningún grupo.")), args: THOSE, run: onPieces((ids) => stage.ungroup(ids)) },
    { id: "edit.front", menu: "edit", section: "group", label: t("Traer delante"), keys: "Shift+PageUp", why: noPiece, args: THOSE, run: onPieces((ids) => stage.order(ids, "front")) },
    { id: "edit.back", menu: "edit", section: "group", label: t("Enviar detrás"), keys: "Shift+PageDown", why: noPiece, args: THOSE, run: onPieces((ids) => stage.order(ids, "back")) },
    lineUp("left", "Por la izquierda"), lineUp("middle", "Por el centro"), lineUp("right", "Por la derecha"), lineUp("top", "Por arriba"), lineUp("centre", "Por la mitad"), lineUp("bottom", "Por el pie"),
    turning("left", "Girar a la izquierda", ",", -15), turning("right", "Girar a la derecha", ".", 15),
    order("edit.turn", "{ id? | ids? | group?, by? | to? }: degrees. With `by`, its front goes to the right; `to` is its own angle. `id`: a piece, or the path of something of the room", (args) => turn(args), "edit"),
    order("edit.move", "{ id? | ids? | group?, dx?, dy? }: as many pixels of the room", onPieces((ids, { dx = 0, dy = 0 }) => stage.move(ids, Number(dx), Number(dy))), "edit"),
    order("edit.rename-group", "{ group, name }", ({ group, name }) => stage.renameGroup(desk.sceneId, String(group), String(name ?? "")), "edit"),
    { id: "edit.all", menu: "edit", section: "select", label: t("Seleccionar todas"), keys: "Ctrl+A", why: here.length ? undefined : t("No hay piezas."), run: () => stage.pick(here.map(({ id }) => id)) },
    { id: "edit.next", menu: "edit", section: "select", label: t("Seleccionar la siguiente"), keys: "Alt+ArrowDown", why: here.length ? undefined : t("No hay piezas."), run: () => stage.select(here[(here.findIndex(({ id }) => id === selected) + 1) % here.length]?.id ?? null) },
    { id: "edit.select", menu: "edit", section: "select", label: t("No seleccionar nada"), why: noPiece, args: "{ id: a piece, or null; ids: several; group: a whole one }", run: (args) => (args.id === undefined && args.ids === undefined && args.group === undefined) || args.id === null ? stage.select(null) : onPieces((ids) => stage.pick(ids))(args) },

    // What has been done to one piece. The rest of the editor does not go back with it.
    { id: "history.undo", menu: "edit", section: "Solo esta pieza", label: t("Un paso atrás"), keys: "Ctrl+Alt+Z", why: noPiece ?? (history && history.at > 0 ? undefined : t("No hay nada que deshacer.")), args: "{ id? }", run: onPiece((one) => stage.go(one.id, (stage.getState().histories[one.id]?.at ?? 0) - 1)) },
    { id: "history.redo", menu: "edit", section: "Solo esta pieza", label: t("Un paso adelante"), keys: "Ctrl+Alt+Shift+Z", why: noPiece ?? (history && history.at < history.steps.length - 1 ? undefined : t("No hay nada que rehacer.")), args: "{ id? }", run: onPiece((one) => stage.go(one.id, (stage.getState().histories[one.id]?.at ?? 0) + 1)) },
    { id: "history.variant", menu: "edit", section: "Solo esta pieza", label: t("Sacar una variante"), why: noPiece, args: "{ id?, step? } → another piece, as it was at that step", run: onPiece((one, { step }) => stage.variant(one.id, step === undefined ? stage.getState().histories[one.id]?.at ?? 0 : Number(step))) },
    order("history.list", "{ id? } → { at, steps }: what was changed at each step, and the names that were given", onPiece((one) => { const known = stage.getState().histories[one.id]; return done({ at: known?.at ?? 0, steps: (known?.steps ?? []).map(({ keys, at, name }, step) => ({ step, keys, when: new Date(at).toISOString(), ...(name ? { name } : {}) })) }); }), "edit"),
    order("history.go", "{ id?, step }: this piece as it was then", onPiece((one, { step }) => stage.go(one.id, Number(step))), "edit"),
    order("history.name", "{ id?, step?, name }: a name for a step, to find it again", onPiece((one, { step, name }) => stage.nameStep(one.id, step === undefined ? stage.getState().histories[one.id]?.at ?? 0 : Number(step), String(name ?? ""))), "edit"),

    mark("assets.lit", "Reacciona a la luz de la sala", "lit"), mark("assets.hidden", "Oculta", "hidden"), mark("assets.locked", "Bloqueada", "locked"),
    { id: "assets.room-colours", menu: "assets", section: "piece", label: t("Colores de la sala"), on: Boolean(piece?.roomColours), why: noPiece, args: "{ id? | ids? | group?, on? }: drawn with the colours of its room, as everything that is opened, or with its own", run: onPieces((ids, { on }) => stage.wearRoom(ids, typeof on === "boolean" ? on : !stage.getState().pieces.filter(({ id }) => ids.includes(id)).every((one) => one.roomColours))) },
    { id: "assets.tint", menu: "assets", section: "light", label: t("Teñir con la luz de la sala"), why: noPiece, args: "{ id? }", run: onPiece((one) => stage.light(one.id)) },
    ...STYLES.map(({ id, name }): Command => ({ id: `assets.style.${id}`, menu: "assets", section: "Estilo", label: t(name), why: noPiece, args: "{ id? }", run: onPiece((one) => stage.style(one.id, id)) })),

    ...pixelCommands({ easel: desk.easel, t, menu: "draw", which: "id?, frame?", near: true, now: piece ? { id: piece.id, frame: seen } : null, target: ({ id = piece?.id, frame }) => { const one = pieces.find((other) => other.id === id); return !one ? failed("no-such-piece", id === undefined ? "No piece is selected." : `There is no piece "${String(id)}".`) : done({ id: one.id, frame: frame === undefined ? (one.id === piece?.id ? seen : 0) : Number(frame) }); } }),
    frameOrder("repeat", "Repetir el fotograma", noPiece, () => ({ repeat: true })), frameOrder("earlier", "Adelantar el fotograma", noFrame, (frame) => ({ to: frame - 1 })), frameOrder("later", "Retrasar el fotograma", noFrame, (frame) => ({ to: frame + 1 })), frameOrder("remove", "Quitar el fotograma", noFrame, () => ({ remove: true })),
    order("frames.list", "{ id? } → each frame of its animation: which one of those that are drawn it is, for how many times it is seen and how many pixels are painted on it", onPiece((one) => done({ clip: one.settings.clip, perSecond: one.settings.fps, frames: beatsOf(one).map(({ of, hold }, frame) => ({ frame, of, hold, painted: countPainted(one.paint, one, frame) })) })), "draw"),
    order("frames.hold", "{ id?, frame?, times }: how long it is seen, from 1 to 60 times", onFrame((one, frame, { times }) => stage.frame(one.id, frame, { hold: Number(times) })), "draw"),
    order("frames.move", "{ id?, frame?, to }: its place in the animation", onFrame((one, frame, { to }) => stage.frame(one.id, frame, { to: Number(to) })), "draw"),

    flip("view.hands", "work", "Mover piezas con el ratón", view.hands, (hands) => setView({ hands }), "Shift+M"), flip("view.grid", "work", "Cuadrícula de píxeles", view.grid, (grid) => setView({ grid }), "Shift+G"),
    ...(game?.floor ? [flip("view.floor", "work", "Suelo por donde se anda", game.floor.on, (on) => { if (on !== game.floor!.on) game.floor!.toggle(); }, "Shift+F")] : []),
    { id: "view.preview", menu: "view", section: "work", label: t("Vista previa del juego"), keys: "Shift+Q", on: desk.panels.some(({ id, seen: shown }) => id === "preview" && shown), args: "{ on? }: the window with what whoever plays will see", run: ({ on }) => { desk.showPanel("preview", typeof on === "boolean" ? on : !desk.panels.some(({ id, seen: shown }) => id === "preview" && shown)); return say(); } },
    { ...flip("view.shrink", "work", "Encoger al alejar, como los personajes", view.shrink, (shrink) => setView({ shrink })), why: now()?.scenes[desk.sceneId]?.depthScale ? undefined : t("En esta sala todos miden lo mismo, estén donde estén.") },
    { id: "view.zoom", menu: "view", section: "Zoom", label: t("Ajustado"), on: view.zoom === 0, args: "{ pixels?: whole number, 0 for fitted }", run: ({ pixels = 0 }) => { if (typeof pixels !== "number" || !Number.isInteger(pixels) || pixels < 0 || pixels > 64) return failed("bad-value", "`pixels` is a whole number from 0 to 64."); setView({ zoom: pixels }); return say(); } },
    ...desk.zooms.map((n): Command => ({ id: `view.zoom.${n}`, menu: "view", section: "Zoom", label: `× ${n}`, on: view.zoom === n, run: () => { setView({ zoom: n }); return say(); } })),
    ...LAYERS.map(([key, label]) => flip(`view.layer.${key}`, "Capas del juego", label, overrides[key] !== false, (on) => setOverrides({ [key]: on }))),
    flip("view.low", "Capas del juego", "Calidad baja, para ir ligero", overrides.quality === "low", (low) => setOverrides({ quality: low ? "low" : null })),

    { id: "perf.measure", menu: "view", section: "Rendimiento", label: t("Medir tres segundos y copiarlo"), args: "{ seconds? } → frames per second, milliseconds of the processor and of the card, draw calls, triangles and memory", run: async ({ seconds }) => { const made = await measure(typeof seconds === "number" ? seconds : 3); if (made.ok) await desk.copy(JSON.stringify(made.value, null, 1)); return made; } },
    { id: "perf.layers", menu: "view", section: "Rendimiento", label: t("Medir qué cuesta cada capa"), args: "{ seconds? } → what each layer of the picture costs, the dearest first. It takes about twenty seconds", run: async ({ seconds }) => { const made = await measureLayers(undefined, typeof seconds === "number" ? seconds : 1); if (made.ok) await desk.copy(JSON.stringify(made.value, null, 1)); return made; } },

    // What is drawn, to the pixel.
    order("assets.change", "{ id?, name?, x?, y?, height?, angle?, depthRow?, lit?, hidden?, locked?, settings? }: `assets.settings` tells what there is", onPiece((one, { id: _, ...change }) => stage.change(one.id, change as PieceChange)), "assets"),
    order("assets.settings", "() → every control of the drawing, with its limits and what it is worth in the piece that is selected", () => done(SECTIONS.map(({ id, fields, when }) => ({ id, ...(piece ? { here: !when || when(piece) } : {}), fields: fields.map(({ when: only, label: _, ...field }) => ({ ...field, ...(piece ? { now: piece.settings[field.key], here: !only || only(piece) } : {}) })) }))), "assets"),
    order("assets.read", "{ id?, frame?, layer? } → { rows, legend, foot }: the drawing as text, one letter for each pixel", onPiece((one, args) => { const made = picture(one, args); return made.ok ? done({ ...toText(made.value.data), foot: made.value.seen.foot, frames: beatsOf(one).length }) : made; }), "assets"),
    order("assets.paint", "{ id?, frame?, rows, legend, at? }: as `assets.read` gives it; a space leaves what there is and a dot takes it away. at: where its corner goes, [0, 0] by default. Or { pixels: [[x, y, \"#rrggbb\"], …] }. layer: one of `pixels.layers`; without it, the one in use, and only inside what is selected", onPiece((one, args) => {
      const made = picture(one, args); if (!made.ok) return made; const { foot } = made.value.seen, list = Array.isArray(args.pixels) ? (args.pixels as [number, number, string][]).map(([x, y, colour]) => ({ at: [x, y] as const, colour })) : fromText(args as unknown as TextPicture, (args.at as [number, number] | undefined) ?? [0, 0]);
      if (typeof list === "string") return failed("bad-value", list, "Ask for `assets.read` to see how it is written."); if (list.some(({ at: [x, y], colour }) => !Number.isInteger(x) || !Number.isInteger(y) || (colour !== "" && !isHex(colour)))) return failed("bad-value", "Each pixel is [x, y, \"#rrggbb\"], with whole numbers; an empty colour takes it away.");
      const pixels = Object.fromEntries(list.map(({ at: [x, y], colour }) => [`${x - foot.x},${y - foot.y}`, colour])), frame = Number(args.frame ?? 0); return typeof args.layer === "string" ? stage.paint(one.id, frame, pixels, "", args.layer) : one.locked ? stage.paint(one.id, frame, pixels) : desk.easel.paint({ id: one.id, frame }, pixels);
    }), "assets"),
    order("assets.unpaint", "{ id?, frame?, layer? }: takes away what was painted on a frame, on a layer or on all", onPiece((one, { frame = 0, layer }) => stage.paint(one.id, Number(frame), null, "", typeof layer === "string" ? layer : undefined)), "assets"),
    order("assets.animate", "{ id?, clip, frames? }: one of its animations; clip: null, still", onPiece((one, { clip, frames }) => stage.animate(one.id, clip === null || clip === undefined ? null : String(clip), typeof frames === "number" ? frames : undefined)), "assets"),
    order("assets.palette", "{ id?, count } → its own colours, and it is drawn with them", onPiece((one, { count = 16 }) => stage.palette(one.id, Number(count))), "assets"),

    ...adventureCommands(desk),

    // What is written in the game. Each value has a path.
    order("content.list", "{ path? } → what there is inside: `scenes/<room>/lighting/lights`. Without a path, the whole", onContent((tree, { path = "" }) => { const value = path === "" ? tree : readAt(tree, String(path)); return value === undefined ? failed("no-such-path", `There is no "${String(path)}".`, "Go in step by step, or look for it with `content.find`.") : typeof value === "object" && value !== null ? done(childrenOf(value, String(path))) : done(value); })),
    order("content.get", "{ path } → the whole value, as JSON", onContent((tree, { path = "" }) => { const value = readAt(tree, String(path)); return value === undefined ? failed("no-such-path", `There is no "${String(path)}".`) : done(value); })),
    order("content.find", "{ text } → the paths where that is said, in a name or in a value", onContent((tree, { text = "" }) => done(found(tree, String(text))))),
    order("content.set", "{ path, value }: changes it in the game that is running. What would break it is refused. In a list, or among the rooms, the objects and the conversations, something whole with an `id` of its own is new", ({ path, value }) => (typeof path !== "string" || value === undefined ? failed("bad-value", "It needs a `path` and a `value`.") : stage.edit(path, value))),
    order("content.reset", "{ path? }: back to what was written; without a path, everything", ({ path = "" }) => stage.edit(String(path), undefined)),
    order("content.remove", "{ path }: takes something whole out of the game", ({ path }) => stage.drop(String(path))),
    order("content.changes", "() → what has been changed, by its paths. `file.save` writes it in the project, or it can be taken to the source of the game by hand", () => done(stage.getState().edits)),
    order("content.open", "{ path }: shows it in its window", ({ path = "" }) => { setView({ path: String(path) }); desk.showPanel("content", true); return say(); }),
    order("layers.list", "{ room? } → its planes, sprites, overlays and lights, with their paths", ({ room = desk.sceneId }) => (written ? done(layersOf(written, stage.getState().edits, String(room))) : noGame())),
    order("layers.open", "{ path }: opens a plane, a sprite or an overlay as a piece, in its place, to be painted", ({ path }) => desk.openLayer(String(path))),

    // Playing any part of it.
    { id: "play.enter", menu: "play", section: "script", label: t("Al entrar en la sala"), why: written && playable(readAt(written, `scenes/${desk.sceneId}/onEnter`)) ? undefined : t("Aquí no pasa nada al entrar."), args: "{ branch? }", run: onContent((tree, { branch = 0 }) => playAt(tree, `scenes/${desk.sceneId}/onEnter`, Number(branch))) },
    { id: "play.pause", menu: "play", section: "script", label: t("Pausa"), keys: "Shift+P", on: getPauseState().paused, run: () => { const runtime = getGameRuntime(); if (!runtime) return noGame(); if (runtime.isPaused()) runtime.resume(); else runtime.pause(); return done({ paused: runtime.isPaused() }); } },
    { id: "play.stop", menu: "play", section: "script", label: t("Parar lo que suena"), keys: "Shift+X", run: () => { stopScripts(); return say(); } },
    ...Object.keys(written?.dialogues ?? {}).map((id): Command => ({ id: `play.dialogue.${id}`, menu: "play", section: "Diálogos", label: id, run: onContent((tree) => playDialogue(tree, id)) })),
    order("play.at", "{ path, branch? }: plays a script of the content, or one of its branches, whether its condition holds or not", onContent((tree, { path, branch = 0 }) => playAt(tree, String(path), Number(branch))), "play"),
    order("play.dialogue", "{ id, node? }: a conversation, from any of its nodes", onContent((tree, { id, node }) => playDialogue(tree, String(id), node === undefined ? undefined : String(node))), "play"),
    order("play.flags", "() → every flag that the game knows of, and what it is worth", onContent((tree) => { const { flags } = getWorldState(); return done(Object.fromEntries([...new Set([...flagsOf(tree), ...Object.keys(flags)])].sort().map((name) => [name, flags[name] ?? null]))); }), "play"),
    order("play.flag", "{ name, value }: changes a flag of this game", ({ name, value }) => { if (typeof name !== "string" || !["boolean", "number", "string"].includes(typeof value)) return failed("bad-value", "It needs a `name`, and a `value` that is true, false, a number or a text."); getWorldState().setFlag(name, value as string | number | boolean); return done({ [name]: value }); }, "play"),
    order("play.can", "() → what whoever plays can do now, each with a sentence", () => window.__pointclick?.legalActions() ?? noGame(), "play"),
    order("play.see", "() → what whoever plays sees: things, exits, what is carried and the conversation", () => window.__pointclick?.observe() ?? noGame(), "play"),
    order("play.act", "{ action }: does one of `play.can`, walking included, and tells what was said and what changed", ({ action }) => (window.__pointclick?.act(action as never) ?? noGame()) as Promise<Result<unknown>>, "play"),

    ...(game?.begin ? (game.moments ?? []).map((moment): Command => ({ id: `game.moment.${moment.id}`, menu: "game", section: "Momento", label: moment.label, run: () => { game.begin!(moment.id); return say(); } })) : []),
    ...roomsOf(now(), game?.rooms ?? [], desk.locale).map((room): Command => ({ id: `game.room.${room.id}`, menu: "game", section: "Sala", label: room.label, on: room.id === desk.sceneId, args: "{ at?: [x, y] }", run: ({ at }) => { if (!game?.rooms.some(({ id }) => id === room.id)) return goTo(room.id); game.go(room.id, Array.isArray(at) ? [Number(at[0]), Number(at[1])] : undefined); return say(); } })),
    ...(game?.items ?? []).map((item): Command => ({ id: `game.item.${item.id}`, menu: "game", section: "Dar objeto", label: item.label, on: held.includes(item.id), why: held.includes(item.id) ? t("Ya lo llevas.") : undefined, run: () => { game!.give(item.id); return say(); } })),

    ...desk.panels.map(({ id, title, seen }): Command => ({ id: `windows.${id}`, menu: "windows", section: "windows", label: title, on: seen, args: "{ on? }", run: ({ on }) => { desk.showPanel(id, typeof on === "boolean" ? on : !seen); return say(); } })),
    // Those of a piece are there though there is none, to say what is missing.
    ...([["piece", "Pieza"], ["asset", "Asset"], ["pixels", "Pixelado"], ["history", "Historial"]] as const).filter(([id]) => desk.panels.length > 0 && !desk.panels.some((one) => one.id === id)).map(([id, label]): Command => ({ id: `windows.${id}`, menu: "windows", section: "windows", label: t(label), why: noPiece, run: () => { desk.showPanel(id, true); return say(); } })),
    ...(desk.goTo ? TABLES.map(({ id, name }, i): Command => ({ id: `table.${id}`, menu: "windows", section: "Mesas de trabajo", label: t(name), keys: `Alt+${i + 1}`, on: view.table === id, args: "(): goes to that working table: its panels, its menus and its view", run: () => { desk.goTo!(id); return say(); } })) : []),
    ...(desk.goTo ? drawCommands({ t, stage, sceneId: desk.sceneId, frame: view.frame, now: view.table, setFrame: (frame) => setView({ frame }), open: desk.goTo, openLayer: desk.openLayer }) : []),
    { id: "windows.all", menu: "windows", section: "all", label: t("Solo el juego"), keys: "Shift+Tab", on: desk.bare, args: "{ on? }", run: ({ on }) => { desk.showSides(typeof on === "boolean" ? !on : desk.bare); return say(); } },
    ...layoutCommands(desk.table, t, "windows"),
    ...helpCommands({ t, show: () => desk.showPanel("help", true), find: () => desk.find?.() }),
  ];
}

