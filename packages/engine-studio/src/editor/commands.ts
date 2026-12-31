// Everything that the editor can do, once: the menus, the keys and the agents (`window.__editor`) take it from this list. Something new goes here, and all three have it.
import type { StudioGame, StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { STYLES } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import type { Piece, PieceChange, Stage } from "../stage/stage";
import type { Word } from "../panels/words";
import { getPauseState, getWorldState, getGameRuntime } from "@pointclick-engine/engine-core";
import { fromText, isHex, toText, type TextPicture } from "../paint/paint";
import { measure, measureLayers } from "../perf/meter";
import { LAYERS as DRAWN, type Layer } from "../pixel/settings";
import { applied, childrenOf, found, playable, readAt, type ContentTree } from "./content";
import { SECTIONS } from "./fields";
import { layersOf } from "./layers";
import { flagsOf, playAt, playDialogue, stopScripts } from "./live";
import type { WorkView } from "./view";

export const MENUS = [["file", "Archivo"], ["edit", "Edición"], ["assets", "Assets"], ["view", "Vista"], ["game", "Juego"], ["play", "Reproducir"], ["windows", "Ventanas"]] as const satisfies readonly (readonly [string, Word])[];
export type MenuId = (typeof MENUS)[number][0];
export type Args = Record<string, unknown>;
export interface Command {
  /** It does not change with the language: `edit.undo`. */
  id: string;
  menu: MenuId;
  /** What it is with, inside its menu. */
  section: string;
  label: string;
  /** `Ctrl+Shift+Z`. In a Mac, Ctrl is ⌘. */
  keys?: string;
  /** Something that is on or off. */
  on?: boolean;
  /** Why it cannot be done now. */
  why?: string;
  /** What it takes, for whoever gives the order by name. Without it, it works on the piece that is selected. */
  args?: string;
  /** It needs to be told something: it is for whoever gives orders by name, and is in no menu. */
  silent?: true;
  run(args: Args): Result<unknown> | Promise<Result<unknown>>;
}

/** What the commands work on. */
export interface Desk {
  t: (word: Word | (string & {})) => string;
  stage: Stage;
  sceneId: string;
  view: WorkView;
  setView: (patch: Partial<WorkView>) => void;
  overrides: Readonly<StudioOverrides>;
  setOverrides: (patch: Partial<StudioOverrides>) => void;
  game: StudioGame | null;
  /** What is written in the game that is running. */
  written: ContentTree | null;
  /** Opens one of the layers of the game as a piece, in its place. */
  openLayer(path: string): Promise<Result<unknown>>;
  /** The panels that there are now, and whether each one is seen. */
  panels: readonly { id: string; title: string; seen: boolean }[];
  showPanel(id: string, on: boolean): void;
  showSides(on: boolean): void;
  /** Whether the sides are put away. */
  bare: boolean;
  /** Zooms that make sense in this window. */
  zooms: readonly number[];
  /** Asks the person for files. */
  pick(): void;
  /** Opens what is at an address. */
  fetch(args: Args): Promise<Result<unknown>>;
  download(): Promise<Result<unknown>>;
  copy(text: string): Promise<Result<unknown>>;
  leave(): void;
}

export const LAYERS = [["lights", "Luces"], ["shadows", "Sombras"], ["atmosphere", "Atmósfera"], ["sky", "Luna y estrellas"], ["weather", "Lluvia y niebla"], ["particles", "Partículas"], ["cameraEffects", "Efectos de cámara"], ["time", "Tiempo en marcha"]] as const satisfies readonly (readonly [Exclude<keyof StudioOverrides, "quality">, Word])[];

export function commandsOf(desk: Desk): Command[] {
  const { t, stage, view, setView, overrides, setOverrides, game } = desk, { pieces, selected, undo, redo } = stage.getState(), here = pieces.filter((piece) => piece.scene === desk.sceneId), piece = here.find(({ id }) => id === selected);
  const say = (value: unknown = undefined) => done(value), noPiece = piece ? undefined : t("Elige antes una pieza."), held = game?.held() ?? [];
  /** On the piece that is told, or on the one that is selected. */
  const onPiece = (what: (piece: Piece, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => {
    const id = args.id ?? piece?.id, found = stage.getState().pieces.find((one) => one.id === id);
    return found ? what(found, args) : failed("no-such-piece", id === undefined ? "No piece is selected." : `There is no piece "${String(id)}".`, pieces.length ? `There are: ${pieces.map((one) => one.id).join(", ")}.` : "Open something first, with `file.import`.");
  };
  const { written } = desk, now = () => written && applied(written, stage.getState().edits), noGame = () => failed("no-game", "There is no game under way.", "Begin it first.");
  const onContent = (what: (tree: ContentTree, args: Args) => Result<unknown>) => (args: Args) => { const tree = now(); return tree ? what(tree, args) : noGame(); };
  const order = (id: string, args: string, run: Command["run"], menu: MenuId = "game"): Command => ({ id, menu, section: "orders", label: id, args, silent: true, run });
  const picture = (one: Piece, { frame = 0, layer }: Args) => { const seen = stage.inspect(one.id, Number(frame)), wanted = (layer ?? (one.lit ? "albedo" : "final")) as Layer; return !seen ? failed("no-such-frame", `There is no frame ${String(frame)}.`) : !(wanted in DRAWN) ? failed("bad-value", `There is no layer "${String(layer)}".`, `There are: ${Object.keys(DRAWN).join(", ")}.`) : done({ seen, data: { width: seen.width, height: seen.height, data: seen.layers[wanted] } }); };
  const flip = (id: string, section: string, label: Word, on: boolean, set: (on: boolean) => void, keys?: string): Command => ({ id, menu: "view", section, label: t(label), on, ...(keys ? { keys } : {}), args: "{ on? }", run: (args) => { set(typeof args.on === "boolean" ? args.on : !on); return say(); } });
  const mark = (id: string, label: Word, key: "lit" | "hidden" | "locked"): Command => ({ id, menu: "assets", section: "piece", label: t(label), on: Boolean(piece?.[key]), why: noPiece, args: "{ id?, on? }", run: onPiece((one, { on }) => stage.change(one.id, { [key]: typeof on === "boolean" ? on : !one[key] })) });

  return [
    { id: "file.import", menu: "file", section: "open", label: t("Importar modelo o imagen"), keys: "Ctrl+O", args: "{ url, id?, x?, y?, height? }", run: (args) => { if (args.url !== undefined) return desk.fetch(args); desk.pick(); return say(); } },
    { id: "file.download", menu: "file", section: "save", label: t("Descargar todo (ZIP)"), keys: "Ctrl+S", why: pieces.length ? undefined : t("No hay piezas."), run: () => desk.download() },
    ...(game?.report ? [{ id: "file.report", menu: "file", section: "report", label: t("Copiar informe"), run: () => desk.copy(game.report!(false)) }, { id: "file.report-save", menu: "file", section: "report", label: t("Copiar informe con la partida"), run: () => desk.copy(game.report!(true)) }] satisfies Command[] : []),
    { id: "file.leave", menu: "file", section: "leave", label: t("Salir del editor"), run: () => { desk.leave(); return say(); } },

    { id: "edit.undo", menu: "edit", section: "history", label: t("Deshacer"), keys: "Ctrl+Z", why: undo ? undefined : t("No hay nada que deshacer."), run: () => stage.undo() },
    { id: "edit.redo", menu: "edit", section: "history", label: t("Rehacer"), keys: "Ctrl+Shift+Z", why: redo ? undefined : t("No hay nada que rehacer."), run: () => stage.redo() },
    { id: "edit.duplicate", menu: "edit", section: "piece", label: t("Duplicar"), keys: "Ctrl+D", why: noPiece, args: "{ id? }", run: onPiece((one) => stage.duplicate(one.id)) },
    { id: "edit.remove", menu: "edit", section: "piece", label: t("Quitar"), keys: "Delete", why: noPiece, args: "{ id? }", run: onPiece((one) => stage.remove(one.id)) },
    { id: "edit.next", menu: "edit", section: "select", label: t("Seleccionar la siguiente"), keys: "Alt+ArrowDown", why: here.length ? undefined : t("No hay piezas."), run: () => stage.select(here[(here.findIndex(({ id }) => id === selected) + 1) % here.length]?.id ?? null) },
    { id: "edit.select", menu: "edit", section: "select", label: t("No seleccionar nada"), why: noPiece, args: "{ id: a piece, or null }", run: (args) => stage.select(typeof args.id === "string" ? args.id : null) },

    mark("assets.lit", "Reacciona a la luz de la sala", "lit"), mark("assets.hidden", "Oculta", "hidden"), mark("assets.locked", "Bloqueada", "locked"),
    { id: "assets.tint", menu: "assets", section: "light", label: t("Teñir con la luz de la sala"), why: noPiece, args: "{ id? }", run: onPiece((one) => stage.light(one.id)) },
    ...STYLES.map(({ id, name }): Command => ({ id: `assets.style.${id}`, menu: "assets", section: "Estilo", label: t(name), why: noPiece, args: "{ id? }", run: onPiece((one) => stage.style(one.id, id)) })),

    flip("view.hands", "work", "Mover piezas con el ratón", view.hands, (hands) => setView({ hands }), "Shift+M"), flip("view.grid", "work", "Cuadrícula de píxeles", view.grid, (grid) => setView({ grid }), "Shift+G"),
    ...(game?.floor ? [flip("view.floor", "work", "Suelo por donde se anda", game.floor.on, (on) => { if (on !== game.floor!.on) game.floor!.toggle(); }, "Shift+F")] : []),
    { id: "view.zoom", menu: "view", section: "Zoom", label: t("Ajustado"), on: view.zoom === 0, args: "{ pixels?: whole number, 0 for fitted }", run: ({ pixels = 0 }) => { if (typeof pixels !== "number" || !Number.isInteger(pixels) || pixels < 0 || pixels > 64) return failed("bad-value", "`pixels` is a whole number from 0 to 64."); setView({ zoom: pixels }); return say(); } },
    ...desk.zooms.map((n): Command => ({ id: `view.zoom.${n}`, menu: "view", section: "Zoom", label: `× ${n}`, on: view.zoom === n, run: () => { setView({ zoom: n }); return say(); } })),
    ...LAYERS.map(([key, label]) => flip(`view.layer.${key}`, "Capas del juego", label, overrides[key] !== false, (on) => setOverrides({ [key]: on }))),
    flip("view.low", "Capas del juego", "Calidad baja, para ir ligero", overrides.quality === "low", (low) => setOverrides({ quality: low ? "low" : null })),

    { id: "perf.measure", menu: "view", section: "Rendimiento", label: t("Medir tres segundos y copiarlo"), args: "{ seconds? } → frames per second, milliseconds of the processor and of the card, draw calls, triangles and memory", run: async ({ seconds }) => { const made = await measure(typeof seconds === "number" ? seconds : 3); if (made.ok) await desk.copy(JSON.stringify(made.value, null, 1)); return made; } },
    { id: "perf.layers", menu: "view", section: "Rendimiento", label: t("Medir qué cuesta cada capa"), args: "{ seconds? } → what each layer of the picture costs, the dearest first. It takes about twenty seconds", run: async ({ seconds }) => { const made = await measureLayers(undefined, typeof seconds === "number" ? seconds : 1); if (made.ok) await desk.copy(JSON.stringify(made.value, null, 1)); return made; } },

    // What is drawn, to the pixel.
    order("assets.change", "{ id?, name?, x?, y?, height?, angle?, depthRow?, lit?, hidden?, locked?, settings? }: `assets.settings` tells what there is", onPiece((one, { id: _, ...change }) => stage.change(one.id, change as PieceChange)), "assets"),
    order("assets.settings", "() → every control of the drawing, with its limits and what it is worth in the piece that is selected", () => done(SECTIONS.map(({ id, fields, when }) => ({ id, ...(piece ? { here: !when || when(piece) } : {}), fields: fields.map(({ when: only, label: _, ...field }) => ({ ...field, ...(piece ? { now: piece.settings[field.key], here: !only || only(piece) } : {}) })) }))), "assets"),
    order("assets.read", "{ id?, frame?, layer? } → { rows, legend, foot }: the drawing as text, one letter for each pixel", onPiece((one, args) => { const made = picture(one, args); return made.ok ? done({ ...toText(made.value.data), foot: made.value.seen.foot, frames: one.settings.frames }) : made; }), "assets"),
    order("assets.paint", "{ id?, frame?, rows, legend, at? }: as `assets.read` gives it; a space leaves what there is and a dot takes it away. at: where its corner goes, [0, 0] by default. Or { pixels: [[x, y, \"#rrggbb\"], …] }", onPiece((one, args) => {
      const made = picture(one, args); if (!made.ok) return made; const { foot } = made.value.seen, list = Array.isArray(args.pixels) ? (args.pixels as [number, number, string][]).map(([x, y, colour]) => ({ at: [x, y] as const, colour })) : fromText(args as unknown as TextPicture, (args.at as [number, number] | undefined) ?? [0, 0]);
      if (typeof list === "string") return failed("bad-value", list, "Ask for `assets.read` to see how it is written."); if (list.some(({ at: [x, y], colour }) => !Number.isInteger(x) || !Number.isInteger(y) || (colour !== "" && !isHex(colour)))) return failed("bad-value", "Each pixel is [x, y, \"#rrggbb\"], with whole numbers; an empty colour takes it away.");
      return stage.paint(one.id, Number(args.frame ?? 0), Object.fromEntries(list.map(({ at: [x, y], colour }) => [`${x - foot.x},${y - foot.y}`, colour])));
    }), "assets"),
    order("assets.unpaint", "{ id?, frame? }: takes away what was painted on a frame", onPiece((one, { frame = 0 }) => stage.paint(one.id, Number(frame), null)), "assets"),
    order("assets.animate", "{ id?, clip, frames? }: one of its animations; clip: null, still", onPiece((one, { clip, frames }) => stage.animate(one.id, clip === null || clip === undefined ? null : String(clip), typeof frames === "number" ? frames : undefined)), "assets"),
    order("assets.palette", "{ id?, count } → its own colours, and it is drawn with them", onPiece((one, { count = 16 }) => stage.palette(one.id, Number(count))), "assets"),

    // What is written in the game. Each value has a path.
    order("content.list", "{ path? } → what there is inside: `scenes/<room>/lighting/lights`. Without a path, the whole", onContent((tree, { path = "" }) => { const value = path === "" ? tree : readAt(tree, String(path)); return value === undefined ? failed("no-such-path", `There is no "${String(path)}".`, "Go in step by step, or look for it with `content.find`.") : typeof value === "object" && value !== null ? done(childrenOf(value, String(path))) : done(value); })),
    order("content.get", "{ path } → the whole value, as JSON", onContent((tree, { path = "" }) => { const value = readAt(tree, String(path)); return value === undefined ? failed("no-such-path", `There is no "${String(path)}".`) : done(value); })),
    order("content.find", "{ text } → the paths where that is said, in a name or in a value", onContent((tree, { text = "" }) => done(found(tree, String(text))))),
    order("content.set", "{ path, value }: changes it in the game that is running. What would break it is refused", ({ path, value }) => (typeof path !== "string" || value === undefined ? failed("bad-value", "It needs a `path` and a `value`.") : stage.edit(path, value))),
    order("content.reset", "{ path? }: back to what was written; without a path, everything", ({ path = "" }) => stage.edit(String(path), undefined)),
    order("content.changes", "() → what has been changed, by its paths: this is what has to be written in the files of the game", () => done(stage.getState().edits)),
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
    ...(game?.rooms ?? []).map((room): Command => ({ id: `game.room.${room.id}`, menu: "game", section: "Sala", label: room.label, on: room.id === desk.sceneId, args: "{ at?: [x, y] }", run: ({ at }) => { game!.go(room.id, Array.isArray(at) ? [Number(at[0]), Number(at[1])] : undefined); return say(); } })),
    ...(game?.items ?? []).map((item): Command => ({ id: `game.item.${item.id}`, menu: "game", section: "Dar objeto", label: item.label, on: held.includes(item.id), why: held.includes(item.id) ? t("Ya lo llevas.") : undefined, run: () => { game!.give(item.id); return say(); } })),

    ...desk.panels.map(({ id, title, seen }): Command => ({ id: `windows.${id}`, menu: "windows", section: "windows", label: title, on: seen, args: "{ on? }", run: ({ on }) => { desk.showPanel(id, typeof on === "boolean" ? on : !seen); return say(); } })),
    { id: "windows.all", menu: "windows", section: "all", label: t("Solo el juego"), keys: "Shift+Tab", on: desk.bare, args: "{ on? }", run: ({ on }) => { desk.showSides(typeof on === "boolean" ? !on : desk.bare); return say(); } },
  ];
}

/** Whether that key is that of a command. */
export function pressed(keys: string, event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">): boolean {
  const parts = keys.split("+"), key = parts.at(-1)!.toLowerCase(), has = (name: string) => parts.includes(name);
  return event.key.toLowerCase() === key && (event.ctrlKey || event.metaKey) === has("Ctrl") && event.shiftKey === has("Shift") && event.altKey === has("Alt");
}

/** Gives an order by its name. */
export async function runCommand(list: readonly Command[], id: string, args: Args = {}): Promise<Result<unknown>> {
  const command = list.find((one) => one.id === id);
  if (!command) { const menu = String(id).split(".")[0], alike = list.filter((one) => one.id.startsWith(`${menu}.`)); return failed("no-such-command", `There is no command "${id}".`, `There are: ${(alike.length ? alike : list).slice(0, 24).map((one) => one.id).join(", ")}.`); }
  // On a piece that is named, it does not matter which one is selected.
  if (command.why !== undefined && !(typeof args.id === "string" && command.args?.includes("id"))) return failed("not-now", command.why, "`commands()` tells which can be done now.");
  return command.run(args);
}
