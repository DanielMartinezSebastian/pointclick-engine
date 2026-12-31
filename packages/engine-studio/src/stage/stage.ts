// The pieces that are being placed in the rooms of a game. It knows nothing of windows or of Three.js: whoever draws comes from outside, so it can be tested and used by an agent.
import { DEFAULT_SCENE_CAMERA, sceneAuthoring, type GameScene } from "@pointclick-engine/engine-core";
import type { SpritePose } from "@pointclick-engine/engine-core/advanced";
import type { Rect } from "../pixel/sheet";
import { DEFAULTS, STYLES, withStyle, type Settings } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import { gridOf, rectAt } from "./native";
import { edited, type ContentTree, type Edits } from "../editor/content";
import { wrongSettings } from "../editor/fields";
import { painted, type Paint, type Pixels } from "../paint/paint";
import type { Frame } from "../pixel/pixels";
import { packZip, rimOf, type Packed } from "./pack";

/** A piece: what it is, where it stands and how it is drawn. All of it can be written as JSON. */
export interface Piece {
  id: string;
  name: string;
  scene: string;
  kind: "model" | "picture";
  /** Where it came from, if it can be asked for again. */
  url?: string;
  /** The pixel of the room its foot is on. The row says how far away it is, and what goes in front of what. */
  x: number;
  y: number;
  /** The row that decides what goes in front, if it is not that of its foot (something hanging on a wall). */
  depthRow?: number;
  /** Height in pixels of the game. */
  height: number;
  /** Which way it looks, in degrees. */
  angle: number;
  settings: Settings;
  hidden: boolean;
  locked: boolean;
  /** The lights of the room light it as they are at each moment, instead of the light it is drawn with. */
  lit?: boolean;
  /** What is painted by hand over its drawing (`paint/paint.ts`). */
  paint?: Paint;
}
/** A drawing already made: its picture (and its normals, if it is `lit`), what part of the canvas it takes and where its foot was. */
export interface Drawn { url: string; normal?: string; box: Rect; foot: { x: number; y: number } }
/** What has been opened. */
export interface Opened { name: string; kind: Piece["kind"]; clips: string[]; /** Its own height in pixels, if it is a picture. */ height?: number }
export interface Look { clips: { id: string; count: number }[]; sheet?: Pick<Settings, "sheet" | "columns" | "rows">; /** In its own pixels. */ height?: number; box?: Rect; whole?: [number, number] }
/** A frame to be looked at from close: `foot` is where its foot is in it. */
export interface Inspected { width: number; height: number; foot: { x: number; y: number }; layers: Omit<Frame, "width" | "height"> }
/** Whoever opens files and draws them (`createDrawer`, in the browser). */
export interface Drawer {
  open(id: string, files: readonly File[]): Promise<Opened>;
  /** `rough`: faster and coarser, while it is being turned. */
  draw(piece: Piece, rough?: boolean): Promise<Drawn[]>;
  /** What there is in it: its animations, and for a picture what part of it is drawn. `fresh`: it also looks at how it should be cut, if it is a sprite sheet. */
  look?(piece: Piece, fresh?: boolean): Look | null;
  /** One frame, layer by layer, with what is painted on it. */
  inspect?(piece: Piece, index: number): Inspected | null;
  /** The colours that best tell it, from dark to light. */
  own?(piece: Piece, count: number): string[];
  /** The colours of some pictures, from dark to light. */
  colours(urls: readonly string[], count: number): Promise<string[]>;
  /** The files it was opened with. */
  files(id: string): readonly File[];
  /** What there is at the address of a drawing. */
  read(url: string): Promise<Uint8Array>;
  close(id: string): void;
}
/** The game, for what the stage needs of it. */
export interface StageHost {
  scene(): { id: string; scene: GameScene };
  /** Any other room, to know its pixels. */
  sceneById(id: string): Pick<GameScene, "pixelArt" | "ground"> | null;
  onScene(tell: () => void): () => void;
  pose(poses: Record<string, SpritePose | undefined>): void;
  /** What the light multiplies each channel by at a place of the room that is seen; `null`, it has none. */
  light?(place: [number, number, number]): [number, number, number] | null;
  /** What is written in the game, and how it is seen with some changes. */
  content?: { written(): ContentTree | null; show(edits: Edits): void };
}
export interface StageState { pieces: readonly Piece[]; selected: string | null; /** Those that are being drawn. */ busy: readonly string[]; clips: Readonly<Record<string, readonly string[]>>; /** Whether there is something to undo, and to do again. */ undo: boolean; redo: boolean; /** What has been changed of the game itself, by its paths (`editor/content.ts`). */ edits: Edits }
export type PieceChange = Partial<Omit<Piece, "id" | "kind" | "settings">> & { settings?: Partial<Settings> };

/** Pieces and the files they came from. */
interface Moment { pieces: readonly Piece[]; files: ReadonlyMap<string, readonly File[]>; selected: string | null; edits: Edits }
/** What is dragged, or a slider, is one thing to undo and not a hundred. */
const SAME_MS = 800, MOST_MOMENTS = 100;

const FORMAT = 1, NAME = "studio:";
export type StudioFile = { version: typeof FORMAT; pieces: Piece[]; edits?: Edits };
const NOTHING: Edits = {};

/** A room without pixel art may have a floor lower than usual; and the projection has to be that of its pixels. */
const authoringOf = (scene: Pick<GameScene, "pixelArt" | "ground">) => { const [columns, rows] = gridOf(scene); return sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [columns, rows] }, groundY: scene.ground.y }); };

/** What a room is painted with: its colours are not only those of its background, which may be just the sky. */
const picturesOf = ({ background, planes, overlays }: GameScene) => [...new Set([background, ...(planes ?? []).map((plane) => plane.image), ...(overlays ?? []).map((overlay) => overlay.image)].filter((url): url is string => Boolean(url)))].slice(0, 24);

/** Where a drawing falls in the room, in its pixels. */
const boxIn = ({ x, y }: Piece, { foot, box }: Drawn): Rect => ({ x: Math.round(x) - foot.x + box.x, y: Math.round(y) - foot.y + box.y, width: box.width, height: box.height });

export function createStage(host: StageHost, drawer: Drawer) {
  let state: StageState = { pieces: [], selected: null, busy: [], clips: {}, undo: false, redo: false, edits: NOTHING }, count = 0;
  const listeners = new Set<() => void>(), drawn = new Map<string, Drawn[]>(), turns = new Map<string, number>(), started = Date.now();
  const set = (patch: Partial<StageState>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };
  const find = (id: string) => state.pieces.find((piece) => piece.id === id);
  const missing = (id: string) => failed("no-such-piece", `There is no piece "${id}".`, state.pieces.length ? `There are: ${state.pieces.map((piece) => piece.id).join(", ")}.` : "Open something first, with `open`.");

  // ── What has been done ──
  const sources = new Map<string, readonly File[]>(), past: Moment[] = [], future: Moment[] = []; let last = { what: "", at: -Infinity }, quiet = false, travelling = false;
  const now = (): Moment => ({ pieces: state.pieces, files: new Map(sources), selected: state.selected, edits: state.edits });
  const told = () => set({ undo: past.length > 0, redo: future.length > 0 });
  /** Before changing something. */
  function remember(what: string) {
    if (quiet) return; const at = Date.now(), same = what !== "" && what === last.what && at - last.at < SAME_MS; last = { what, at }; if (same) return;
    past.push(now()); if (past.length > MOST_MOMENTS) past.shift(); future.length = 0; told();
  }
  async function travel(from: Moment[], to: Moment[]): Promise<Result<string[]>> {
    if (travelling) return failed("busy", "It is still going to another moment.", "Wait for its answer.");
    const moment = from.pop(); if (!moment) return failed("nothing-to-do", from === past ? "There is nothing to undo." : "There is nothing to do again.");
    travelling = true; to.push(now()); last = { what: "", at: -Infinity };
    try {
      const before = new Map(state.pieces.map((piece) => [piece.id, piece])), other = (id: string) => sources.get(id) !== moment.files.get(id);
      for (const { id } of state.pieces) if (!moment.pieces.some((piece) => piece.id === id) || other(id)) { drawer.close(id); drawn.delete(id); turns.set(id, (turns.get(id) ?? 0) + 1); before.delete(id); if (state.busy.includes(id)) set({ busy: state.busy.filter((one) => one !== id) }); }
      const gone = moment.pieces.filter(({ id }) => !before.has(id)), clips = { ...state.clips }, lost: string[] = [];
      for (const { id, name } of gone) try { clips[id] = (await drawer.open(id, moment.files.get(id) ?? [])).clips; } catch { drawer.close(id); lost.push(name); }
      sources.clear(); moment.files.forEach((all, id) => sources.set(id, all));
      const other2 = moment.edits !== state.edits; set({ pieces: moment.pieces, selected: moment.selected, clips, edits: moment.edits }); if (other2) host.content?.show(moment.edits); told();
      await Promise.all(moment.pieces.filter((piece) => { const old = before.get(piece.id); return !old || redraws(old, piece); }).map((piece) => draw(piece.id))); place();
      return lost.length ? failed("some-missing", `These could not be opened again: ${lost.join(", ")}.`) : done(state.pieces.map(({ id }) => id));
    } finally { travelling = false; }
  }

  /** Takes the pieces of the room that is seen to where they are, and the rest away. */
  const posed = new Set<string>();
  function place(time = Date.now()) {
    const { id, scene } = host.scene(), poses: Record<string, SpritePose | undefined> = {}, seen = new Set<string>();
    for (const piece of state.pieces) {
      const frames = drawn.get(piece.id); if (piece.scene !== id || piece.hidden || !frames?.length) continue;
      const frame = frames[Math.floor(((time - started) / 1000) * piece.settings.fps) % frames.length]!;
      poses[NAME + piece.id] = { image: frame.url, ...(frame.normal ? { normal: frame.normal, receivesLight: true, castShadow: true, rimLight: rimOf(piece, frame.box.height) } : {}), rect: rectAt(gridOf(scene), [piece.x, piece.y], frame.foot, frame.box), baseZ: authoringOf(scene).floorZ(piece.depthRow ?? piece.y) }; seen.add(NAME + piece.id);
    }
    for (const gone of posed) if (!seen.has(gone)) poses[gone] = undefined;
    posed.clear(); seen.forEach((name) => posed.add(name));
    if (Object.keys(poses).length) host.pose(poses);
  }
  const offScene = host.onScene(() => { if (state.edits !== NOTHING) host.content?.show(state.edits); place(); });

  /** Draws it again. If it is asked for something else meanwhile, only the last one counts. */
  async function draw(id: string, rough = false): Promise<Result<Piece>> {
    const piece = find(id); if (!piece) return missing(id);
    const turn = (turns.get(id) ?? 0) + 1; turns.set(id, turn); set({ busy: [...new Set([...state.busy, id])] });
    try {
      const frames = await drawer.draw(piece, rough); if (turns.get(id) !== turn || !find(id)) return done(piece);
      drawn.set(id, frames); place(); return frames.length ? done(find(id)!) : failed("nothing-drawn", `"${id}" has nothing to be seen with these settings.`, "Its background may have been taken away whole: try `cutout: false`.");
    } catch (error) { return failed("cannot-draw", error instanceof Error ? error.message : String(error)); }
    finally { if (turns.get(id) === turn) set({ busy: state.busy.filter((one) => one !== id) }); }
  }

  /** What makes the drawing itself another one, and not only its place. */
  const redraws = (before: Piece, after: Piece) => before.height !== after.height || before.angle !== after.angle || before.settings !== after.settings || Boolean(before.lit) !== Boolean(after.lit) || before.paint !== after.paint;

  const stage = {
    getState: () => state,
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    /** Opens a model or a picture and stands it in the room that is seen, in the middle and at its size if it is not said where. */
    async open(files: readonly File[], where: { id?: string; url?: string; name?: string; x?: number; y?: number; height?: number; depthRow?: number; /** Exactly as it is, over that rectangle of the room, in its pixels: something that already was in the game. */ over?: Rect; fps?: number } = {}): Promise<Result<Piece>> {
      const { id: scene, scene: room } = host.scene(); if (!scene) return failed("no-scene", "There is no room to put it in.", "Wait until the game has begun.");
      const id = where.id ?? `piece-${++count}`; if (find(id)) return failed("id-taken", `There is already a piece "${id}".`);
      try {
        const opened = await drawer.open(id, files), [columns, rows] = gridOf(room), style = STYLES[0]!, picture = opened.kind === "picture";
        const colours = await drawer.colours(picturesOf(room), 48).catch(() => []);
        const settings: Settings = { ...withStyle(DEFAULTS, style.settings), clip: opened.clips[0] ?? "", frames: 1, fps: 8, outline: "none", rimLight: room.lighting ? 50 : 0, ...(picture ? { shading: "flat" as const, elevation: 0 } : {}), ...(colours.length > 1 ? { palette: "custom" as const, customPalette: colours } : {}) };
        let piece: Piece = { id, name: where.name ?? opened.name, scene, kind: opened.kind, ...(where.url ? { url: where.url } : {}), x: where.x ?? Math.round(columns / 2), y: where.y ?? Math.round(rows * 0.85), height: where.height ?? Math.min(opened.height ?? Infinity, Math.round(rows * 0.3)), angle: 0, settings, hidden: false, locked: false, lit: room.lighting !== undefined };
        let clips: readonly string[] = opened.clips;
        if (picture) {
          const seen = drawer.look?.(piece, where.over === undefined), first = seen?.clips[0];
          if (seen && first) { clips = seen.clips.length > 1 || first.count > 1 ? seen.clips.map((clip) => clip.id) : []; piece = { ...piece, height: where.height ?? Math.min(seen.height ?? Infinity, Math.round(rows * 0.3)), settings: { ...piece.settings, ...seen.sheet, clip: first.id, frames: Math.min(64, first.count), fps: where.fps ?? 10 } }; }
          if (where.over && seen?.box && seen.whole) {
            const { over } = where, [w, h] = seen.whole, { box } = seen;
            piece = { ...piece, x: Math.round(over.x + ((box.x + box.width / 2) / w) * over.width), y: Math.round(over.y + ((box.y + box.height) / h) * over.height), height: Math.max(2, Math.round((box.height / h) * over.height)), settings: { ...piece.settings, palette: "render", outline: "none", islands: 0, orphans: false, relief: 0, rimLight: 0 } };
          }
        }
        if (where.depthRow !== undefined) piece = { ...piece, depthRow: where.depthRow };
        remember(""); sources.set(id, files); set({ pieces: [...state.pieces, piece], selected: id, clips: { ...state.clips, [id]: clips } });
        return await draw(id);
      } catch (error) { drawer.close(id); return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    },
    /** Another one like it, beside it. */
    async duplicate(id: string): Promise<Result<Piece>> {
      const piece = find(id); if (!piece) return missing(id);
      let copy = `piece-${++count}`; while (find(copy)) copy = `piece-${++count}`;
      const base = piece.name.replace(/ \d+$/, ""), names = new Set(state.pieces.map(({ name }) => name)); let n = 2; while (names.has(`${base} ${n}`)) n++;
      try {
        const from = sources.get(id) ?? drawer.files(id), opened = await drawer.open(copy, from);
        remember(""); sources.set(copy, from); set({ pieces: [...state.pieces, { ...piece, id: copy, name: `${base} ${n}`, x: piece.x + 12, locked: false }], selected: copy, clips: { ...state.clips, [copy]: opened.clips } }); return await draw(copy);
      } catch (error) { drawer.close(copy); return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    },
    /** Moves it, turns it or draws it some other way. What is not said stays as it is. */
    async change(id: string, { settings, ...rest }: PieceChange, rough = false): Promise<Result<Piece>> {
      const before = find(id); if (!before) return missing(id);
      if (before.locked && rest.locked !== false) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`.");
      for (const key of ["x", "y", "height", "angle"] as const) if (rest[key] !== undefined && !Number.isFinite(rest[key])) return failed("bad-value", `\`${key}\` has to be a number, and it is ${String(rest[key])}.`);
      if (rest.height !== undefined && rest.height < 2) return failed("bad-value", "A piece cannot measure less than 2 pixels.");
      const wrong = settings && wrongSettings(settings, DEFAULTS); if (wrong) return wrong;
      let after: Piece = { ...before, ...rest, settings: settings ? { ...before.settings, ...settings } : before.settings };
      // Cut another way, a picture has other animations.
      if (after.kind === "picture" && settings && ["sheet", "columns", "rows", "cutout", "cutoutTolerance", "cutoutInside"].some((key) => key in settings)) {
        const seen = drawer.look?.(after), same = seen?.clips.find((clip) => clip.id === after.settings.clip) ?? seen?.clips[0];
        if (seen && same) { after = { ...after, settings: { ...after.settings, clip: same.id, frames: Math.min(64, same.count) } }; set({ clips: { ...state.clips, [id]: seen.clips.length > 1 || same.count > 1 ? seen.clips.map((clip) => clip.id) : [] } }); }
      }
      remember(`${id} ${[...Object.keys(rest), ...Object.keys(settings ?? {})].sort().join()}`); set({ pieces: state.pieces.map((piece) => (piece.id === id ? after : piece)) });
      if (redraws(before, after)) return draw(id, rough);
      place(); return done(after);
    },
    /** Draws it well, after having been drawn rough. */
    finish: (id: string) => draw(id),
    /** One of the styles of the lab, by its name. */
    async style(id: string, name: string): Promise<Result<Piece>> {
      const piece = find(id), style = STYLES.find((one) => one.id === name); if (!piece) return missing(id);
      if (!style) return failed("no-such-style", `There is no style "${name}".`, `There are: ${STYLES.map((one) => one.id).join(", ")}.`);
      // The size is that of the piece in the room, and the colours stay unless the style brings its own.
      const { palette, customPalette } = piece.settings, next = withStyle(piece.settings, style.settings);
      return stage.change(id, { settings: style.settings.palette ? next : { ...next, palette, customPalette } });
    },
    /** Paints on it, once and for all, the light that there is now where it stands; `false`, as it was. For one that is alive, `lit`. */
    async light(id: string, on = true): Promise<Result<Piece>> {
      const piece = find(id); if (!piece) return missing(id); if (!on) return stage.change(id, { settings: { tint: [1, 1, 1] } });
      const { id: seen, scene } = host.scene(); if (piece.scene !== seen) return failed("other-room", `"${id}" is in another room.`, `Go to "${piece.scene}" first.`);
      const kit = authoringOf(scene), tint = host.light?.([kit.projection.viewX(piece.x), kit.FEET_Y, kit.floorZ(piece.depthRow ?? piece.y)]); return tint ? stage.change(id, { lit: false, settings: { tint } }) : failed("no-light", "This room has no light of its own.", "Its pieces are seen as they are drawn.");
    },
    /** One of its animations, with as many frames as it has; `null`, still. */
    async animate(id: string, clip: string | null, frames?: number): Promise<Result<Piece>> {
      const piece = find(id); if (!piece) return missing(id); if (clip === null) return stage.change(id, { settings: { frames: 1 } });
      const known = piece.kind === "picture" ? drawer.look?.(piece)?.clips ?? [] : (state.clips[id] ?? []).map((one) => ({ id: one, count: 8 })), found = known.find((one) => one.id === clip || one.id.replace(/^\d+:/, "") === clip);
      return found ? stage.change(id, { settings: { clip: found.id, frames: Math.max(1, Math.min(64, frames ?? (piece.kind === "picture" ? found.count : 8))) } }) : failed("no-such-clip", `"${id}" has no animation "${clip}".`, `It has: ${known.map((one) => one.id).join(", ") || "none"}.`);
    },
    /** A frame to be looked at from close, layer by layer. */
    inspect(id: string, index = 0): Inspected | null { const piece = find(id); return piece ? drawer.inspect?.(piece, index) ?? null : null; },
    look(id: string): Look | null { const piece = find(id); return piece ? drawer.look?.(piece) ?? null : null; },
    /** The colours that best tell it; `wear`, it is drawn with them. */
    async palette(id: string, count: number, wear = true): Promise<Result<string[]>> {
      const piece = find(id); if (!piece) return missing(id); if (!Number.isInteger(count) || count < 2 || count > 64) return failed("bad-value", "A palette has from 2 to 64 colours.");
      const colours = drawer.own?.(piece, count) ?? []; if (wear && colours.length > 1) { const made = await stage.change(id, { settings: { palette: "custom", customPalette: colours } }); if (!made.ok) return made; } return done(colours);
    },
    /** Drawn again with the colours of its room. */
    async wearRoom(id: string): Promise<Result<Piece>> { const colours = await drawer.colours(picturesOf(host.scene().scene), 48).catch(() => []); return colours.length > 1 ? stage.change(id, { settings: { palette: "custom", customPalette: colours } }) : failed("no-colours", "The colours of the room could not be read."); },
    /** Paints some pixels of a frame, from its foot; `null`, takes away what was painted on it. `stroke`: those with the same name are undone together. */
    async paint(id: string, index: number, pixels: Pixels | null, stroke = ""): Promise<Result<Piece>> {
      const piece = find(id); if (!piece) return missing(id); if (piece.locked) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`.");
      if (!Number.isInteger(index) || index < 0 || index >= piece.settings.frames) return failed("no-such-frame", `"${id}" has no frame ${String(index)}.`, `It has ${piece.settings.frames}, from 0.`);
      const after = { ...piece, paint: painted(piece.paint, piece, index, pixels) };
      if (stroke && last.what === stroke) last.at = Date.now(); remember(stroke); set({ pieces: state.pieces.map((one) => (one.id === id ? after : one)) }); return draw(id);
    },
    /** Changes what is written in the game, while it goes on; `undefined`, back to what was written. */
    edit(path: string, value: unknown): Result<Edits> {
      const written = host.content?.written(); if (!written) return failed("no-game", "There is no game under way.", "Begin it first.");
      const made = edited(written, state.edits, path, value); if (!made.ok) return made; if (Object.keys(made.value).length === Object.keys(state.edits).length && Object.entries(made.value).every(([key, one]) => state.edits[key] === one)) return made;
      remember(`edit ${path}`); set({ edits: made.value }); host.content!.show(made.value); return made;
    },
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    select(id: string | null): Result { if (id !== null && !find(id)) return missing(id); set({ selected: id }); return done(undefined); },
    remove(id: string): Result {
      if (!find(id)) return missing(id);
      remember(""); sources.delete(id); drawer.close(id); drawn.delete(id); turns.delete(id); const { [id]: _, ...clips } = state.clips;
      set({ pieces: state.pieces.filter((piece) => piece.id !== id), selected: state.selected === id ? null : state.selected, clips, busy: state.busy.filter((one) => one !== id) }); place(); return done(undefined);
    },
    /** The next picture of those that move. Call it now and then. */
    tick() { if (state.pieces.some((piece) => (drawn.get(piece.id)?.length ?? 0) > 1)) place(); },
    /** What each piece of the room that is seen takes of it, in its pixels. */
    boxes(): ({ id: string } & Rect)[] {
      const { id } = host.scene();
      return state.pieces.flatMap((piece) => { const frame = drawn.get(piece.id)?.[0]; return piece.scene === id && !piece.hidden && frame ? [{ id: piece.id, ...boxIn(piece, frame) }] : []; });
    },
    /** Goes on from another day: the pieces as they were, each with its files. What was here is taken away. */
    async restore(session: StudioFile, files: Readonly<Record<string, readonly File[]>>): Promise<Result<string[]>> {
      if (session?.version !== FORMAT || !Array.isArray(session.pieces)) return failed("bad-session", "This is not a session of the studio.", "It has to be what `save` gives.");
      remember(""); quiet = true; for (const { id } of [...state.pieces]) stage.remove(id); quiet = false;
      if (session.edits) { set({ edits: session.edits }); host.content?.show(session.edits); }
      const lost: string[] = [];
      for (const saved of session.pieces) {
        if (!files[saved.id]?.length) { lost.push(saved.name); continue; }
        try {
          const opened = await drawer.open(saved.id, files[saved.id]!), piece: Piece = { ...saved, kind: opened.kind, settings: { ...DEFAULTS, ...saved.settings } };
          sources.set(piece.id, files[piece.id]!); set({ pieces: [...state.pieces, piece], clips: { ...state.clips, [piece.id]: opened.clips } }); await draw(piece.id);
        } catch { drawer.close(saved.id); lost.push(saved.name); }
      }
      return lost.length ? failed("some-missing", `These could not be opened: ${lost.join(", ")}.`, "The rest are in their place.") : done(state.pieces.map(({ id }) => id));
    },
    /** Everything to take it to the game, and to go on another day, in a ZIP. */
    async zip(): Promise<Result<Uint8Array>> {
      if (!state.pieces.length && !Object.keys(state.edits).length) return failed("nothing-to-save", "There are no pieces, and nothing has been changed.", "Open something first.");
      if (state.busy.length) return failed("busy", "Something is still being drawn.", "Try again in a moment.");
      const packed: Packed[] = [], { id: seen, scene: here } = host.scene();
      for (const piece of state.pieces) {
        const room = piece.scene === seen ? here : host.sceneById(piece.scene); if (!room) return failed("no-scene", `The room "${piece.scene}" of "${piece.name}" is not in this game.`);
        packed.push({
          piece, grid: gridOf(room), baseZ: authoringOf(room).floorZ(piece.depthRow ?? piece.y),
          frames: await Promise.all((drawn.get(piece.id) ?? []).map(async (frame) => ({ png: await drawer.read(frame.url), ...(frame.normal ? { normal: await drawer.read(frame.normal) } : {}), at: boxIn(piece, frame) }))),
          sources: await Promise.all(drawer.files(piece.id).map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) }))),
        });
      }
      return done(packZip(stage.save(), packed));
    },
    /** Everything as text. The files are not in it: only the addresses of those that have one. */
    save: (): StudioFile => ({ version: FORMAT, pieces: state.pieces.map((piece) => ({ ...piece })), ...(Object.keys(state.edits).length ? { edits: state.edits } : {}) }),
    dispose() { offScene(); if (state.edits !== NOTHING) host.content?.show(NOTHING); for (const { id } of state.pieces) drawer.close(id); past.length = future.length = 0; sources.clear(); set({ pieces: [], selected: null, busy: [], clips: {}, undo: false, redo: false, edits: NOTHING }); place(); listeners.clear(); },
  };
  return stage;
}
export type Stage = ReturnType<typeof createStage>;
