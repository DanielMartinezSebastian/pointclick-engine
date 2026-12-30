// The pieces that are being placed in the rooms of a game. It knows nothing of windows or of Three.js: whoever draws comes from outside, so it can be tested and used by an agent.
import { DEFAULT_SCENE_CAMERA, sceneAuthoring, type GameScene } from "@pointclick-engine/engine-core";
import type { SpritePose } from "@pointclick-engine/engine-core/advanced";
import type { Rect } from "../pixel/sheet";
import { DEFAULTS, STYLES, withStyle, type Settings } from "../pixel/settings";
import { done, failed, type Result } from "../result";
import { gridOf, rectAt } from "./native";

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
}
/** A drawing already made: its picture, what part of the canvas it takes and where its foot was. */
export interface Drawn { url: string; box: Rect; foot: { x: number; y: number } }
/** What has been opened. */
export interface Opened { name: string; kind: Piece["kind"]; clips: string[]; /** Its own height in pixels, if it is a picture. */ height?: number }
/** Whoever opens files and draws them (`createDrawer`, in the browser). */
export interface Drawer {
  open(id: string, files: readonly File[]): Promise<Opened>;
  draw(piece: Piece): Promise<Drawn[]>;
  /** The colours of some pictures, from dark to light. */
  colours(urls: readonly string[], count: number): Promise<string[]>;
  close(id: string): void;
}
/** The game, for what the stage needs of it. */
export interface StageHost {
  scene(): { id: string; scene: GameScene };
  onScene(tell: () => void): () => void;
  pose(poses: Record<string, SpritePose | undefined>): void;
}
export interface StageState { pieces: readonly Piece[]; selected: string | null; /** Those that are being drawn. */ busy: readonly string[]; clips: Readonly<Record<string, readonly string[]>> }
export type PieceChange = Partial<Omit<Piece, "id" | "kind" | "settings">> & { settings?: Partial<Settings> };

const FORMAT = 1, NAME = "studio:";
export type StudioFile = { version: typeof FORMAT; pieces: Piece[] };

/** A room without pixel art may have a floor lower than usual; and the projection has to be that of its pixels. */
const authoringOf = (scene: GameScene) => { const [columns, rows] = gridOf(scene); return sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [columns, rows] }, groundY: scene.ground.y }); };

/** What a room is painted with: its colours are not only those of its background, which may be just the sky. */
const picturesOf = ({ background, planes, overlays }: GameScene) => [...new Set([background, ...(planes ?? []).map((plane) => plane.image), ...(overlays ?? []).map((overlay) => overlay.image)].filter((url): url is string => Boolean(url)))].slice(0, 24);

export function createStage(host: StageHost, drawer: Drawer) {
  let state: StageState = { pieces: [], selected: null, busy: [], clips: {} }, count = 0;
  const listeners = new Set<() => void>(), drawn = new Map<string, Drawn[]>(), turns = new Map<string, number>(), started = Date.now();
  const set = (patch: Partial<StageState>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };
  const find = (id: string) => state.pieces.find((piece) => piece.id === id);
  const missing = (id: string) => failed("no-such-piece", `There is no piece "${id}".`, state.pieces.length ? `There are: ${state.pieces.map((piece) => piece.id).join(", ")}.` : "Open something first, with `open`.");

  /** Takes the pieces of the room that is seen to where they are, and the rest away. */
  const posed = new Set<string>();
  function place(now = Date.now()) {
    const { id, scene } = host.scene(), poses: Record<string, SpritePose | undefined> = {}, seen = new Set<string>();
    for (const piece of state.pieces) {
      const frames = drawn.get(piece.id); if (piece.scene !== id || piece.hidden || !frames?.length) continue;
      const frame = frames[Math.floor(((now - started) / 1000) * piece.settings.fps) % frames.length]!;
      poses[NAME + piece.id] = { image: frame.url, rect: rectAt(gridOf(scene), [piece.x, piece.y], frame.foot, frame.box), baseZ: authoringOf(scene).floorZ(piece.depthRow ?? piece.y) }; seen.add(NAME + piece.id);
    }
    for (const gone of posed) if (!seen.has(gone)) poses[gone] = undefined;
    posed.clear(); seen.forEach((name) => posed.add(name));
    if (Object.keys(poses).length) host.pose(poses);
  }
  const offScene = host.onScene(place);

  /** Draws it again. If it is asked for something else meanwhile, only the last one counts. */
  async function draw(id: string): Promise<Result<Piece>> {
    const piece = find(id); if (!piece) return missing(id);
    const turn = (turns.get(id) ?? 0) + 1; turns.set(id, turn); set({ busy: [...new Set([...state.busy, id])] });
    try {
      const frames = await drawer.draw(piece); if (turns.get(id) !== turn || !find(id)) return done(piece);
      drawn.set(id, frames); place(); return frames.length ? done(find(id)!) : failed("nothing-drawn", `"${id}" has nothing to be seen with these settings.`, "Its background may have been taken away whole: try `cutout: false`.");
    } catch (error) { return failed("cannot-draw", error instanceof Error ? error.message : String(error)); }
    finally { if (turns.get(id) === turn) set({ busy: state.busy.filter((one) => one !== id) }); }
  }

  /** What makes the drawing itself another one, and not only its place. */
  const redraws = (before: Piece, after: Piece) => before.height !== after.height || before.angle !== after.angle || before.settings !== after.settings;

  const stage = {
    getState: () => state,
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    /** Opens a model or a picture and stands it in the room that is seen, in the middle and at its size if it is not said where. */
    async open(files: readonly File[], where: { id?: string; url?: string; x?: number; y?: number; height?: number } = {}): Promise<Result<Piece>> {
      const { id: scene, scene: room } = host.scene(); if (!scene) return failed("no-scene", "There is no room to put it in.", "Wait until the game has begun.");
      const id = where.id ?? `piece-${++count}`; if (find(id)) return failed("id-taken", `There is already a piece "${id}".`);
      try {
        const opened = await drawer.open(id, files), [columns, rows] = gridOf(room), style = STYLES[0]!, picture = opened.kind === "picture";
        const colours = await drawer.colours(picturesOf(room), 48).catch(() => []);
        const settings: Settings = { ...withStyle(DEFAULTS, style.settings), clip: opened.clips[0] ?? "", frames: 1, fps: 8, outline: "none", ...(picture ? { shading: "flat" as const, elevation: 0 } : {}), ...(colours.length > 1 ? { palette: "custom" as const, customPalette: colours } : {}) };
        const piece: Piece = { id, name: opened.name, scene, kind: opened.kind, ...(where.url ? { url: where.url } : {}), x: where.x ?? Math.round(columns / 2), y: where.y ?? Math.round(rows * 0.85), height: where.height ?? Math.min(opened.height ?? Infinity, Math.round(rows * 0.3)), angle: 0, settings, hidden: false, locked: false };
        set({ pieces: [...state.pieces, piece], selected: id, clips: { ...state.clips, [id]: opened.clips } });
        return await draw(id);
      } catch (error) { drawer.close(id); return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
    },
    /** Moves it, turns it or draws it some other way. What is not said stays as it is. */
    async change(id: string, { settings, ...rest }: PieceChange): Promise<Result<Piece>> {
      const before = find(id); if (!before) return missing(id);
      if (before.locked && rest.locked !== false) return failed("locked", `"${id}" is locked.`, "Unlock it with `locked: false`.");
      for (const key of ["x", "y", "height", "angle"] as const) if (rest[key] !== undefined && !Number.isFinite(rest[key])) return failed("bad-value", `\`${key}\` has to be a number, and it is ${String(rest[key])}.`);
      if (rest.height !== undefined && rest.height < 2) return failed("bad-value", "A piece cannot measure less than 2 pixels.");
      const after: Piece = { ...before, ...rest, settings: settings ? { ...before.settings, ...settings } : before.settings };
      set({ pieces: state.pieces.map((piece) => (piece.id === id ? after : piece)) });
      if (redraws(before, after)) return draw(id);
      place(); return done(after);
    },
    /** One of the styles of the lab, by its name. */
    async style(id: string, name: string): Promise<Result<Piece>> {
      const piece = find(id), style = STYLES.find((one) => one.id === name); if (!piece) return missing(id);
      if (!style) return failed("no-such-style", `There is no style "${name}".`, `There are: ${STYLES.map((one) => one.id).join(", ")}.`);
      // The size is that of the piece in the room, and the colours stay unless the style brings its own.
      const { palette, customPalette } = piece.settings, next = withStyle(piece.settings, style.settings);
      return stage.change(id, { settings: style.settings.palette ? next : { ...next, palette, customPalette } });
    },
    select(id: string | null): Result { if (id !== null && !find(id)) return missing(id); set({ selected: id }); return done(undefined); },
    remove(id: string): Result {
      if (!find(id)) return missing(id);
      drawer.close(id); drawn.delete(id); turns.delete(id); const { [id]: _, ...clips } = state.clips;
      set({ pieces: state.pieces.filter((piece) => piece.id !== id), selected: state.selected === id ? null : state.selected, clips }); place(); return done(undefined);
    },
    /** The next picture of those that move. Call it now and then. */
    tick() { if (state.pieces.some((piece) => (drawn.get(piece.id)?.length ?? 0) > 1)) place(); },
    /** The drawings of a piece, to save them. */
    drawings: (id: string): Result<readonly Drawn[]> => { const frames = drawn.get(id); return frames ? done(frames) : missing(id); },
    /** Everything as text. The files are not in it: only the addresses of those that have one. */
    save: (): StudioFile => ({ version: FORMAT, pieces: state.pieces.map((piece) => ({ ...piece })) }),
    dispose() { offScene(); for (const { id } of state.pieces) drawer.close(id); set({ pieces: [], selected: null, busy: [], clips: {} }); place(); listeners.clear(); },
  };
  return stage;
}
export type Stage = ReturnType<typeof createStage>;
