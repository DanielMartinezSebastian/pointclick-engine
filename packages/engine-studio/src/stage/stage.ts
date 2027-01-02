// The pieces that are being placed in the rooms of a game. It knows nothing of windows or of Three.js: whoever draws comes from outside, so it can be tested and used by an agent.
import type { GameScene } from "@pointclick-engine/engine-core";
import type { SpritePose } from "@pointclick-engine/engine-core/advanced";
import type { Rect } from "../pixel/sheet";
import { DEFAULTS, STYLES, withStyle, type Settings } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import { authoringOf, gridOf, rectAt } from "./native";
import { applied, edited, editedAll, removed, type ContentTree, type Edits } from "../editor/content";
import { fileId, fileUrl, usedFiles, withFiles } from "./files";
import { wrongSettings } from "../editor/fields";
import { frameChanged, type FrameChange } from "../paint/frames";
import { asLayers, frameCleared, layerOf, paintedOn, type Layers } from "../paint/layers";
import type { PixelChange } from "../paint/paint";
import { beatAfter, beatsOf, timed, withBeats, type Timeline } from "../paint/timeline";
import type { Frame } from "../pixel/pixels";
import { followed, lookOf, named, noted, revived, type History } from "./history";
import { packZip, rimOf, type Packed } from "./pack";
import type { Exported } from "./toAseprite";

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
  /** It was in the game without normals: the light finds it flat, as it did, until somebody paints which way it looks. */
  flat?: true;
  /** Its palette is that of its room. Any other palette takes it away. */
  roomColours?: true;
  /** What is painted by hand over its drawing, in layers from back to front (`paint/layers.ts`). */
  paint?: Layers;
  /** Its frames in another order, or some for longer than others (`paint/timeline.ts`). */
  timeline?: Timeline;
  /** The name of its group, in its room. */
  group?: string;
  /** It began empty: how big its paper is, in pixels. Its foot is in the middle of its lower edge. */
  paper?: readonly [width: number, height: number];
}
/** A drawing already made: its picture (and its normals, if it is `lit`), what part of the canvas it takes and where its foot was. */
export interface Drawn { url: string; normal?: string; /** For how many frames it is seen, if it is not one. */ hold?: number; box: Rect; foot: { x: number; y: number } }
/** What has been opened. */
export interface Opened { name: string; kind: Piece["kind"]; clips: string[]; /** Its own height in pixels, if it is a picture. */ height?: number }
export interface Look { clips: { id: string; count: number; /** How long each frame lasts. */ ms?: number[] }[]; /** It is pixel art already: it is seen as it comes, pixel by pixel. */ exact?: boolean; sheet?: Pick<Settings, "sheet" | "columns" | "rows">; /** In its own pixels. */ height?: number; box?: Rect; whole?: [number, number] }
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
  /** A picture of that size with nothing in it. */
  blank?(width: number, height: number, name: string): Promise<File>;
  /** While it is on the table, all of its paper is seen by `inspect`, and not only what is drawn; `null`, none is. */
  wide?(id: string | null): void;
  /** It, as a file of Aseprite. */
  aseprite?(piece: Piece): Exported | null;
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
  /** Where the page finds a file that was brought (a background, a sound), and when it is not needed any more. */
  address?(file: File): string;
  forget?(url: string): void;
}
export interface StageState { pieces: readonly Piece[]; selected: string | null; /** All those that are selected; `selected` is the last one. */ picked: readonly string[]; /** What has been done to each one. */ histories: Readonly<Record<string, History>>; /** Those that are being drawn. */ busy: readonly string[]; clips: Readonly<Record<string, readonly string[]>>; /** Whether there is something to undo, and to do again. */ undo: boolean; redo: boolean; /** What has been changed of the game itself, by its paths (`editor/content.ts`). */ edits: Edits; /** Pictures and sounds that were brought for the game, by their name (`stage/files.ts`). */ files: Readonly<Record<string, string>> }
export type PieceChange = Partial<Omit<Piece, "id" | "kind" | "settings" | "roomColours">> & { settings?: Partial<Settings> };

/** Pieces and the files they came from. */
interface Moment { pieces: readonly Piece[]; files: ReadonlyMap<string, readonly File[]>; selected: string | null; picked: readonly string[]; edits: Edits }
/** What is dragged, or a slider, is one thing to undo and not a hundred. */
const SAME_MS = 800, MOST_MOMENTS = 100;

const FORMAT = 1, NAME = "studio:";
export type StudioFile = { version: typeof FORMAT; pieces: Piece[]; edits?: Edits; /** The names of the files that they use (`stage/files.ts`). */ files?: string[]; histories?: Record<string, History> };
export type Align = "left" | "middle" | "right" | "top" | "centre" | "bottom";
/** How a picture is cut: it changes which animations it has. */
const CUTS = ["sheet", "columns", "rows", "cutout", "cutoutTolerance", "cutoutInside"] as const;
/** The same name with the next number that is free. */
const another = (name: string, taken: ReadonlySet<string>) => { const base = name.replace(/ \d+$/, ""); let n = 2; while (taken.has(`${base} ${n}`)) n++; return `${base} ${n}`; };
const NOTHING: Edits = {};

/** What a room is painted with: its colours are not only those of its background, which may be just the sky. */
const picturesOf = ({ background, planes, overlays }: GameScene) => [...new Set([background, ...(planes ?? []).map((plane) => plane.image), ...(overlays ?? []).map((overlay) => overlay.image)].filter((url): url is string => Boolean(url)))].slice(0, 24);

/** To know whether two files are the same one. */
async function printOf(file: File): Promise<string> { const data = new Uint8Array(await file.arrayBuffer()); let a = 0x811c9dc5, b = 5381; for (const byte of data) { a = Math.imul(a ^ byte, 0x01000193); b = (Math.imul(b, 33) + byte) | 0; } return `${a >>> 0}.${b >>> 0}`; }

/** Where a drawing falls in the room, in its pixels. */
const boxIn = ({ x, y }: Piece, { foot, box }: Drawn): Rect => ({ x: Math.round(x) - foot.x + box.x, y: Math.round(y) - foot.y + box.y, width: box.width, height: box.height });

export function createStage(host: StageHost, drawer: Drawer) {
  let state: StageState = { pieces: [], selected: null, picked: [], histories: {}, busy: [], clips: {}, undo: false, redo: false, edits: NOTHING, files: {} }, count = 0;
  const listeners = new Set<() => void>(), drawn = new Map<string, Drawn[]>(), turns = new Map<string, number>(), started = Date.now();
  const set = (patch: Partial<StageState>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };
  const find = (id: string) => state.pieces.find((piece) => piece.id === id);
  const missing = (id: string) => failed("no-such-piece", `There is no piece "${id}".`, state.pieces.length ? `There are: ${state.pieces.map((piece) => piece.id).join(", ")}.` : "Open something first, with `open`.");

  // ── What has been done ──
  const sources = new Map<string, readonly File[]>(), past: Moment[] = [], future: Moment[] = []; let last = { what: "", at: -Infinity }, quiet = false, travelling = false;
  const now = (): Moment => ({ pieces: state.pieces, files: new Map(sources), selected: state.selected, picked: state.picked, edits: state.edits });
  const told = () => set({ undo: past.length > 0, redo: future.length > 0 });
  /** Before changing something. Whether it goes on with what was being done. */
  function remember(what: string): boolean {
    const at = Date.now(), same = what !== "" && what === last.what && at - last.at < SAME_MS; last = { what, at }; if (same || quiet) return same;
    past.push(now()); if (past.length > MOST_MOMENTS) past.shift(); future.length = 0; told(); return false;
  }
  /** Those pieces as they are now, in the list and in the history of each one. */
  function put(after: readonly Piece[], merge = false, more: Partial<StageState> = {}) {
    const by = new Map(after.map((piece) => [piece.id, piece])), fresh = after.filter(({ id }) => !find(id)), histories = { ...state.histories }; for (const piece of after) histories[piece.id] = noted(histories[piece.id], piece, merge);
    set({ pieces: [...state.pieces.map((piece) => by.get(piece.id) ?? piece), ...fresh], histories, ...more });
  }
  /** The game with those changes: each file of its own, at its address in this page. */
  const show = (edits: Edits) => host.content?.show(withFiles(edits, (id) => state.files[id] ?? ""));
  const follow = () => { const histories = { ...state.histories }; for (const piece of state.pieces) { const known = histories[piece.id]; histories[piece.id] = known ? followed(known, piece) : noted(undefined, piece, false); } return histories; };
  /** The animations of a picture that is cut some other way. */
  const clipsOf = (piece: Piece): string[] | null => { const seen = piece.kind === "picture" ? drawer.look?.(piece) : null; return seen ? (seen.clips.length > 1 || (seen.clips[0]?.count ?? 0) > 1 ? seen.clips.map((clip) => clip.id) : []) : null; };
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
      const other2 = moment.edits !== state.edits; for (const piece of moment.pieces) { const old = before.get(piece.id); if (old && CUTS.some((key) => old.settings[key] !== piece.settings[key])) clips[piece.id] = clipsOf(piece) ?? clips[piece.id] ?? []; }
      set({ pieces: moment.pieces, selected: moment.selected, picked: moment.picked, clips, edits: moment.edits }); set({ histories: follow() }); if (other2) show(moment.edits); told();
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
      const frame = frames[beatAfter(frames.map(({ hold = 1 }) => hold), Math.floor(((time - started) / 1000) * piece.settings.fps))]!;
      poses[NAME + piece.id] = { image: frame.url, ...(piece.lit ? { receivesLight: true } : {}), ...(frame.normal ? { normal: frame.normal, castShadow: true, rimLight: rimOf(piece, frame.box.height) } : {}), rect: rectAt(gridOf(scene), [piece.x, piece.y], frame.foot, frame.box), baseZ: authoringOf(scene).floorZ(piece.depthRow ?? piece.y) }; seen.add(NAME + piece.id);
    }
    for (const gone of posed) if (!seen.has(gone)) poses[gone] = undefined;
    posed.clear(); seen.forEach((name) => posed.add(name));
    if (Object.keys(poses).length) host.pose(poses);
  }
  const offScene = host.onScene(() => { if (state.edits !== NOTHING) show(state.edits); place(); });

  /** Draws it again. If it is asked for something else meanwhile, only the last one counts. */
  async function draw(id: string, rough = false): Promise<Result<Piece>> {
    const piece = find(id); if (!piece) return missing(id);
    const turn = (turns.get(id) ?? 0) + 1; turns.set(id, turn); set({ busy: [...new Set([...state.busy, id])] });
    try {
      const frames = await drawer.draw(piece, rough); if (turns.get(id) !== turn || !find(id)) return done(piece);
      drawn.set(id, frames); place(); return frames.length || piece.paper ? done(find(id)!) : failed("nothing-drawn", `"${id}" has nothing to be seen with these settings.`, "Its background may have been taken away whole: try `cutout: false`.");
    } catch (error) { return failed("cannot-draw", error instanceof Error ? error.message : String(error)); }
    finally { if (turns.get(id) === turn) set({ busy: state.busy.filter((one) => one !== id) }); }
  }

  /** What makes the drawing itself another one, and not only its place. */
  const redraws = (before: Piece, after: Piece) => before.height !== after.height || before.angle !== after.angle || before.settings !== after.settings || Boolean(before.lit) !== Boolean(after.lit) || before.paint !== after.paint || before.timeline !== after.timeline || before.paper !== after.paper;
  /** What is drawn on it: other layers. */
  function wear(piece: Piece, layers: Layers | undefined, stroke: string): Promise<Result<Piece>> { const { paint: _, ...rest } = piece; if (stroke && last.what === stroke) last.at = Date.now(); put([layers?.length ? { ...rest, paint: layers } : rest], remember(stroke)); return draw(piece.id); }
  /** The frames of an animation that says how long each one lasts. */
  const timing = (settings: Settings, ms: readonly number[] | undefined): Pick<Piece, "timeline"> & { fps?: number } => { if (!ms?.length) return {}; const { fps, holds } = timed(ms.slice(0, settings.frames)), timeline = withBeats({ settings }, holds.map((hold, of) => ({ of, key: String(of), hold }))); return { fps, ...(timeline ? { timeline } : {}) }; };

  /** That piece, if it can be painted and has that frame. */
  function framed(id: string, index: number): Result<Piece> {
    const piece = find(id); if (!piece) return missing(id); if (piece.locked) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`."); const count = beatsOf(piece).length;
    return Number.isInteger(index) && index >= 0 && index < count ? done(piece) : failed("no-such-frame", `"${id}" has no frame ${String(index)}.`, `It has ${count}, from 0.`);
  }

  /** The palettes that were taken from a room: a piece that is drawn with one of them has its colours. */
  const roomPalettes = new WeakSet<readonly string[]>();
  /** Those of the room that is seen, or nothing if they cannot be read. */
  async function coloursHere(): Promise<string[] | null> { const colours = await drawer.colours(picturesOf(host.scene().scene), 48).catch(() => []); if (colours.length < 2) return null; roomPalettes.add(colours); return colours; }

  /** Pictures and sounds of the game itself. They stay while the editor is open: what is undone may want them again. */
  const attached = new Map<string, File>();
  const keepFile = (id: string, file: File) => { const old = state.files[id]; if (old) host.forget?.(old); attached.set(id, file); set({ files: { ...state.files, [id]: host.address?.(file) ?? fileUrl(id) } }); };
  const filesOf = (id: string) => sources.get(id) ?? drawer.files(id);
  /** What was copied. */
  let kept: { piece: Piece; files: readonly File[] }[] = [];
  function several(ids: readonly string[]): Result<Piece[]> { const out: Piece[] = []; for (const id of new Set(ids)) { const piece = find(id); if (!piece) return missing(id); out.push(piece); } return done(out); }
  /** A piece with what is asked of it, if it makes sense. */
  function asked(before: Piece, { settings, ...rest }: PieceChange): Result<{ piece: Piece; clips?: string[] }> {
    const { id } = before; if (before.locked && rest.locked !== false) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`.");
    for (const key of ["x", "y", "height", "angle"] as const) if (rest[key] !== undefined && !Number.isFinite(rest[key])) return failed("bad-value", `\`${key}\` has to be a number, and it is ${String(rest[key])}.`);
    if (rest.height !== undefined && rest.height < 2) return failed("bad-value", "A piece cannot measure less than 2 pixels.");
    if (before.paper && ((rest.height !== undefined && rest.height !== before.height) || (rest.angle !== undefined && rest.angle !== before.angle))) return failed("painted-size", `"${id}" began empty: it is as big as it is painted, and it does not turn.`, "`draw.paper` changes the size of its paper.");
    const wrong = settings && wrongSettings(settings, DEFAULTS); if (wrong) return wrong;
    let after: Piece = { ...before, ...rest, settings: settings ? { ...before.settings, ...settings } : before.settings }; if ("paint" in rest) { after = { ...after, paint: asLayers(rest.paint) }; if (!after.paint) delete after.paint; }
    if (after.flat && !before.lit && after.lit) delete after.flat;
    // Whoever changes its colours decides them; `wearRoom` says when they are those of the room.
    if (after.settings.palette !== before.settings.palette || after.settings.customPalette !== before.settings.customPalette) { delete after.roomColours; if (after.settings.palette === "custom" && roomPalettes.has(after.settings.customPalette)) after.roomColours = true; } else if (before.roomColours) after.roomColours = true; else delete after.roomColours;
    // Cut another way, a picture has other animations.
    if (after.kind === "picture" && settings && CUTS.some((key) => key in settings)) {
      const seen = drawer.look?.(after), same = seen?.clips.find((clip) => clip.id === after.settings.clip) ?? seen?.clips[0];
      if (seen && same) { after = { ...after, settings: { ...after.settings, clip: same.id, frames: Math.min(64, same.count) } }; return done({ piece: after, clips: seen.clips.length > 1 || same.count > 1 ? seen.clips.map((clip) => clip.id) : [] }); }
    }
    return done({ piece: after });
  }
  /** Others like those, that much aside. They are made of the same model: it is not opened again. */
  async function copies(list: readonly { piece: Piece; files: readonly File[] }[], aside: number): Promise<Result<Piece[]>> {
    const names = new Set(state.pieces.map(({ name }) => name)), made: Piece[] = [], clips: Record<string, readonly string[]> = {}, groups = new Map<string, string>(), ids = new Set(list.map(({ piece }) => piece.id));
    try {
      for (const { piece, files } of list) {
        let id = `piece-${++count}`; while (find(id)) id = `piece-${++count}`; const opened = await drawer.open(id, files), name = names.has(piece.name) ? another(piece.name, names) : piece.name; names.add(name);
        const { group, ...rest } = piece, here = state.pieces.filter((one) => one.scene === piece.scene && one.group === group); let into = group;
        // A group that is copied whole is another group; one of its pieces alone stays in it.
        if (group && here.length && here.every((one) => ids.has(one.id))) { if (!groups.has(group)) groups.set(group, another(group, new Set(state.pieces.flatMap((one) => one.group ?? [])))); into = groups.get(group)!; }
        const copy: Piece = { ...rest, ...(into ? { group: into } : {}), id, name, x: piece.x + aside, locked: false }; made.push(copy); sources.set(id, files); clips[id] = clipsOf(copy) ?? opened.clips;
      }
    } catch (error) { for (const { id } of made) { drawer.close(id); sources.delete(id); } return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    // What was there before did not have their files.
    for (const { id } of made) sources.delete(id); remember(""); made.forEach(({ id }, i) => sources.set(id, list[i]!.files));
    put(made, false, { selected: made.at(-1)?.id ?? null, picked: made.map(({ id }) => id), clips: { ...state.clips, ...clips } });
    const drawn = await Promise.all(made.map(({ id }) => draw(id))), wrong = drawn.find((one) => !one.ok); return wrong && !wrong.ok ? wrong : done(made.map(({ id }) => find(id)!).filter(Boolean));
  }
  /** Being in a group does not depend on being locked. */
  async function together(ids: readonly string[], group: string | undefined): Promise<Result<Piece[]>> {
    const list = several(ids); if (!list.ok) return list; remember(""); const inside = new Set(ids);
    set({ pieces: state.pieces.map((piece) => { if (!inside.has(piece.id)) return piece; const { group: _, ...rest } = piece; return group ? { ...rest, group } : rest; }) }); return done(state.pieces.filter(({ id }) => inside.has(id)));
  }

  const stage = {
    getState: () => state,
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    /** Opens a model or a picture and stands it in the room that is seen, in the middle and at its size if it is not said where. */
    async open(files: readonly File[], where: { id?: string; url?: string; name?: string; x?: number; y?: number; height?: number; depthRow?: number; /** Exactly as it is, over that rectangle of the room, in its pixels: something that already was in the game. */ over?: Rect; fps?: number; /** Whether the lights reached it there. */ lit?: boolean } = {}): Promise<Result<Piece>> {
      const { id: scene, scene: room } = host.scene(); if (!scene) return failed("no-scene", "There is no room to put it in.", "Wait until the game has begun.");
      const id = where.id ?? `piece-${++count}`; if (find(id)) return failed("id-taken", `There is already a piece "${id}".`);
      try {
        const opened = await drawer.open(id, files), [columns, rows] = gridOf(room), style = STYLES[0]!, picture = opened.kind === "picture";
        const colours = await coloursHere();
        const settings: Settings = { ...withStyle(DEFAULTS, style.settings), clip: opened.clips[0] ?? "", frames: 1, fps: 8, outline: "none", rimLight: room.lighting ? 50 : 0, ...(picture ? { shading: "flat" as const, elevation: 0 } : {}), ...(colours ? { palette: "custom" as const, customPalette: colours } : {}) };
        let piece: Piece = { id, name: where.name ?? opened.name, scene, kind: opened.kind, ...(where.url ? { url: where.url } : {}), x: where.x ?? Math.round(columns / 2), y: where.y ?? Math.round(rows * 0.85), height: where.height ?? Math.min(opened.height ?? Infinity, Math.round(rows * 0.3)), angle: 0, settings, hidden: false, locked: false, lit: room.lighting !== undefined };
        let clips: readonly string[] = opened.clips;
        if (picture) {
          const seen = drawer.look?.(piece, where.over === undefined), first = seen?.clips[0];
          if (seen && first) { clips = seen.clips.length > 1 || first.count > 1 ? seen.clips.map((clip) => clip.id) : []; piece = { ...piece, height: where.height ?? Math.min(seen.height ?? Infinity, Math.round(rows * 0.3)), settings: { ...piece.settings, ...seen.sheet, clip: first.id, frames: Math.min(64, first.count), fps: where.fps ?? 10 } }; }
          if (seen?.exact && first) {
            // As it was drawn, pixel by pixel, unless it does not fit in the room.
            const settings: Settings = { ...piece.settings, palette: "render", outline: "none", islands: 0, orphans: false, relief: 0, rimLight: 0, cutout: false }, { timeline, fps } = timing(settings, first.ms);
            piece = { ...piece, height: where.height ?? Math.min(seen.height ?? rows, rows), settings: { ...settings, ...(fps ? { fps: where.fps ?? fps } : {}) }, ...(timeline ? { timeline } : {}) };
          }
          if (where.over && seen?.box && seen.whole) {
            const { over } = where, [w, h] = seen.whole, { box } = seen;
            piece = { ...piece, x: Math.round(over.x + ((box.x + box.width / 2) / w) * over.width), y: Math.round(over.y + ((box.y + box.height) / h) * over.height), height: Math.max(2, Math.round((box.height / h) * over.height)), settings: { ...piece.settings, palette: "render", outline: "none", islands: 0, orphans: false, relief: 0, rimLight: 0 } };
          }
        }
        if (where.lit !== undefined) piece = { ...piece, lit: where.lit, ...(where.lit ? { flat: true as const } : {}) };
        if (where.depthRow !== undefined) piece = { ...piece, depthRow: where.depthRow };
        if (colours && piece.settings.palette === "custom") piece = { ...piece, roomColours: true };
        remember(""); sources.set(id, files); put([piece], false, { selected: id, picked: [id], clips: { ...state.clips, [id]: clips } });
        return await draw(id);
      } catch (error) { drawer.close(id); return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    },
    /** An empty sprite, to be painted, in the middle of the room that is seen. */
    async blank({ width, height, name }: { width: number; height: number; name: string }): Promise<Result<Piece>> {
      if (!drawer.blank) return failed("cannot-draw", "Nobody can draw here."); const made = await stage.open([await drawer.blank(width, height, name)], { name, height }); if (!made.ok && made.error.code !== "nothing-drawn") return made; const one = state.pieces.find(({ id }) => id === state.selected)!;
      const settings: Settings = { ...one.settings, outline: "none", islands: 0, orphans: false, relief: 0, rimLight: 0, cutout: false }, piece: Piece = { ...one, height, angle: 0, settings, paper: [width, height] }; put([piece], true); return draw(piece.id);
    },
    /** Another size for the paper of one that began empty. What is painted outside waits, out of sight. */
    async resize(id: string, width: number, height: number): Promise<Result<Piece>> { const piece = find(id); if (!piece) return missing(id); if (!piece.paper) return failed("no-paper", `"${id}" did not begin empty: it is as big as what it was opened from.`); remember(""); put([{ ...piece, paper: [width, height] }], false); return draw(id); },
    /** All of its paper is seen from close, and not only what is drawn; `null`, no more. */
    wide(id: string | null): void { drawer.wide?.(id); },
    /** Another one like it, beside it. */
    async duplicate(id: string): Promise<Result<Piece>> {
      const made = await stage.duplicateAll([id]); return made.ok ? done(made.value[0]!) : made;
    },
    /** All of them, side by side as they are. A whole group makes another group. */
    async duplicateAll(ids: readonly string[]): Promise<Result<Piece[]>> { const list = several(ids); return list.ok ? copies(list.value.map((piece) => ({ piece, files: filesOf(piece.id) })), 12) : list; },
    /** Kept, to be pasted in any room. */
    copy(ids: readonly string[]): Result<string[]> { const list = several(ids); if (!list.ok) return list; kept = list.value.map((piece) => ({ piece, files: filesOf(piece.id) })); return done(kept.map(({ piece }) => piece.name)); },
    /** In the room that is seen, in the same place; if they are from this one, a little aside. */
    async paste(/** Where the foot of the first one goes. */ at?: readonly [number, number]): Promise<Result<Piece[]>> {
      const { id: scene } = host.scene(); if (!kept.length) return failed("nothing-copied", "Nothing has been copied.", "Copy a piece first."); if (!scene) return failed("no-scene", "There is no room to put it in.");
      // One that has the colours of its room takes those of the other.
      const colours = kept.some(({ piece }) => piece.roomColours && piece.scene !== scene) ? await coloursHere() : null;
      const [dx, dy] = at ? [Math.round(at[0]) - kept[0]!.piece.x, Math.round(at[1]) - kept[0]!.piece.y] : [0, 0];
      return copies(kept.map(({ piece, files }) => ({ files, piece: { ...piece, scene, x: piece.x + dx, y: piece.y + dy, ...(colours && piece.roomColours && piece.scene !== scene ? { settings: { ...piece.settings, customPalette: colours } } : {}) } })), !at && kept.some(({ piece }) => piece.scene === scene) ? 12 : 0);
    },
    /** What there is to paste. */
    kept: () => kept.length,
    /** Moves it, turns it or draws it some other way. What is not said stays as it is. */
    async change(id: string, change: PieceChange, rough = false): Promise<Result<Piece>> { const made = await stage.changeAll([id], change, rough); return made.ok ? done(made.value[0]!) : made; },
    /** Several at once: all of them change, or none does. `change` can be another one for each. */
    async changeAll(ids: readonly string[], change: PieceChange | ((piece: Piece) => PieceChange), rough = false): Promise<Result<Piece[]>> {
      const list = several(ids); if (!list.ok) return list; const after: Piece[] = [], clips: Record<string, readonly string[]> = {}, keys = new Set<string>();
      for (const piece of list.value) { const one = typeof change === "function" ? change(piece) : change, made = asked(piece, one); if (!made.ok) return made; after.push(made.value.piece); if (made.value.clips) clips[piece.id] = made.value.clips; [...Object.keys(one), ...Object.keys(one.settings ?? {})].forEach((key) => { if (key !== "settings") keys.add(key); }); }
      const merge = remember(`${ids.join()} ${[...keys].sort().join()}`), before = new Map(list.value.map((piece) => [piece.id, piece])); put(after, merge, Object.keys(clips).length ? { clips: { ...state.clips, ...clips } } : {});
      const drawn = await Promise.all(after.filter((piece) => redraws(before.get(piece.id)!, piece)).map((piece) => draw(piece.id, rough))); place();
      const wrong = drawn.find((one) => !one.ok); return wrong && !wrong.ok ? wrong : done(after.map((piece) => find(piece.id) ?? piece));
    },
    /** All of them, as far as each other as they are. */
    move: (ids: readonly string[], dx: number, dy: number): Promise<Result<Piece[]>> => stage.changeAll(ids, ({ x, y }) => ({ x: x + dx, y: y + dy })),
    /** By their edges, as they are seen. */
    async align(ids: readonly string[], how: Align): Promise<Result<Piece[]>> {
      const boxes = new Map(stage.boxes().filter(({ id }) => ids.includes(id)).map((box) => [box.id, box])); if (boxes.size < 2) return failed("too-few", "It takes two pieces that are seen, or more, to line them up.");
      const across = how === "left" || how === "middle" || how === "right", ends = [...boxes.values()].map((box) => (across ? [box.x, box.x + box.width] : [box.y, box.y + box.height])), from = Math.min(...ends.map(([a]) => a!)), to = Math.max(...ends.map(([, b]) => b!));
      return stage.changeAll([...boxes.keys()], ({ id, x, y }) => { const box = boxes.get(id)!, at = across ? box.x : box.y, size = across ? box.width : box.height, by = Math.round((how === "left" || how === "top" ? from : how === "right" || how === "bottom" ? to - size : (from + to - size) / 2) - at); return across ? { x: x + by } : { y: y + by }; });
    },
    /** In front of every other piece of its room, or behind them all, whatever row their feet are on. */
    async order(ids: readonly string[], where: "front" | "back"): Promise<Result<Piece[]>> {
      const list = several(ids); if (!list.ok) return list; const rowOf = ({ depthRow, y }: Piece) => depthRow ?? y, sorted = [...list.value].sort((a, b) => rowOf(a) - rowOf(b)), rest = state.pieces.filter((piece) => piece.scene === sorted[0]?.scene && !ids.includes(piece.id)).map(rowOf); if (!rest.length) return done([...sorted]);
      const start = where === "front" ? Math.max(...rest) + 1 : Math.min(...rest) - sorted.length; return stage.changeAll(sorted.map(({ id }) => id), ({ id }) => ({ depthRow: start + sorted.findIndex((piece) => piece.id === id) }));
    },
    /** Together: they are selected, moved, hidden and duplicated as one. */
    async group(ids: readonly string[], name?: string): Promise<Result<string>> {
      const list = several(ids); if (!list.ok) return list; if (!list.value.length) return failed("too-few", "A group has at least one piece."); const { scene } = list.value[0]!; if (list.value.some((piece) => piece.scene !== scene)) return failed("other-room", "They are in different rooms.");
      const taken = new Set(state.pieces.filter((piece) => piece.scene === scene && !ids.includes(piece.id)).flatMap(({ group }) => group ?? [])), wanted = name?.trim(); let called = wanted || "Grupo 1"; if (!wanted) for (let n = 2; taken.has(called); n++) called = `Grupo ${n}`;
      const made = await together(ids, called); return made.ok ? done(called) : made;
    },
    ungroup: (ids: readonly string[]): Promise<Result<Piece[]>> => together(ids, undefined),
    async renameGroup(scene: string, group: string, name: string): Promise<Result<string>> {
      const inside = state.pieces.filter((piece) => piece.scene === scene && piece.group === group).map(({ id }) => id), to = name.trim(); if (!inside.length) return failed("no-such-group", `There is no group "${group}" in "${scene}".`); if (!to) return failed("bad-value", "A group needs a name.");
      if (to !== group && state.pieces.some((piece) => piece.scene === scene && piece.group === to)) return failed("name-taken", `There is already a group "${to}".`); const made = await together(inside, to); return made.ok ? done(to) : made;
    },
    /** Another moment of one piece; the rest stay as they are. */
    async go(id: string, step: number): Promise<Result<Piece>> {
      const piece = find(id), history = state.histories[id]; if (!piece || !history) return missing(id); if (piece.locked) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`.");
      const wanted = history.steps[step]; if (!wanted) return failed("no-such-step", `"${id}" has no step ${String(step)}.`, `It has ${history.steps.length}, from 0, and it is at ${history.at}.`);
      const after: Piece = { ...piece, ...wanted.look }; for (const key of ["depthRow", "lit", "paint", "timeline", "roomColours"] as const) if (after[key] === undefined) delete after[key]; remember("");
      const cut = CUTS.some((key) => piece.settings[key] !== after.settings[key]); set({ pieces: state.pieces.map((one) => (one.id === id ? after : one)), histories: { ...state.histories, [id]: { ...history, at: step } }, ...(cut ? { clips: { ...state.clips, [id]: clipsOf(after) ?? state.clips[id] ?? [] } } : {}) });
      if (redraws(piece, after)) return draw(id); place(); return done(after);
    },
    /** A name for one of its steps; empty, none. */
    nameStep(id: string, step: number, name: string): Result { const history = state.histories[id]; if (!find(id) || !history) return missing(id); if (!history.steps[step]) return failed("no-such-step", `"${id}" has no step ${String(step)}.`); set({ histories: { ...state.histories, [id]: named(history, step, name.trim()) } }); return done(undefined); },
    /** Another piece, as this one was at that step. This one stays as it is. */
    async variant(id: string, step: number): Promise<Result<Piece>> {
      const piece = find(id), wanted = state.histories[id]?.steps[step]; if (!piece) return missing(id); if (!wanted) return failed("no-such-step", `"${id}" has no step ${String(step)}.`);
      const made = await copies([{ files: filesOf(id), piece: { ...piece, ...wanted.look, x: piece.x, y: piece.y } }], 12); return made.ok ? done(made.value[0]!) : made;
    },
    /** Several orders that are one: a single thing to undo, and if one of them fails, none has been done. */
    async batch<T>(orders: () => Promise<Result<T>>): Promise<Result<T>> {
      if (quiet || travelling) return failed("busy", "There is already something under way.", "Wait for its answer."); remember(""); const before = past.at(-1), was = state; quiet = true; let made: Result<T>;
      try { made = await orders(); } catch (error) { made = failed("cannot-do", error instanceof Error ? error.message : String(error)); } finally { quiet = false; }
      if (state.pieces === was.pieces && state.edits === was.edits) { if (past.at(-1) === before) past.pop(); told(); } else if (!made.ok) { await travel(past, future); future.pop(); set({ histories: { ...was.histories } }); told(); }
      last = { what: "", at: -Infinity }; return made;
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
      const settings = found && { clip: found.id, frames: Math.max(1, Math.min(64, frames ?? (piece.kind === "picture" ? found.count : 8))) }, own = settings && !piece.timeline?.[`${settings.clip}/${settings.frames}`] ? timing({ ...piece.settings, ...settings }, (found as Look["clips"][number]).ms) : {};
      return settings ? stage.change(id, { settings: { ...settings, ...(own.fps ? { fps: own.fps } : {}) }, ...(own.timeline ? { timeline: { ...piece.timeline, ...own.timeline } } : {}) }) : failed("no-such-clip", `"${id}" has no animation "${clip}".`, `It has: ${known.map((one) => one.id).join(", ") || "none"}.`);
    },
    /** A frame to be looked at from close, layer by layer. */
    inspect(id: string, index = 0): Inspected | null { const piece = find(id); return piece ? drawer.inspect?.(piece, index) ?? null : null; },
    look(id: string): Look | null { const piece = find(id); return piece ? drawer.look?.(piece) ?? null : null; },
    /** The colours that best tell it; `wear`, it is drawn with them. */
    async palette(id: string, count: number, wear = true): Promise<Result<string[]>> {
      const piece = find(id); if (!piece) return missing(id); if (!Number.isInteger(count) || count < 2 || count > 64) return failed("bad-value", "A palette has from 2 to 64 colours.");
      const colours = drawer.own?.(piece, count) ?? []; if (wear && colours.length > 1) { const made = await stage.change(id, { settings: { palette: "custom", customPalette: colours } }); if (!made.ok) return made; } return done(colours);
    },
    /** Drawn with the colours of their room; `false`, with their own. */
    async wearRoom(ids: readonly string[], on = true): Promise<Result<Piece[]>> {
      if (!on) return stage.changeAll(ids, { settings: { palette: "render" } }); const list = several(ids); if (!list.ok) return list; const here = host.scene().id, away = list.value.find((piece) => piece.scene !== here); if (away) return failed("other-room", `"${away.id}" is in another room.`, `Go to "${away.scene}" first.`);
      const colours = await coloursHere(); return colours ? stage.changeAll(ids, { settings: { palette: "custom", customPalette: colours } }) : failed("no-colours", "The colours of the room could not be read.");
    },
    /** Paints some pixels of a frame, from its foot, on a layer (without one, the one in front); `null`, takes away what was painted on it, in that layer or in all. `stroke`: those with the same name are undone together. */
    async paint(id: string, index: number, pixels: PixelChange | null, stroke = "", layer?: string): Promise<Result<Piece>> {
      const found = framed(id, index); if (!found.ok) return found; const piece = found.value, one = layerOf(piece.paint, layer);
      if (layer !== undefined && one?.id !== layer) return failed("no-such-layer", `"${id}" has no layer "${layer}".`, `It has: ${piece.paint?.map((one) => one.id).join(", ") || "none"}.`);
      if (one?.locked && (pixels || layer)) return failed("layer-locked", `The layer "${one.name}" is locked.`, "Unlock it, or choose another one.");
      return wear(piece, pixels || layer ? paintedOn(piece.paint, layer, piece, index, pixels) : frameCleared(piece.paint ?? [], piece, index), stroke);
    },
    /** Its painted layers, all of them, as they are given. */
    async wear(id: string, layers: Layers | undefined, stroke = ""): Promise<Result<Piece>> { const found = framed(id, 0); return found.ok ? wear(found.value, layers, stroke) : found; },
    /** What is done with one of its frames. A repeated one is painted apart from the first. */
    async frame(id: string, index: number, what: FrameChange): Promise<Result<{ frame: number; frames: number }>> {
      const found = framed(id, index); if (!found.ok) return found; const piece = found.value, changed = frameChanged(piece, piece.paint, index, what); if (!changed.ok) return changed;
      const { timeline: _, ...rest } = piece, { timeline, paint, frame: at, frames } = changed.value; put([{ ...rest, ...(paint ? { paint } : {}), ...(timeline ? { timeline } : {}) }], remember("hold" in what ? `${id} hold ${index}` : "")); const made = await draw(id); return made.ok ? done({ frame: at, frames }) : made;
    },
    /** It, as a file of Aseprite, with its layers. */
    aseprite(id: string): Result<Exported> { const piece = find(id); if (!piece) return missing(id); const made = drawer.aseprite?.(piece); return made ? done(made) : failed("nothing-drawn", `"${id}" is not drawn yet.`, "Wait until it is."); },
    /** Changes what is written in the game, while it goes on; `undefined`, back to what was written. */
    edit(path: string, value: unknown): Result<Edits> {
      const written = host.content?.written(); if (!written) return failed("no-game", "There is no game under way.", "Begin it first.");
      const made = edited(written, state.edits, path, value); if (!made.ok) return made; if (Object.keys(made.value).length === Object.keys(state.edits).length && Object.entries(made.value).every(([key, one]) => state.edits[key] === one)) return made;
      remember(`edit ${path}`); set({ edits: made.value }); show(made.value); return made;
    },
    /** Several changes that are one: all of them, or none. `stroke`: those with the same name, one after another, are undone together. */
    editAll(changes: readonly (readonly [path: string, value: unknown])[], stroke = ""): Result<Edits> {
      const written = host.content?.written(); if (!written) return failed("no-game", "There is no game under way.", "Begin it first."); const made = editedAll(written, state.edits, changes); if (!made.ok) return made; const edits = made.value;
      if (edits === state.edits) return done(edits); /* While it goes on, however slowly, it is the same. */ if (stroke && last.what === `edit ${stroke}`) last.at = Date.now(); remember(stroke && `edit ${stroke}`); set({ edits }); show(edits); return done(edits);
    },
    /** Takes something of the game away. */
    drop(path: string): Result<Edits> { const written = host.content?.written(); if (!written) return failed("no-game", "There is no game under way.", "Begin it first."); const made = removed(written, state.edits, path); if (!made.ok) return made; remember(""); set({ edits: made.value }); show(made.value); return made; },
    /** What is written in the game, with everything that has been changed. */
    content(): ContentTree | null { const written = host.content?.written(); return written ? applied(written, state.edits) : null; },
    /** Brings a picture or a sound for the game. What it gives is written wherever an address goes. */
    async attach(file: File): Promise<Result<string>> {
      for (const [id, one] of attached) if (one.size === file.size && one.type === file.type && (await printOf(one)) === (await printOf(file))) return done(fileUrl(id));
      const id = fileId(file, new Set(attached.keys())); if (!id) return failed("bad-file", `"${file.name}" is neither a picture nor a sound that a browser knows.`, "PNG, WebP, JPEG, GIF, AVIF, SVG, MP3, OGG, WAV or M4A."); keepFile(id, file); return done(fileUrl(id));
    },
    /** One that was brought. */
    attached: (id: string): File | undefined => attached.get(id),
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    select: (id: string | null): Result => stage.pick(id === null ? [] : [id]),
    /** Several at once. The last one is the one whose controls are seen. */
    pick(ids: readonly string[]): Result { const list = several(ids); if (!list.ok) return list; const picked = list.value.map(({ id }) => id); set({ selected: picked.at(-1) ?? null, picked }); return done(undefined); },
    remove: (id: string): Result => stage.removeAll([id]),
    removeAll(ids: readonly string[]): Result {
      const list = several(ids); if (!list.ok) return list; remember(""); const gone = new Set(ids), clips = { ...state.clips }; for (const id of gone) { sources.delete(id); drawer.close(id); drawn.delete(id); turns.delete(id); delete clips[id]; }
      const picked = state.picked.filter((id) => !gone.has(id)); set({ pieces: state.pieces.filter((piece) => !gone.has(piece.id)), selected: state.selected && gone.has(state.selected) ? picked.at(-1) ?? null : state.selected, picked, clips, busy: state.busy.filter((one) => !gone.has(one)) }); place(); return done(undefined);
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
      remember(""); quiet = true; stage.removeAll(state.pieces.map(({ id }) => id)); quiet = false; set({ histories: {} });
      for (const id of session.files ?? []) { const [file] = files[id] ?? []; if (file) keepFile(id, file); }
      if (session.edits || state.edits !== NOTHING) { const edits = session.edits ?? NOTHING; set({ edits }); show(edits); }
      // What was saved before a piece said that it has the colours of its room.
      const here = host.scene().id, room = session.pieces.some((piece) => piece.roomColours === undefined && piece.scene === here && piece.settings?.palette === "custom") ? JSON.stringify(await coloursHere()) : "";
      const lost: string[] = (session.files ?? []).filter((id) => !attached.has(id)), lists = new Map<string, readonly File[]>();
      // Copies of the same thing are made of the same files again.
      const same = async (all: readonly File[]) => { const key = JSON.stringify(await Promise.all(all.map(async (file) => [file.name, file.size, await printOf(file)]))); if (!lists.has(key)) lists.set(key, all); return lists.get(key)!; };
      for (const saved of session.pieces) {
        if (!files[saved.id]?.length) { lost.push(saved.name); continue; }
        try {
          const from = await same(files[saved.id]!), opened = await drawer.open(saved.id, from), { paint: before, ...rest } = saved, paint = asLayers(before), piece: Piece = { ...rest, ...(paint ? { paint } : {}), ...(room && rest.scene === here && rest.settings.palette === "custom" && JSON.stringify(rest.settings.customPalette) === room ? { roomColours: true as const } : {}), kind: opened.kind, settings: { ...DEFAULTS, ...saved.settings } }, history = revived(session.histories?.[piece.id], piece);
          sources.set(piece.id, from); if (history) set({ histories: { ...state.histories, [piece.id]: history } }); put([piece], false, { clips: { ...state.clips, [piece.id]: clipsOf(piece) ?? opened.clips } }); await draw(piece.id);
        } catch { drawer.close(saved.id); lost.push(saved.name); }
      }
      return lost.length ? failed("some-missing", `These could not be opened: ${lost.join(", ")}.`, "The rest are in their place.") : done(state.pieces.map(({ id }) => id));
    },
    /** Everything to take it to the game, and to go on another day, in a ZIP. */
    async zip(/** Also if there is nothing in it: that is what has to be saved. */ empty = false): Promise<Result<Uint8Array>> {
      if (!empty && !state.pieces.length && !Object.keys(state.edits).length) return failed("nothing-to-save", "There are no pieces, and nothing has been changed.", "Open something first.");
      if (state.busy.length) return failed("busy", "Something is still being drawn.", "Try again in a moment.");
      const packed: Packed[] = [], { id: seen, scene: here } = host.scene();
      for (const piece of state.pieces) {
        const room = piece.scene === seen ? here : host.sceneById(piece.scene); if (!room) return failed("no-scene", `The room "${piece.scene}" of "${piece.name}" is not in this game.`);
        packed.push({
          piece, grid: gridOf(room), baseZ: authoringOf(room).floorZ(piece.depthRow ?? piece.y),
          frames: await Promise.all((drawn.get(piece.id) ?? []).map(async (frame) => ({ png: await drawer.read(frame.url), ...(frame.normal ? { normal: await drawer.read(frame.normal) } : {}), ...(frame.hold ? { hold: frame.hold } : {}), at: boxIn(piece, frame) }))),
          sources: await Promise.all(drawer.files(piece.id).map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) }))),
        });
      }
      const session = stage.save(); return done(packZip(session, packed, Object.fromEntries(await Promise.all((session.files ?? []).map(async (id) => [id, new Uint8Array(await attached.get(id)!.arrayBuffer())] as const)))));
    },
    /** What it was opened with. */
    filesOf: (id: string): readonly File[] => filesOf(id),
    /** Everything as text. The files are not in it: only the addresses of those that have one. */
    save: (): StudioFile => ({ version: FORMAT, pieces: state.pieces.map((piece) => ({ ...piece })), ...(Object.keys(state.edits).length ? { edits: state.edits } : {}), ...(usedFiles(state.edits, attached).length ? { files: usedFiles(state.edits, attached) } : {}), ...(state.pieces.length ? { histories: Object.fromEntries(state.pieces.flatMap(({ id }) => (state.histories[id] ? [[id, state.histories[id]]] : []))) } : {}) }),
    /** From here on there is nothing to undo: this is how it was opened. */
    settle() { past.length = future.length = 0; last = { what: "", at: -Infinity }; told(); },
    dispose() { offScene(); if (state.edits !== NOTHING) show(NOTHING); for (const url of Object.values(state.files)) host.forget?.(url); attached.clear(); for (const { id } of state.pieces) drawer.close(id); past.length = future.length = 0; sources.clear(); kept = []; set({ pieces: [], selected: null, picked: [], histories: {}, busy: [], clips: {}, undo: false, redo: false, edits: NOTHING, files: {} }); place(); listeners.clear(); },
  };
  return stage;
}
export type Stage = ReturnType<typeof createStage>;
