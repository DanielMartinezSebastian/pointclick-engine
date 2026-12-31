// Everything that the editor can do, once: the menus, the keys and the agents (`window.__editor`) take it from this list. Something new goes here, and all three have it.
import type { StudioGame, StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { STYLES } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import type { Piece, Stage } from "../stage/stage";
import type { Word } from "../panels/words";
import { measure, measureLayers } from "../perf/meter";
import type { WorkView } from "./view";

export const MENUS = [["file", "Archivo"], ["edit", "Edición"], ["assets", "Assets"], ["view", "Vista"], ["game", "Juego"], ["windows", "Ventanas"]] as const satisfies readonly (readonly [string, Word])[];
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

export const WINDOWS = [["scene", "Escena"], ["piece", "Pieza"], ["pixels", "Pixelado"], ["view", "Vista de trabajo"], ["debug", "Debug"], ["perf", "Rendimiento"]] as const satisfies readonly (readonly [string, Word])[];
export const LAYERS = [["lights", "Luces"], ["shadows", "Sombras"], ["atmosphere", "Atmósfera"], ["sky", "Luna y estrellas"], ["weather", "Lluvia y niebla"], ["particles", "Partículas"], ["cameraEffects", "Efectos de cámara"], ["time", "Tiempo en marcha"]] as const satisfies readonly (readonly [Exclude<keyof StudioOverrides, "quality">, Word])[];

export function commandsOf(desk: Desk): Command[] {
  const { t, stage, view, setView, overrides, setOverrides, game } = desk, { pieces, selected, undo, redo } = stage.getState(), here = pieces.filter((piece) => piece.scene === desk.sceneId), piece = here.find(({ id }) => id === selected);
  const say = (value: unknown = undefined) => done(value), noPiece = piece ? undefined : t("Elige antes una pieza."), held = game?.held() ?? [];
  /** On the piece that is told, or on the one that is selected. */
  const onPiece = (what: (piece: Piece, args: Args) => Result<unknown> | Promise<Result<unknown>>) => (args: Args) => {
    const id = args.id ?? piece?.id, found = stage.getState().pieces.find((one) => one.id === id);
    return found ? what(found, args) : failed("no-such-piece", id === undefined ? "No piece is selected." : `There is no piece "${String(id)}".`, pieces.length ? `There are: ${pieces.map((one) => one.id).join(", ")}.` : "Open something first, with `file.import`.");
  };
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

    ...(game?.begin ? (game.moments ?? []).map((moment): Command => ({ id: `game.moment.${moment.id}`, menu: "game", section: "Momento", label: moment.label, run: () => { game.begin!(moment.id); return say(); } })) : []),
    ...(game?.rooms ?? []).map((room): Command => ({ id: `game.room.${room.id}`, menu: "game", section: "Sala", label: room.label, on: room.id === desk.sceneId, args: "{ at?: [x, y] }", run: ({ at }) => { game!.go(room.id, Array.isArray(at) ? [Number(at[0]), Number(at[1])] : undefined); return say(); } })),
    ...(game?.items ?? []).map((item): Command => ({ id: `game.item.${item.id}`, menu: "game", section: "Dar objeto", label: item.label, on: held.includes(item.id), why: held.includes(item.id) ? t("Ya lo llevas.") : undefined, run: () => { game!.give(item.id); return say(); } })),

    ...WINDOWS.filter(([id]) => id !== "debug" || game).map(([id, label]): Command => ({ id: `windows.${id}`, menu: "windows", section: "windows", label: t(label), on: !view.closed.includes(id), args: "{ on? }", run: (args) => { const on = typeof args.on === "boolean" ? args.on : view.closed.includes(id); setView({ closed: on ? view.closed.filter((one) => one !== id) : [...new Set([...view.closed, id])] }); return say(); } })),
    { id: "windows.all", menu: "windows", section: "all", label: view.closed.length ? t("Verlas todas") : t("Cerrarlas todas"), keys: "Shift+Tab", run: () => { setView({ closed: view.closed.length ? [] : WINDOWS.map(([id]) => id) }); return say(); } },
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
  if (command.why !== undefined && !(typeof args.id === "string" && command.args?.includes("id?"))) return failed("not-now", command.why, "`commands()` tells which can be done now.");
  return command.run(args);
}
