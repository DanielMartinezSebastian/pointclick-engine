"use client";
// The editor over a game: its bar, its panels, and the pieces that are moved with the mouse. It goes in `studio` of `GameViewport`.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useThree } from "@react-three/fiber";
import type { OrthographicCamera } from "three";
import { DEFAULT_SCENE_CAMERA, getSceneState, sceneAuthoring, useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { getConditionContext, getDeclaredScene, getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { EDITOR_NAMES, setStudioOverrides, getStudioGame, getStudioOverrides, useStudioGame, useStudioOverrides, type StudioProps } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ACCEPT } from "../pixel/loadModel";
import { paletteColors, STYLES, type Settings } from "../pixel/settings";
import { createStudioApi } from "../api";
import { createEditorApi } from "../editor/api";
import { commandsOf, LAYERS, MENUS, pressed, runCommand, type Desk } from "../editor/commands";
import { getWorkView, resetWorkView, setWorkView, useWorkView, type WorkView } from "../editor/view";
import { done, failed, type Result } from "../result";
import { createDrawer } from "../stage/drawer";
import { authoringOf, gridOf } from "../stage/native";
import { openZip } from "../stage/pack";
import { roomLightAt } from "../stage/roomLight";
import { createStage, type Piece, type Stage } from "../stage/stage";
import { createDrafts } from "../editor/drafts";
import { createKeeper, type Keeper, type Kept } from "../editor/keeper";
import { createLive, type Live } from "../editor/live";
import type { Easel } from "../paint/easel";
import { easelOf, type Spotted } from "../stage/easelOf";
import { layersOf } from "../editor/layers";
import { AssetPanel } from "./AssetWindow";
import { Check, PaletteEditor, Pick, PixelControls, Range } from "./controls";
import { DebugPanel } from "./DebugWindow";
import { goTo, kitOf, roomsOf } from "../editor/adventureCommands";
import { castOf } from "../editor/cast";
import { ContextMenu, type Entry, type MenuAsked, type OpenMenu } from "./ContextMenu";
import { CheckPanel, DialoguesPanel, ItemsPanel, RoomPanel } from "./AdventureWindows";
import { EndingSection } from "./EndingSection";
import { HelpPanel, Palette } from "./HelpPanel";
import { PreviewPanel } from "./PreviewPanel";
import { spunChange } from "./SpaceLayer";
import { createSpinner } from "../stage/spinner";
import { calm, PER_PIXEL } from "../stage/turning";
import { bodiesOf, bodyOfPiece, tallAt } from "../editor/space";
import { getExplorer } from "../explore/explorer";
import { seenOn, tableOf, tableWith, TABLES, type TableId } from "../editor/tables";
import { setDrawing } from "./drawing";
import { ColourPanel, DrawingsPanel, DrawTable } from "./DrawTable";
import { madeOf, TABLE_BAR, TableBar } from "./TableBar";
import { RoomLayer } from "./RoomLayer";
import { StoryPanel, type MakingDesk } from "./StoryWindow";
import { ContentPanel, LayersPanel, PlayPanel, type GameDesk } from "./GameWindows";
import { fitted, inPerspective, look, moveZoom, roomPoint, zoomTo } from "./eye";
import { SpaceLayer, spaceHands } from "./SpaceLayer";
import { hasVolume } from "../editor/space";
import { PeoplePanel } from "./PeopleWindow";
import { asCharacter, asGlb, measured, MODELS, opened } from "../stage/glb";
import { MenuBar } from "./MenuBar";
import { setMeasured } from "../perf/meter";
import { PerfPanel } from "./PerfWindow";
import { STYLE } from "./style";
import { HistoryPanel, Tree, withGroup } from "./TreeWindow";
import { createLayout, sidesOf, useLayout, usePage, useRoom, Workspace, type LayoutStore, type Panel, type Spot } from "./Workspace";
import { useLocale, useWords } from "./words";

/** The row of the room where the floor is that far. */
function rowOf(scene: GameScene, baseZ: number): number { const [columns, rows] = gridOf(scene), kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [columns, rows] }, groundY: scene.ground.y }); return Math.round(kit.projection.floorRow(baseZ, kit.FEET_Y)); }
/** Any room of the game, as it was written. */
function roomOf(id: string) { const room = getDeclaredScene(id) as Partial<GameScene> | undefined; return room?.ground ? { ground: room.ground, pixelArt: room.pixelArt } : null; }

/** The stage of the game that is open: the part in the canvas and the one in the page share it, and so does whoever gives it orders. */
let open: Stage | null = null, live: Live | null = null, keeper: Keeper | null = null, easel: Easel<Spotted> | null = null;
/** Whoever paints on the pieces of that stage. */
const getEasel = () => (easel ??= easelOf(getStage()));
/** What keeps what is being done in the editor. */
const getKeeper = () => (keeper ??= createKeeper({ stage: getStage(), key: window.location.pathname, drafts: createDrafts() }));
export function getStage(): Stage {
  live ??= createLive(); const game = live;
  open ??= createStage({ content: { written: () => game.written(), show: (edits) => game.show(edits) }, scene: () => { const { sceneId, scene } = getSceneState(); return { id: sceneId, scene }; }, onScene: (tell) => useSceneStore.subscribe((now, before) => { if (now.sceneId !== before.sceneId) tell(); }), sceneById: roomOf, address: (file) => URL.createObjectURL(file), forget: (url) => URL.revokeObjectURL(url), pose: (poses) => getSceneAnimationState().setPoses(poses), light: (place) => roomLightAt(getSceneState().scene.lighting, place, getConditionContext()) }, createDrawer());
  return open;
}

/** Zooms that make the game bigger in this window. */
function zoomsNow(): number[] { const own = fitted(); return own ? [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32].filter((n) => n > own).slice(0, 8) : []; }

interface Pane { id: string; title: string; render: () => ReactNode; at?: [number, number] }
/** Where each panel goes, and in what order. */
const SEEN = "pce-studio:preview";
/** Those that are opened loose, over what is being done. */
const LOOSE: readonly string[] = ["preview", "help"];
const BAR = 32, TOP = BAR + TABLE_BAR, WHERE = "pce-studio:table", LIGHTS = ["lights", "particles"] as const; const layouts = new Map<TableId, LayoutStore>();
/** Each table remembers how its panels were left. */
const getTable = (id: TableId) => { let made = layouts.get(id); if (!made) { const { width } = tableOf(id); made = createLayout(id === "all" ? "editor" : `editor-${id}`, width ? { width } : {}); layouts.set(id, made); } return made; };
/** How the room was being seen at each one. */
const leftAt = new Map<TableId, Pick<WorkView, "room" | "space" | "thing">>();
/** To another table. `asked`: something has just been asked to be seen there. */
function goToTable(id: TableId, asked = false): void {
  const now = getWorkView(); if (now.table === id) return; const { table, room, space, thing } = now; leftAt.set(table, { room, space, thing }); setDrawing({ playing: false });
  setWorkView({ table: id, aim: null, ...seenOn(id, { room, space, thing }, leftAt.get(id), asked) }); try { localStorage.setItem(WHERE, id); } catch { /* A private window. */ }
}

const NOT_KEPT: Kept = { opening: false, project: false, dirty: false, recovered: false };
let users = 0;
/** Keeps the stage while somebody uses it. React takes a component away and brings it back at once while developing: that is not leaving. */
function hold() {
  users++;
  return () => { users--; setTimeout(() => { if (users) return; keeper?.dispose(); open?.dispose(); open = live = keeper = easel = null; }, 500); };
}

/** Inside the canvas: how it is looked at, and the pieces that move. */
export function Scene(_: StudioProps) {
  const camera = useThree((s) => s.camera), gl = useThree((s) => s.gl), scene = useThree((s) => s.scene);
  useEffect(() => { look(camera as OrthographicCamera, gl, scene); return () => look(null); }, [camera, gl, scene]);
  useEffect(() => { setMeasured(gl, scene); return () => setMeasured(null); }, [gl, scene]);
  useEffect(() => { const timer = setInterval(() => getStage().tick(), 1000 / 24); return () => clearInterval(timer); }, []);
  return null;
}


/** Over the game: the windows. */
export function Page({ sceneId }: StudioProps) {
  const stage = useMemo(getStage, []), brushes = useMemo(getEasel, []), state = useSyncExternalStore(stage.subscribe, stage.getState, stage.getState), { pieces, selected, picked, clips, undo, redo, edits } = state, here = pieces.filter((piece) => piece.scene === sceneId), piece = here.find(({ id }) => id === selected);
  const locale = useLocale(), asking = useRef<{ input: HTMLInputElement | null; told: ((files: readonly File[] | null) => void) | null }>({ input: null, told: null });
  const game = useStudioGame(), overrides = useStudioOverrides(), [said, setSaid] = useState(""), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null);
  const t = useWords(), folding = { fold: t("Plegar"), unfold: t("Abrir"), close: t("Cerrar"), loose: t("Soltar como ventana"), dock: t("Volver a su sitio"), side: t("Paneles"), size: t("Arrastra para cambiar el tamaño; dos clics, el de siempre") }, view = useWorkView(), { zoom, grid, hands: moving } = view, lines = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), turner = useRef<HTMLButtonElement>(null), grower = useRef<HTMLButtonElement>(null);
  // What was left the last time, as soon as the game has said where it is saved.
  const saved = useSyncExternalStore((told) => getKeeper().subscribe(told), () => getKeeper().getState(), () => NOT_KEPT), known = game !== null, address = game?.project;
  useEffect(() => {
    const keep = getKeeper(), begin = (url?: string) => void keep.open(url).then((made) => { if (!made.ok) setSaid([made.error.message, made.error.hint].filter(Boolean).join(" ")); });
    if (known) { begin(address); return; } const timer = setTimeout(() => begin(), 3000); return () => clearTimeout(timer);
  }, [known, address]);
  useEffect(() => { const leave = () => { if (document.visibilityState === "hidden") void getKeeper().flush(); }; document.addEventListener("visibilitychange", leave); return () => document.removeEventListener("visibilitychange", leave); }, []);
  /** Whole pixels of the screen for each one of the game, from the first that is bigger than what is seen. */
  const [zooms, setZooms] = useState<number[]>([]), measure = () => setZooms(zoomsNow());
  useEffect(hold, []);
  useEffect(() => { zoomTo(zoom || null); }, [zoom, sceneId]);
  // A room with volume has no pixels to be edited on: it is edited in three dimensions.
  useEffect(() => { const { room, space } = getWorkView(); if (room && !space && hasVolume(getSceneState().scene)) setWorkView({ space: "free" }); }, [sceneId, view.room, view.aim]);
  useEffect(() => () => { zoomTo(null); resetWorkView(); }, []);
  // The grid goes with the camera of the game, that moves by itself.
  useEffect(() => {
    if (!grid) return; let request = 0;
    const follow = () => { const at = roomPoint(0, 0), line = lines.current; if (at && line) { line.style.backgroundSize = `${at.pixel}px ${at.pixel}px`; line.style.backgroundPosition = `${-(at.x % 1) * at.pixel}px ${-(at.y % 1) * at.pixel}px`; line.hidden = at.pixel < 5; } request = requestAnimationFrame(follow); };
    follow(); return () => cancelAnimationFrame(request);
  }, [grid]);
  // So do the outlines of those that are selected.
  const outlined = picked.length > 0 && (view.table === "scene" || view.table === "all");
  useEffect(() => {
    if (!outlined) return; let request = 0;
    const follow = () => {
      const at = roomPoint(0, 0), node = marks.current; request = requestAnimationFrame(follow); if (!at || !node) return; const { picked: now, pieces: all } = stage.getState(), chosen = new Set(now), grouped = new Set(all.flatMap(({ id, group }) => (group && chosen.has(id) ? [group] : []))), boxes = stage.boxes().filter(({ id }) => chosen.has(id));
      while (node.children.length < boxes.length) node.append(document.createElement("i")); while (node.children.length > boxes.length) node.lastChild!.remove();
      boxes.forEach((box, i) => { const one = node.children[i] as HTMLElement, edge = at.pixel; one.dataset.group = String(grouped.size > 0 && all.some(({ id, group }) => id === box.id && group)); Object.assign(one.style, { transform: `translate(${(box.x - at.x) * edge - 2}px, ${(box.y - at.y) * edge - 2}px)`, width: `${box.width * edge + 4}px`, height: `${box.height * edge + 4}px` }); });
      const round = turner.current, [box] = boxes; if (round && box) round.style.transform = `translate(${Math.max(8, Math.min(window.innerWidth - 40, (box.x + box.width / 2 - at.x) * at.pixel - 16))}px, ${Math.max(40, (box.y - at.y) * at.pixel - 42)}px)`; const corner = grower.current; if (corner && box) corner.style.transform = `translate(${(box.x + box.width - at.x) * at.pixel - 7}px, ${Math.max(34, (box.y - at.y) * at.pixel - 9)}px)`;
    };
    follow(); return () => cancelAnimationFrame(request);
  }, [outlined, stage]);
  useEffect(() => { const api = window.__studio = createStudioApi(stage); return () => { if (window.__studio === api) delete window.__studio; }; }, [stage]);
  /** What went wrong is told; what went well can be seen. */
  const tell = (answer: Result<unknown> | Promise<Result<unknown>>) => { void Promise.resolve(answer).then((result) => setSaid(result.ok ? "" : [result.error.message, result.error.hint].filter(Boolean).join(" "))); };
  /** A model, a picture, or a ZIP that came out of here. */
  const bring = (files: readonly File[]) => {
    if (!files.length) return;
    // In a room with volume, a model is a model, and not a drawing of it.
    if (hasVolume(getSceneState().scene) && files.some(({ name }) => /\.(glb|gltf|fbx|obj|dae|stl|ply|3mf|usdz|vox)$/i.test(name))) { dropped.current = files; order("things.add.models"); return; }
    tell((async () => {
      const zip = files.length === 1 && /\.zip$/i.test(files[0]!.name) ? openZip(new Uint8Array(await files[0]!.arrayBuffer())) : null;
      return zip ? stage.restore(zip.session, Object.fromEntries(Object.entries(zip.sources).map(([id, all]) => [id, all.map(({ name, data }) => new File([data as BlobPart], name))]))) : stage.open(files);
    })().catch((error: unknown) => failed("cannot-open", error instanceof Error ? error.message : String(error))));
  };
  const save = () => stage.zip().then((made) => {
    if (made.ok) { const url = URL.createObjectURL(new Blob([made.value as BlobPart], { type: "application/zip" })), a = document.createElement("a"); a.href = url; a.download = `studio-${sceneId}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); }
    return made.ok ? done({ bytes: made.value.length }) : made;
  }), download = () => tell(save());
  const change = (patch: Parameters<Stage["change"]>[1]) => { if (piece) tell(stage.change(piece.id, patch)); }, draw = (settings: Partial<Settings>) => change({ settings });

  /** A picture or a sound for the game: that of an address, or the one that the person chooses. One that is already in the game is written as it is. */
  const bringFile = async (what: "image" | "audio", url?: string): Promise<Result<string> | null> => {
    if (url !== undefined && /^(\/(?!\/)|\.\.?\/|data:(image|audio)\/|studio:file\/)/.test(url)) return done(url);
    if (url !== undefined) try { const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); const blob = await answer.blob(); return await stage.attach(new File([blob], url.split(/[?#]/)[0]!.split("/").pop() || "file", { type: blob.type })); } catch (error) { return failed("cannot-fetch", error instanceof Error ? error.message : String(error)); }
    const [file] = (await askFor(`${what}/*`)) ?? []; return file ? stage.attach(file) : null;
  };
  /** The files that the person chooses; `null`, none. */
  async function askFor(accept: string, several = false): Promise<readonly File[] | null> { const { input } = asking.current; if (!input) return null; asking.current.told?.(null); input.accept = accept; input.multiple = several; input.value = ""; return new Promise((told) => { asking.current.told = told; input.click(); }); }
  /** What has just been dropped on the page, for the order that takes it. */
  const dropped = useRef<readonly File[] | null>(null);
  /** A 3D model for a room, as the game will open it. */
  const bringModel: NonNullable<Desk["bringModel"]> = async (tall, url) => {
    let files = dropped.current; dropped.current = null; let src = url ?? "", name = src.split(/[?#]/)[0]!.split("/").pop()!.replace(/\.[^.]*$/, "");
    try {
      if (url === undefined || !/^(\/(?!\/)|\.\.?\/|studio:file\/).*\.glb$/i.test(url)) {
        if (url !== undefined) { const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); files = [new File([await answer.blob()], url.split(/[?#]/)[0]!.split("/").pop() || "model.glb")]; }
        files ??= await askFor(MODELS, true); if (!files?.length) return null; setSaid(t("Abriendo el modelo…")); const glb = await asGlb(files), kept = await stage.attach(glb); if (!kept.ok) return kept; src = kept.value; name = glb.name.replace(/\.[^.]*$/, "");
      }
      const made = await measured(src.startsWith("studio:file/") ? stage.getState().files[src.slice(12)]! : src, tall); setSaid(""); return done({ name, src, ...made });
    } catch (error) { return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
  };
  /** Somebody with volume: their model and their movements, in one file or in several. */
  const bringCharacter: NonNullable<Desk["bringCharacter"]> = async (url, onto) => {
    const ours = (src: string) => (src.startsWith("studio:file/") ? stage.getState().files[src.slice(12)]! : src), nameIn = (src: string) => src.split(/[?#]/)[0]!.split("/").pop() || "model.glb", fetched = async (src: string) => { const answer = await fetch(ours(src)); if (!answer.ok) throw new Error(`${src}: ${answer.status}`); return new File([await answer.blob()], nameIn(src)); };
    try {
      let src = url ?? "", name = nameIn(src).replace(/\.[^.]*$/, "");
      if (onto !== undefined || url === undefined || !/^(\/(?!\/)|\.\.?\/|studio:file\/).*\.glb$/i.test(url)) {
        const files = url !== undefined ? [await fetched(url)] : await askFor(MODELS, true); if (!files?.length) return null; setSaid(t("Abriendo el modelo…"));
        const glb = await asCharacter(files, onto === undefined ? undefined : await fetched(onto)), kept = await stage.attach(glb); if (!kept.ok) return kept; src = kept.value; name = glb.name.replace(/\.[^.]*$/, "");
      }
      const made = await opened(ours(src)); setSaid(""); return done({ name, src, ...made });
    } catch (error) { return failed("cannot-open", error instanceof Error ? error.message : String(error)); }
  };
  // ── From its bar, its keys and its orders ──
  /** One of the layers of the game, as a piece in its place; the one that was there is put away. */
  const openLayer = async (path: string): Promise<Result<unknown>> => {
    const written = live?.written(), { edits: now } = stage.getState(), { sceneId: room, scene } = getSceneState(); if (!written) return failed("no-game", "There is no game under way.");
    const layer = layersOf(written, now, room).find((one) => one.path === path); if (!layer) return failed("no-such-layer", `There is no layer "${path}" in the room that is seen.`, "`layers.list` tells which ones there are."); if (!layer.images.length || !layer.rect) return failed("nothing-to-open", `"${layer.id}" has no picture.`);
    try {
      const files = await Promise.all(layer.images.slice(0, 64).map(async (url, i) => { const answer = await fetch(url); if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return new File([await answer.blob()], `${layer.id}-${String(i + 1).padStart(4, "0")}.${url.split(".").pop()}`); }));
      const [columns, rows] = gridOf(scene), [x, y, w, h] = layer.rect, baseZ = layer.values.baseZ, { depth } = layer.values;
      const made = await stage.open(files, { name: layer.id, ...(layer.fps ? { fps: Math.round(layer.fps) } : {}), over: { x: x * columns, y: y * rows, width: w * columns, height: h * rows }, depthRow: typeof baseZ === "number" ? rowOf(scene, baseZ) : typeof depth === "number" && depth > 0 ? rows + 40 : 0, lit: layer.values.receivesLight === true });
      return made.ok ? (stage.edit(`${path}/$hidden`, true), made) : made;
    } catch (error) { return failed("cannot-fetch", error instanceof Error ? error.message : String(error)); }
  };
  useSyncExternalStore(brushes.subscribe, brushes.getState, brushes.getState); useEffect(() => { setWorkView({ frame: 0 }); }, [selected]);
  const { table } = view, { panels: PLACES, menus } = tableOf(table), layout = getTable(table), arrangement = useLayout(layout), page = usePage(), composing = table === "scene" || table === "all";
  useEffect(() => { try { const last = localStorage.getItem(WHERE), one = TABLES.find(({ id }) => id === last); if (one) goToTable(one.id); } catch { /* A private window. */ } }, []);
  // The first time, whoever makes something new begins by its room.
  const first = game?.opens, firstAt = first && PLACES[first]; useEffect(() => { if (first && firstAt && layout.get().tabs[firstAt] === undefined) layout.show({ id: first, spot: firstAt }, true); }, [first, firstAt, layout]);
  const [finding, setFinding] = useState(false), closeFinding = useCallback(() => setFinding(false), []);
  const desk: Desk = {
    panels: [], table: layout, showPanel: (id, on) => { const here = getWorkView().table, to = tableWith(id, here); if (!to || (!on && to !== here)) return; if (to !== here) goToTable(to, true); const spot = tableOf(to).panels[id], its = getTable(to); if (!spot) return; if (LOOSE.includes(id) && on && its.get().tabs[spot] !== id) its.set({ loose: [...new Set([...its.get().loose, id])] }); else its.show({ id, spot }, on); }, goTo: (to) => goToTable(to), showSides: (on) => layout.set({ away: on ? [] : ["left", "right"] }), bare: arrangement.away.length === 2,
    written: live?.written() ?? null, openLayer,
    t, stage, locale, bring: bringFile, bringModel, bringCharacter, space: spaceHands, explorer: getExplorer(), easel: brushes, sceneId, view, setView: setWorkView, overrides, setOverrides: setStudioOverrides, game, zooms, pick: () => file.current?.click(), fetch: (args) => createStudioApi(stage).open(args as { url: string }),
    give: (name, bytes) => { const url = URL.createObjectURL(new Blob([bytes as BlobPart])), a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); }, download: () => save(), leave: () => { if (game?.leave) { void getKeeper().flush().then(game.leave); return; } const url = new URL(window.location.href); for (const name of EDITOR_NAMES) url.searchParams.delete(name); window.location.assign(url); },
    find: () => setFinding(true),
    saved, saveWork: async (force) => { setSaid(t("Guardando…")); const made = await getKeeper().save(force); setSaid(made.ok ? `${t("Guardado en")} ${made.value.files[0]}` : ""); return made; }, discardWork: () => getKeeper().discard(),
    copy: async (text) => { try { await navigator.clipboard.writeText(text); setSaid(t("Copiado.")); return done(text); } catch { setSaid(t("No se ha podido copiar.")); return done(text); } },
  }, desks = useRef(desk);
  useEffect(() => { desks.current = desk; });
  // The first time that the room is seen from another side, what whoever plays will see is put beside it.
  const fromAside = view.space !== null; useEffect(() => { if (!fromAside) return; try { if (localStorage.getItem(SEEN)) return; localStorage.setItem(SEEN, "1"); } catch { /* A private window: each time. */ } desks.current.showPanel("preview", true); }, [fromAside]);
  const order = (id: string, args: Record<string, unknown> = {}) => { setSaid(""); void runCommand(commandsOf({ ...desks.current, written: live?.written() ?? null, view: getWorkView(), saved: getKeeper().getState() }), id, args).then((result) => { if (!result.ok) setSaid([result.error.message, result.error.hint].filter(Boolean).join(" ")); }); };
  useEffect(() => {
    // An order just after another finds what that one left: the desk is always today's, and not that of the last drawing.
    const api = window.__editor = createEditorApi(() => ({ ...desks.current, view: getWorkView(), overrides: getStudioOverrides(), game: getStudioGame(), zooms: zoomsNow(), written: live?.written() ?? null, sceneId: getSceneState().sceneId, saved: getKeeper().getState() }), { ready: getKeeper().ready, saved: () => getKeeper().getState() });
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("textarea, [contenteditable], select, input:not([type=range]):not([type=checkbox])")) return;
      // On the drawing, its orders go first: there, copying is copying pixels.
      const inside = e.target instanceof Element && (e.target.closest("[data-pixels]") ? true : e.target.closest("[data-room-things]") ? "room" as const : false), able = commandsOf(desks.current).filter(({ keys, near }) => keys && pressed(keys, e) && (!near || near === inside)), command = able.find(({ near }) => near) ?? able[0]; if (!command || (command.soft && (command.why !== undefined || command.id === "edit.paste" || window.getSelection()?.toString()))) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) order(command.id);
    };
    window.addEventListener("keydown", key, true); return () => { window.removeEventListener("keydown", key, true); if (window.__editor === api) delete window.__editor; };
  }, []);

  useEffect(() => {
    const drag = (e: DragEvent) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); setOver(e.type !== "dragleave" && e.type !== "drop"); if (e.type === "drop") bring([...e.dataTransfer.files]); };
    const paste = (e: ClipboardEvent) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); bring(files); } else if (stage.kept() && !(e.target instanceof HTMLElement && e.target.closest("textarea, [contenteditable], input"))) { e.preventDefault(); order("edit.paste"); } };
    const kinds = ["dragenter", "dragover", "dragleave", "drop"] as const; kinds.forEach((kind) => window.addEventListener(kind, drag)); window.addEventListener("paste", paste);
    return () => { kinds.forEach((kind) => window.removeEventListener(kind, drag)); window.removeEventListener("paste", paste); };
  });

  // ── With the right button ──
  const [menu, setMenu] = useState<MenuAsked | null>(null), closeMenu = useCallback(() => setMenu(null), []), openMenu: OpenMenu = (e, title, entries) => { e.preventDefault(); measure(); setMenu({ x: e.clientX, y: e.clientY, title, entries }); };
  /** What can be done with a piece, and with those that are selected with it. */
  const pieceMenu = (e: { clientX: number; clientY: number; preventDefault(): void }, one: Piece) => {
    const ids = picked.includes(one.id) ? [...picked] : withGroup(here, one); stage.pick([...ids.filter((id) => id !== one.id), one.id]);
    const entries: Entry[] = [["draw.open", { id: one.id }, t("Retocar su dibujo")], ["assets.room-colours", { ids }], ["assets.lit", { ids }], null, ["edit.turn.left", { ids }], ["edit.turn.right", { ids }], null, ["edit.duplicate", { ids }], ["edit.copy", { ids }], ["history.variant", { id: one.id }], null, ...(ids.length > 1 ? [["edit.group", { ids }] as const] : []), ...(one.group ? [["edit.ungroup", { ids }] as const] : []), ["edit.front", { ids }], ["edit.back", { ids }], null, ["assets.hidden", { ids }], ["assets.locked", { ids }], ["edit.remove", { ids }]];
    openMenu(e, ids.length > 1 ? `${ids.length} ${t("piezas a la vez")}` : one.name, entries);
  };
  // ── With the mouse, over the room ──
  const held = useRef<{ x: number; y: number; from: Map<string, { x: number; y: number; height: number }> } | null>(null), walked = useRef<{ x: number; y: number } | null>(null),
    /** With the middle button, the piece turns: from where, and where to. It is drawn as fast as it can be, and no faster. */
    turned = useRef<{ piece: Piece; x: number; y: number; /** From its handle, that only notices what is meant. */ calm?: true; /** It is made bigger, and this is how many pixels it takes now. */ high?: number } | null>(null), spinner = useMemo(() => createSpinner(stage), [stage]), [columns, rows] = gridOf(getSceneState().scene), poses = getSceneAnimationState().poses;
  const under = (x: number, y: number, /** The right button reaches them too: to unlock them. */ fixed = false): Piece | undefined => here.filter(({ id, hidden, locked, paper, x: px, y: py }) => { /* One that began empty is taken by its paper, also when there is nothing on the frame that is seen. */ const rect = paper ? [(px - Math.floor(paper[0] / 2)) / columns, (py - paper[1]) / rows, paper[0] / columns, paper[1] / rows] as const : poses[`studio:${id}`]?.rect; return !hidden && (fixed || !locked) && rect && x >= rect[0] * columns && x <= (rect[0] + rect[2]) * columns && y >= rect[1] * rows && y <= (rect[1] + rect[3]) * rows; }).sort((a, b) => (b.depthRow ?? b.y) - (a.depthRow ?? a.y))[0];
  const handsMenu = (e: ReactMouseEvent) => { e.preventDefault(); const at = roomPoint(e.clientX, e.clientY), found = at && under(at.x, at.y, true); if (!at) return; if (found) pieceMenu(e, found); else openMenu(e, t("Escena"), [["edit.paste", { at: [Math.round(at.x), Math.round(at.y)] }, t("Pegar aquí")], ["file.import"], ["edit.all"], null, ["room.edit", { on: true }], ["view.hands"]]); };
  const grab = (e: ReactPointerEvent) => {
    if (e.button === 2) return;
    const at = roomPoint(e.clientX, e.clientY), found = moving && e.button < 2 && at && under(at.x, at.y); e.currentTarget.setPointerCapture(e.pointerId);
    if (found && e.button === 1) { stage.select(found.id); turned.current = { piece: found, x: e.clientX, y: e.clientY }; return; }
    if (!found) { if (e.button === 0) stage.select(null); if (e.button < 2) walked.current = { x: e.clientX, y: e.clientY }; return; }
    // Its whole group goes with it; with Alt, only that one. With Ctrl or Shift, one more, or one less.
    const own = e.altKey ? [found.id] : withGroup(here, found), add = e.ctrlKey || e.metaKey || e.shiftKey, had = picked.includes(found.id);
    if (add) { stage.pick(had ? picked.filter((id) => !own.includes(id)) : [...picked, ...own]); return; }
    const all = had && !e.altKey ? picked : own; stage.pick([...all.filter((id) => id !== found.id), found.id]);
    held.current = { x: at.x, y: at.y, from: new Map(here.filter(({ id, locked }) => all.includes(id) && !locked).map(({ id, x, y, height }) => [id, { x, y, height }])) };
  };
  /** How much bigger somebody would be seen at another row of the floor. */
  const nearer = (from: number, to: number) => { const { scene } = getSceneState(), { projection, FEET_Y } = authoringOf(scene), tall = (row: number) => tallAt(scene, projection.floorZ(row, FEET_Y)); return tall(to) / tall(from); };
  const drag = (e: ReactPointerEvent) => {
    const round = turned.current; if (round) { const [dx, dy] = [e.clientX - round.x, e.clientY - round.y].map((n) => (round.calm ? calm(n) : n)) as [number, number], { piece: one, high } = round; spinner.turn(one.id, high ? { height: Math.max(4, Math.min(rows * 4, Math.round((one.height * (high - (e.clientY - round.y))) / high))) } : one.kind === "picture" ? { angle: (((Math.round(one.angle - dx * PER_PIXEL)) % 360) + 360) % 360 } : spunChange(one, dx, dy, e.shiftKey)); return; }
    const step = walked.current; if (step) { moveZoom(e.clientX - step.x, e.clientY - step.y); walked.current = { x: e.clientX, y: e.clientY }; return; } const from = held.current, at = from && roomPoint(e.clientX, e.clientY); if (!from || !at) return; const dx = Math.round(at.x - from.x), dy = Math.round(at.y - from.y); if (from.from.size && [...from.from].some(([id, was]) => { const now = stage.getState().pieces.find((one) => one.id === id); return now && (now.x !== was.x + dx || now.y !== was.y + dy); })) tell(stage.changeAll([...from.from.keys()], ({ id }) => { const was = from.from.get(id)!; return { x: was.x + dx, y: was.y + dy, ...(view.shrink && !stage.getState().pieces.find((one) => one.id === id)?.paper ? { height: Math.max(4, Math.round(was.height * nearer(was.y, was.y + dy))) } : {}) }; }));
  };
  const drop = () => { const round = turned.current; if (round) spinner.end(round.piece.id); held.current = walked.current = turned.current = null; };

  const written = live?.written() ?? null, gameNow = useMemo(() => written && live!.now(edits), [written, edits]), gameDesk: GameDesk | null = written && gameNow && { written, now: gameNow, edits, sceneId, run: order };

  // ── Making an adventure ──
  const making: MakingDesk | null = gameNow && { now: gameNow, sceneId, run: order, menu: openMenu, write: (changes) => tell(stage.editAll(changes)), see: (url) => { const id = typeof url === "string" && url.startsWith("studio:file/") ? url.slice(12) : null; return id ? state.files[id] ?? "" : String(url ?? ""); }, aim: (path) => { setWorkView({ aim: path }); setSaid(t("Haz clic en la sala, donde quieras que sea.")); },
    bring: async (what) => { const made = await bringFile(what); if (made && !made.ok) tell(made); return made?.ok ? made.value : null; } };
  const people = [...castOf(gameNow).map(({ id }) => ({ id, label: id })), ...(game?.people ?? []).filter(({ id }) => !gameNow?.characters?.[id])];

  /** What is selected, where it is in the world. */
  const chosenBody = () => { const room = gameNow?.scenes[sceneId]; if (!gameNow || !room) return undefined; const kit = kitOf(gameNow, sceneId); if (view.thing) return bodiesOf(gameNow, sceneId, kit).find(({ path }) => path === view.thing); const pose = piece && getSceneAnimationState().poses[`studio:${piece.id}`]; return pose && piece ? bodyOfPiece(piece, pose, kit) : undefined; };
  const seeFile = (url: string) => (url.startsWith("studio:file/") ? state.files[url.slice(12)] ?? "" : url);
  const one = (pane: Pane) => [pane], panels: Pane[] = [
    { id: "scene", title: t("Escena"), render: () => <>
      <button type="button" className="pce-studio-main" onClick={() => file.current?.click()}>{t("Importar modelo o imagen")}</button>
      <p>{t("También puedes arrastrarlo aquí o pegarlo. Con el ZIP del estudio, sigues donde lo dejaste.")}</p>
      {here.length > 0 && <Check label={t("Mover piezas con el ratón")} value={moving} onChange={(hands) => setWorkView({ hands })} />}
      {here.length > 0 && moving && <p>{t("Arrastra una pieza para moverla. Para girarla, arrastra ↻ a los lados, o pulsa la coma y el punto.")}</p>}
      {here.length > 0 && moving && getSceneState().scene.depthScale && <Check label={t("Encoger al alejar, como los personajes")} value={view.shrink} onChange={(shrink) => setWorkView({ shrink })} />}
      <Tree onMenu={pieceMenu} stage={stage} here={here} state={state} tell={tell} />
      {picked.length > 1 && <><p>{picked.length} {t("piezas a la vez")}</p><div className="pce-studio-two"><button type="button" title="Ctrl+G" onClick={() => order("edit.group")}>{t("Agrupar")}</button><button type="button" title="Ctrl+D" onClick={() => order("edit.duplicate")}>{t("Duplicar")}</button></div></>}
      {here.length > 1 && picked.length < 2 && <p>{t("Con Ctrl o Mayús eliges varias; con Ctrl+G se agrupan.")}</p>}
      {(undo || redo) && <div className="pce-studio-two"><button type="button" disabled={!undo} title="Ctrl+Z" onClick={() => tell(stage.undo())}>{t("Deshacer")}</button><button type="button" disabled={!redo} title="Ctrl+Shift+Z" onClick={() => tell(stage.redo())}>{t("Rehacer")}</button></div>}
      {pieces.length > 0 && <button type="button" onClick={download}>{t("Descargar todo (ZIP)")}</button>}
    </> },
    { id: "drawings", title: t("Dibujos"), render: () => <DrawingsPanel here={here} selected={piece?.id ?? null} layers={written ? layersOf(written, edits, sceneId) : []} see={seeFile} run={order} /> },
    ...(piece ? one({ id: "colour", title: t("Color y capas"), render: () => <ColourPanel key={piece.id} stage={stage} easel={brushes} piece={piece} frame={view.frame} onFrame={(frame) => setWorkView({ frame })} clips={clips[piece.id] ?? []} run={order} tell={tell} /> }) : []),
    ...(piece ? one({ id: "piece", title: t("Pieza"), render: () => <>
      <label className="pce-studio-pick"><span>{t("Nombre")}</span><input key={`${piece.id} ${piece.name}`} type="text" aria-label={t("Nombre")} defaultValue={piece.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== piece.name) change({ name }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
      {composing && <button type="button" className="pce-studio-main" onClick={() => order("draw.open", { id: piece.id })}>{t("Retocar su dibujo")}</button>}
      {!piece.paper && <><Range label={t("Altura")} unit=" px" min={4} max={rows} value={piece.height} onChange={(height) => change({ height })} />
      <Range label={t("Giro")} unit="°" min={0} max={359} value={piece.angle} onChange={(angle) => change({ angle })} />
      <Range label={t("Vista desde arriba")} unit="°" min={-85} max={85} value={piece.settings.elevation} onChange={(elevation) => draw({ elevation })} /></>}
      {piece.kind === "model" && <><Range label={t("Tumbar hacia delante")} unit="°" min={-180} max={180} value={piece.settings.leanX} onChange={(leanX) => draw({ leanX })} /><Range label={t("Tumbar de lado")} unit="°" min={-180} max={180} value={piece.settings.leanZ} onChange={(leanZ) => draw({ leanZ })} /></>}
      <Range label={t("Columna")} min={0} max={columns} value={piece.x} onChange={(x) => change({ x })} />
      <Range label={t("Fila del pie")} min={0} max={rows + 40} value={piece.y} onChange={(y) => change({ y })} />
      <Check label={t("Profundidad propia")} value={piece.depthRow !== undefined} onChange={(own) => change({ depthRow: own ? piece.y : undefined })} />
      {piece.depthRow !== undefined && <Range label={t("Fila de profundidad")} min={0} max={rows + 40} value={piece.depthRow} onChange={(depthRow) => change({ depthRow })} />}
      {(clips[piece.id]?.length ?? 0) > 0 && <label className="pce-studio-pick"><span>{t("Movimiento")}</span><select aria-label={t("Movimiento")} value={piece.settings.frames > 1 ? piece.settings.clip : ""} onChange={(e) => draw(e.target.value ? { clip: e.target.value, frames: 8 } : { frames: 1 })}><option value="">{t("Quieta")}</option>{clips[piece.id]!.map((clip) => <option key={clip} value={clip}>{clip.replace(/^\d+:/, "")}</option>)}</select></label>}
      <Check label={t("Reacciona a la luz de la sala")} value={Boolean(piece.lit)} onChange={(lit) => change({ lit })} />
      <Check label={t("Colores de la sala")} value={Boolean(piece.roomColours)} onChange={(on) => tell(stage.wearRoom([piece.id], on))} />
      <Check label={t("Bloqueada")} value={piece.locked} onChange={(locked) => change({ locked })} />
    </> }) : []),
    ...(piece ? one({ id: "asset", title: t("Asset"), render: () => <><AssetPanel onMenu={openMenu} key={piece.id} stage={stage} easel={brushes} piece={piece} clips={clips[piece.id] ?? []} frame={view.frame} onFrame={(frame) => setWorkView({ frame })} tell={tell} /></> }) : []),
    ...(piece ? one({ id: "pixels", title: t("Pixelado"), render: () => <>
      <Pick label={t("Estilo")} value="" first={t("Elige uno…")} options={STYLES.map(({ id, name }) => ({ id, label: t(name) }))} onChange={(id) => { if (id) tell(stage.style(piece.id, id)); }} />
      {piece.lit && piece.kind === "model" && <p>{t("La sombrean las luces del juego, también cuando cambian. Para darle una luz fija, quita «Reacciona a la luz de la sala».")}</p>}
      <PixelControls key={piece.id} piece={piece} draw={draw} palette={<PaletteEditor colours={paletteColors(piece.settings)} onColours={(customPalette) => draw({ palette: "custom", customPalette })} onOwn={(count) => tell(stage.palette(piece.id, count))} onRoom={() => tell(stage.wearRoom([piece.id]))} />} />
      {!piece.lit && <><div className="pce-studio-two"><button type="button" onClick={() => tell(stage.light(piece.id))}>{t("Teñir con la luz de la sala")}</button><button type="button" disabled={piece.settings.tint.every((n) => n === 1)} onClick={() => tell(stage.light(piece.id, false))}>{t("Sin teñir")}</button></div>
      <p>{t("La luz se queda pintada: si la mueves, vuelve a teñirla.")}</p></>}
    </> }) : []),
    ...(piece ? one({ id: "history", title: t("Historial"), render: () => <><HistoryPanel stage={stage} piece={piece} state={state} tell={tell} /></> }) : []),
    ...(game ? one({ id: "debug", title: t("Debug"), render: () => <><DebugPanel game={{ ...game, rooms: roomsOf(gameNow, game.rooms, locale), go: (room, at) => { if (game.rooms.some(({ id }) => id === room)) game.go(room, at); else goTo(room); } }} /></> }) : []),
    ...(making ? one({ id: "room", title: t("Sala"), render: () => <><RoomPanel desk={making} view={view} setView={setWorkView} people={people} {...(table === "light" ? { only: LIGHTS } : {})} /></> }) : []),
    ...(making ? one({ id: "people", title: t("Personajes"), render: () => <><PeoplePanel desk={making} id={view.who} onId={(who) => setWorkView({ who })} /></> }) : []),
    ...(making ? one({ id: "items", title: t("Objetos"), render: () => <><ItemsPanel desk={making} id={view.item} onId={(item) => setWorkView({ item })} /></> }) : []),
    ...(making ? one({ id: "story", title: t("Historia"), render: () => <><StoryPanel desk={making} owner={view.story ?? view.thing} onOwner={(story) => setWorkView({ story })} /></> }) : []),
    ...(making && written ? one({ id: "check", title: t("Comprobar"), render: () => <><CheckPanel desk={making} written={written} edits={edits} /><EndingSection desk={making} edits={edits} /></> }) : []),
    ...(gameDesk ? one({ id: "layers", title: t("Capas"), render: () => <><LayersPanel {...gameDesk} /></> }) : []),
    ...(gameDesk ? one({ id: "content", title: t("Contenido"), render: () => <><ContentPanel {...gameDesk} path={view.path} onPath={(path) => setWorkView({ path })} /></> }) : []),
    ...(making ? one({ id: "dialogues", title: t("Diálogos"), render: () => <><DialoguesPanel desk={making} id={view.dialogue} onId={(dialogue) => setWorkView({ dialogue })} /></> }) : []),
    ...(gameDesk ? one({ id: "play", title: t("Reproducir"), render: () => <><PlayPanel {...gameDesk} /></> }) : []),
    { id: "perf", title: t("Rendimiento"), render: () => <><PerfPanel tell={(answer) => tell(answer)} /></> },
    { id: "view", title: t("Vista"), render: () => <>
      <label className="pce-studio-pick"><span>{t("Zoom")}</span><select aria-label={t("Zoom")} value={zoom} onPointerDown={measure} onFocus={measure} onChange={(e) => setWorkView({ zoom: Number(e.target.value) })}><option value={0}>{t("Ajustado")}</option>{[...new Set([...zooms, ...(zoom ? [zoom] : [])])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>× {n}</option>)}</select></label>
      {zoom > 0 && <p>{t("Arrastra el fondo, o con el botón central, para moverte.")}</p>}
      <Check label={t("Cuadrícula de píxeles")} value={grid} onChange={(on) => setWorkView({ grid: on })} />
      {LAYERS.map(([key, label]) => <Check key={key} label={t(label)} value={overrides[key] !== false} onChange={(on) => setStudioOverrides({ [key]: on })} />)}
      <Check label={t("Calidad baja, para ir ligero")} value={overrides.quality === "low"} onChange={(low) => setStudioOverrides({ quality: low ? "low" : null })} />
    </> },
    { id: "preview", title: t("Vista previa"), at: [-(arrangement.away.includes("right") ? 0 : arrangement.width.right) - 372, -310], render: () => <PreviewPanel chosen={chosenBody()} /> },
    { id: "help", title: t("Ayuda"), at: [-(arrangement.away.includes("right") ? 0 : arrangement.width.right) - 392, TOP + 12], render: () => <HelpPanel commands={commandsOf(desk)} menus={MENUS} run={order} t={t} spanish={locale.startsWith("es")} /> },
  ];
  /** Those of this table, in its own order. */
  const mine = Object.keys(PLACES).flatMap((id) => panels.filter((one) => one.id === id)); desk.panels = panels.filter(({ id }) => id !== "asset" || table === "all").map(({ id, title }) => ({ id, title, seen: PLACES[id] !== undefined && layout.seen({ id, spot: PLACES[id]! }, mine.find((one) => PLACES[one.id] === PLACES[id])!.id) }));
  useRoom(TOP, sidesOf(arrangement, mine.map((panel) => ({ ...panel, spot: PLACES[panel.id]! })), page), true);

  if (typeof document === "undefined") return null;
  return createPortal(<div className="pce-studio" data-page-cursor data-over={over || undefined} data-drop={t("Suéltalo aquí")}>
    <style>{STYLE}</style>
    <input ref={file} type="file" multiple hidden accept={ACCEPT} aria-label={t("Archivos de la pieza")} onChange={(e) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
    <input ref={(node) => { asking.current.input = node; if (node) node.oncancel = () => { asking.current.told?.(null); asking.current.told = null; }; }} type="file" hidden data-testid="studio-ask" aria-label={t("Archivo para el juego")} onChange={(e) => { asking.current.told?.(e.target.files?.length ? [...e.target.files] : null); asking.current.told = null; }} />
    <MenuBar menus={MENUS.filter(([id]) => !menus || menus.includes(id))} commands={commandsOf(desk).filter(({ id }) => table === "all" || !id.startsWith("windows.") || PLACES[id.slice(8)] !== undefined || !panels.some((one) => one.id === id.slice(8)))} run={order} onOpen={measure} t={t} status={said || [roomsOf(gameNow, game?.rooms ?? [], locale).find(({ id }) => id === sceneId)?.label ?? sceneId, piece?.name, Object.keys(edits).length ? `${t("Cambios")}: ${Object.keys(edits).length}` : "", zoom ? `× ${zoom}` : "", saved.opening ? t("Abriendo…") : saved.recovered ? t("Recuperado: sin guardar en el proyecto") : saved.project && saved.dirty ? t("Sin guardar") : ""].filter(Boolean).join(" · ")} />
    <TableBar table={table} rooms={gameNow ? roomsOf(gameNow, game?.rooms ?? [], locale) : []} room={sceneId} backgroundOf={(room) => madeOf(gameNow?.scenes[room], seeFile)} run={order} t={t} />
    {table === "draw" && <DrawTable stage={stage} easel={brushes} piece={piece} frame={view.frame} onFrame={(frame) => setWorkView({ frame })} room={roomsOf(gameNow, game?.rooms ?? [], locale).find(({ id }) => id === sceneId)?.label ?? sceneId} run={order} onMenu={openMenu} tell={tell} />}
    {finding && <Palette commands={commandsOf(desk)} menus={MENUS} run={order} onClose={closeFinding} t={t} />}
    {grid && <div ref={lines} className="pce-studio-grid" hidden />}
    {outlined && composing && <div ref={marks} className="pce-studio-marks" aria-hidden />}
    {view.space && table !== "draw" && gameNow?.scenes[sceneId] && <SpaceLayer stage={stage} state={state} now={gameNow} sceneId={sceneId} view={view} run={order} onMenu={openMenu} tell={tell} />}
    {!view.space && table !== "draw" && (view.room || view.aim) && !inPerspective() && gameNow?.scenes[sceneId] && <RoomLayer {...(table === "light" ? { only: LIGHTS } : {})} onDraw={(path) => order("draw.open", { path })} onStory={(path) => order("story.open", { path })} onMenu={openMenu} stage={stage} now={gameNow} sceneId={sceneId} view={view} zooms={zoomsNow} tell={tell} />}
    {composing && !view.space && !view.room && !view.aim && !inPerspective() && ((moving && here.length > 0) || zoom > 0) && <div className="pce-studio-hands" data-testid="studio-hands" onDoubleClick={(e) => { const at = roomPoint(e.clientX, e.clientY), found = at && under(at.x, at.y); if (found) order("draw.open", { id: found.id }); }} onContextMenu={handsMenu} onPointerDown={grab} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />}
    {composing && piece?.kind === "model" && picked.length === 1 && !piece.locked && !piece.hidden && !view.space && !view.room && !view.aim && !inPerspective() && <button ref={turner} type="button" className="pce-studio-turner" data-testid="studio-turner" aria-label={t("Girar")} title={t("Arrastra para girarlo; con Mayús, se inclina")} onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); turned.current = { piece, x: e.clientX, y: e.clientY, calm: true }; }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={(e) => { const by = e.key === "ArrowLeft" ? -15 : e.key === "ArrowRight" ? 15 : 0; if (by) { e.preventDefault(); order("edit.turn", { by }); } }}>↻</button>}
    {composing && piece && !piece.paper && picked.length === 1 && !piece.locked && !piece.hidden && !view.space && !view.room && !view.aim && !inPerspective() && <button ref={grower} type="button" className="pce-studio-grower" data-testid="studio-grower" aria-label={t("Cambiar el tamaño")} title={t("Arrastra arriba o abajo para cambiar su tamaño")} onPointerDown={(e) => { const at = roomPoint(0, 0), own = stage.boxes().find(({ id }) => id === piece.id); if (e.button !== 0 || !at || !own) return; e.currentTarget.setPointerCapture(e.pointerId); turned.current = { piece, x: e.clientX, y: e.clientY, high: Math.max(8, own.height * at.pixel) }; }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={(e) => { const by = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0; if (by) { e.preventDefault(); change({ height: Math.max(4, piece.height + by) }); } }} />}
    {menu && <ContextMenu t={t} asked={menu} commands={commandsOf(desk)} run={order} onClose={closeMenu} />}
    <Workspace store={layout} panels={mine.map(({ id, title, render, at }): Panel => ({ id, title, render, spot: PLACES[id]!, ...(at ? { at } : {}) }))} top={TOP} words={folding} />
  </div>, document.body);
}
