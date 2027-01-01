"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ACCEPT, FORMATS, DIRECTIONS, buildKit, describe, png, slug, toCanvas, extractPalette, DEFAULTS, LAYERS, MOTIONS, PALETTE_NAMES, PATTERNS, SHEETS, SIZES, STYLES, forModel, forPicture, paletteColors, parsePalette, withStyle, TRIMS, audit, encodeGif, enlarge, layOut, paintCell, paintSheet, goesOn, MOST_COLUMNS, MOST_ROWS, ROW_ORDERS, rowsOfWays, type Pictures, type PixelStudio, type Frame, type Job, type Layer, type Settings, type Audit, type Shot, type Trim, type Box, type RowOrder, type Bitmap } from "@pointclick-engine/engine-studio/pixel";
import type { EngineFrames } from "./EngineLight";
import { SAMPLES, SHEET_SAMPLES, type Sample } from "./samples";
import SheetView from "./SheetView";
import { FORMATS_OF_CANVAS, formatOf, heightIn, lookAt, type CanvasFormat } from "@pointclick-engine/engine-studio/pixel";
import { PartsPanel, SizePanel, ViewsPanel, type Body } from "./BigModel";
import { applyLayers, arrowMoves, BrushSettings, Chosen, countPainted, ContextMenu, createEasel, createLayout, beatAt, beatsOf, done, failed, frameChanged, helpCommands, HelpPanel, layerOf, Palette, layoutCommands, opensMenu, PIXEL_MENU, usePage, withGhosts, type Beat, type Entry, type FrameChange, type MenuAsked, type OpenMenu, type Timeline, frameCleared, fromText, LayerList, MenuBar, pixelCommands, pixelsOf, pressed, runCommand, SECTIONS, sidesOf, StepList, STYLE, toAseprite, ToolBar, toText, TOOLS, useBrush, useEasel, useLayout, useRoom, withLive, Workspace, wrongSettings, type Args, type Board, type Command, type Layers, type Paintable, type Panel, type Result, type TextPicture, type Tool } from "@pointclick-engine/engine-studio/panels";
import { useMediaQuery } from "@pointclick-engine/engine-renderer-r3f";
import OrbitViewer from "./OrbitViewer";
import { LAB_GESTURES, LAB_TOPICS } from "./help";
import { useHistory } from "./useHistory";
import { forgetWork, keepWork, openWork, packWork, readWork, type Work } from "./work";
import SceneStage from "./SceneStage";
import StagePanel from "./StagePanel";
import { drawingOf, useStage, type Playing } from "./useStage";
import { VIEW_FIELDS, VIEW_LIMITS, wrapAngle, type ChangeView } from "./view";
import styles from "./studio.module.css";

const EngineLight = dynamic(() => import("./EngineLight"), { ssr: false });
const EXPLORER = ["idle", "walk", "wave"], EXPLORER_NAMES: Record<string, string> = { idle: "En reposo", walk: "Caminar", wave: "Saludar", static: "Pose estática" };
const clipName = (clip: string) => EXPLORER_NAMES[clip] ?? clip.slice(clip.indexOf(":") + 1);
/** The first name that fits, trying the best word first. */
const named = (names: readonly string[], ...words: RegExp[]) => words.map((w) => names.find((n) => w.test(clipName(n)))).find(Boolean);
/** Triangles from which moving the camera draws it rougher, until it stops. */
const HEAVY = 300_000;
/** Every model starts as big as the view, on the floor. */
const AS_IT_COMES = { sizing: "fit", leanX: 0, leanZ: 0, originX: 0, originY: 0, originZ: 0, cutNear: 0, cutFar: 0 } as const satisfies Partial<Settings>;
const BAR = 32, table = createLayout("pixel-lab");
const MENUS = [["file", "Archivo"], ["edit", "Edición"], ["tools", "Herramientas"], ["styles", "Estilos"], ["view", "Vista"], ["export", "Exportar"], ["windows", "Ventanas"], ["help", "Ayuda"]] as const;
const WORDS = { fold: "Plegar", unfold: "Abrir", close: "Cerrar", loose: "Soltar como ventana", dock: "Volver a su sitio", side: "Paneles", size: "Arrastra para cambiar el tamaño; dos clics, el de siempre" };
/** The layers that show what is painted. */
const PAINTED: readonly Layer[] = ["final", "albedo"], UNPAINTED: Layers = [];
/** What has been done by hand: the painted layers, and the order of the frames. */
interface Art { layers: Layers; timeline?: Timeline }
const NO_ART: Art = { layers: UNPAINTED };
const RESTING = [/idle|repos/i, /^stand|rest|breath|survey/i], WALKING = [/^walk(ing)?$|andar|camin/i, /walk/i, /run|corr/i];

/** As many times as each one lasts. */
const held = (shots: readonly Shot[], beats: readonly Beat[]): Shot[] => shots.flatMap((shot, i) => Array.from({ length: beats[i]?.hold ?? 1 }, () => shot)).map((shot, index) => ({ ...shot, index }));

function save(data: Blob | Uint8Array, name: string, type = "application/octet-stream") {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data as BlobPart], { type })), anchor = document.createElement("a");
  anchor.href = url; anchor.download = name; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 20000);
}

type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type FlagKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

export default function PixelCharacterLab() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS), [ready, setReady] = useState(false), [playing, setPlaying] = useState(false), [busy, setBusy] = useState(false);
  /** Where each frame is in the strip, in pixels of the page. */
  const [film, setFilm] = useState<{ left: number; top: number; width: number; height: number }[]>([]), filmRow = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState(0), [revision, setRevision] = useState(0), [flat, setFlat] = useState(false), [counts, setCounts] = useState<Record<string, number>>({}), [sheetCuts, setSheetCuts] = useState<{ picture: Bitmap; rows: Box[][] } | null>(null), [canCut, setCanCut] = useState(false), [ways, setWays] = useState<{ order: RowOrder; first: number; still: number }>({ order: "south west east north", first: 0, still: 0 }), [clips, setClips] = useState<string[]>(EXPLORER), [source, setSource] = useState<{ name: string; credit?: string; note?: string }>({ name: "Explorador", note: "modelo de prueba" });
  const [status, setStatus] = useState("Preparando el taller…"), [paletteDraft, setPaletteDraft] = useState(DEFAULTS.customPalette.join(" ")), [paletteError, setPaletteError] = useState("");
  const [layer, setLayer] = useState<Layer>("final"), [beside, setBeside] = useState<"model" | "engine">("model"), [engine, setEngine] = useState<EngineFrames | null>(null), [measure, setMeasure] = useState<Audit | null>(null), [cycleReady, setCycleReady] = useState(0);
  const [directions, setDirections] = useState<1 | 4 | 8>(1), [chosen, setChosen] = useState<string[]>([]), [trim, setTrim] = useState<Trim>("set"), [scale, setScale] = useState(1);
  const [layers, setLayers] = useState<Layer[]>(["final", "albedo", "normal", "emissive", "depth", "material"]), [roles, setRoles] = useState({ rest: "idle", walk: "walk" }), [kind, setKind] = useState<"object" | "character">("object"), [lit, setLit] = useState(false), [dropping, setDropping] = useState(false);
  /** What the model measures; `null`, there is none of its own. */
  const [body, setBody] = useState<(Body & { triangles: number }) | null>(null), heavy = (body?.triangles ?? 0) > HEAVY;
  const studio = useRef<PixelStudio | null>(null), cycle = useRef<Frame[]>([]), current = useRef(0), mounted = useRef(false), taken = useRef(""), /** The canvas a small drawing was given, which is not for the next one. */ given = useRef(0);
  const stageTool = useStage(setStatus), { on: staged, setLive, reopen } = stageTool, [played, setPlayed] = useState<Playing | null>(null);
  const model = useRef<HTMLCanvasElement>(null), pixel = useRef<HTMLCanvasElement>(null), strip = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null);

  // ── What is painted by hand, over what the model draws ──
  const narrow = useMediaQuery("(max-width: 900px)"), arrangement = useLayout(table), page = usePage(), [art, setArt] = useState<Art>(NO_ART), { layers: paint, timeline } = art, [tool, setTool] = useState<Tool>("look"), [paper, setPaper] = useState<Pick<Paintable, "width" | "height" | "foot"> | null>(null), [brushSize, setBrushSize] = useState(1), [alone, setAlone] = useState(false), said = useRef(""), stroke = useRef(""), /** What is painted now, also before it is drawn. */ paintNow = useRef(paint), artNow = useRef(art);
  const wear = useCallback((next: Art, name = "") => { stroke.current = name; artNow.current = next; paintNow.current = next.layers; setArt(next); }, []), setPaint = useCallback((layers: Layers, name = "") => wear(layers === UNPAINTED ? NO_ART : { ...artNow.current, layers }, name), [wear]), history = useHistory(settings, setSettings, art, wear, stroke);
  /** The frames as they are seen: some can be repeated, last longer or go in another order. */
  const beats = useMemo(() => beatsOf({ settings, timeline }), [settings, timeline]), count = beats.length, [ghosts, setGhosts] = useState(false), [menu, setMenu] = useState<MenuAsked | null>(null), closeMenu = useCallback(() => setMenu(null), []), /** What the model came in. */ opened = useRef<readonly File[]>([]), [kept, setKept] = useState(false);
  const openMenu: OpenMenu = (e, title, entries) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, title, entries }); };
  const board = useRef<(index: number) => Board | null>(() => null), [easel] = useState(() => createEasel<number>((index) => board.current(index))), { colour: colour_, selection, layer: wanted, mirror } = useEasel(easel), relief = Boolean(layerOf(paint, wanted)?.relief), showsPaint = useCallback((which: Layer) => (relief ? which === "normal" : PAINTED.includes(which)), [relief]);
  useEffect(() => { said.current = status; }, [status]);
  /** The frames as the model draws them: painting does not draw them again. They are those of these settings and of this model. */
  const bare = useRef<{ settings: Settings; revision: number; frames: Map<number, Frame> } | null>(null);
  /** How it is seen: what is painted belongs to it. */
  const seenOf = useCallback((s: Settings, angle = s.angle) => ({ kind: flat ? ("picture" as const) : ("model" as const), height: 0, angle: ((angle % 360) + 360) % 360, settings: s, timeline, frame: [s.size, s.height, s.span, s.targetX, s.targetY, s.targetZ, s.sizing, s.tallUnits].join(" ") }), [flat, timeline]);
  /** Any frame, with what is painted on it. */
  const drawnWith = useCallback((tool: PixelStudio, index: number, s: Settings, angle = s.angle, previous?: Frame): Frame => { return applyLayers(tool.frame(beatAt({ settings: s, timeline }, index).of, s, angle, previous), tool.foot(s), paint, seenOf(s, angle), index); }, [paint, seenOf, timeline]);
  /** One of those that are seen, from those already drawn, before anybody paints on it. */
  const bareFrame = useCallback((index: number, previous?: Frame): Frame | null => {
    const tool = studio.current; if (!tool) return null; if (bare.current?.settings !== settings || bare.current.revision !== revision) bare.current = { settings, revision, frames: new Map() };
    const { frames } = bare.current; let frame = frames.get(index); if (!frame) { frame = tool.frame(index, settings, settings.angle, previous); frames.set(index, frame); } return frame;
  }, [settings, revision]);
  const finished = useCallback((index: number, previous?: Frame): Frame | null => { const frame = bareFrame(beats[index]?.of ?? index, previous); return frame && applyLayers(frame, studio.current!.foot(settings), paint, seenOf(settings), index); }, [bareFrame, settings, paint, seenOf, beats]);
  const redrawn = useRef(() => {});
  const visible = frame % count, brush = useBrush({ easel, target: visible, tool, onTool: setTool, size: brushSize, redraw: () => redrawn.current(), eager: false, tell: (answer) => void Promise.resolve(answer).then((made) => { if (!made.ok) setStatus(made.error.message); }) }), brushed = useRef(brush);
  useEffect(() => {
    brushed.current = brush;
    board.current = (index) => { const one = Number.isInteger(index) && index >= 0 && index < count ? finished(index) : null; return one && studio.current ? { id: "drawing", piece: seenOf(settings), index, layers: paintNow.current, picture: { width: one.width, height: one.height, data: one[relief ? "normal" : layer === "albedo" ? "albedo" : "final"], foot: studio.current.foot(settings) }, put: (layers, name) => { setPaint(layers, name); return done(null); } } : null; };
  });
  const pickTool = (next: Tool) => { setTool(next); if (next !== "look") { setPlaying(false); if (!showsPaint(layer)) setLayer(relief ? "normal" : "final"); } };
  // What is painted is what is seen.
  const painting = tool !== "look", reliefNow = useRef(relief); useEffect(() => { if (reliefNow.current === relief) return; reliefNow.current = relief; if (painting) setLayer(relief ? "normal" : "final"); }, [relief, painting]);

  const patch = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => { const format = key === "size" ? formatOf(s) : null, next = { ...s, [key]: value, ...(format ? { height: heightIn(format, value as number) } : {}) }; return flat && key === "size" && studio.current ? { ...next, ...studio.current.fit(next, [next.angle]) } : next; });
  const changeView: ChangeView = useCallback((update) => setSettings((s) => ({ ...s, ...update(s) })), []);
  /** Two clicks on the model: that place goes to the middle. */
  const centre = (x: number, y: number) => { const at = studio.current?.pick(current.current % settings.frames, settings, x, y); if (at) setSettings((s) => ({ ...s, ...lookAt(s, at) })); };
  const reshape = (measures: { size: number; height: number }) => setSettings((s) => { const next = { ...s, ...measures }; return studio.current ? { ...next, ...studio.current.fit(next, DIRECTIONS[flat ? 1 : directions].map((d) => next.angle + d.angle)) } : next; });
  const colours = paletteColors(settings);

  useEffect(() => {
    let active = true; mounted.current = true;
    import("@pointclick-engine/engine-studio/pixel/studio").then(({ PixelStudio: Studio }) => {
      if (!active) return;
      studio.current = new Studio(); const fitted = studio.current.fit(DEFAULTS, [0]); setSettings((s) => ({ ...s, ...fitted })); setReady(true); setStatus("Listo. Abre un modelo o una imagen, arrástralos aquí o prueba uno de los incluidos.");
      setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }).catch(() => { if (active) setStatus("No se pudo iniciar WebGL. Activa la aceleración gráfica y recarga la página."); });
    return () => { active = false; mounted.current = false; studio.current?.dispose(); studio.current = null; };
  }, []);

  /** Shows a frame with whole screen pixels for each of its own, also on screens of high density. */
  const show = useCallback((f: Frame, which: Layer) => {
    const canvas = pixel.current; if (!canvas) return;
    const ratio = window.devicePixelRatio || 1, box = stage.current, wide = (box?.clientWidth ?? 420) - 34, high = box && box.closest("main")?.dataset.narrow === undefined ? box.clientHeight - 34 : 560, zoom = Math.max(1, Math.floor(Math.min((wide * ratio) / f.width, (high * ratio) / f.height)));
    canvas.width = f.width; canvas.height = f.height; canvas.style.width = `${f.width * zoom / ratio}px`; canvas.style.height = `${f.height * zoom / ratio}px`; canvas.dataset.zoom = String(zoom);
    canvas.getContext("2d")!.putImageData(new ImageData(f[which].slice() as Uint8ClampedArray<ArrayBuffer>, f.width, f.height), 0, 0);
  }, []);

  const played_ = useRef(playing); useEffect(() => { played_.current = playing; if (!playing) redrawn.current(); }, [playing]);
  const draw = useCallback((index: number) => {
    if (!studio.current) return;
    if (model.current) studio.current.preview(model.current, beats[index]?.of ?? index, settings);
    const one = cycle.current[index] ?? (heavy ? studio.current.frame(beats[index]?.of ?? index, { ...settings, samples: 1, castShadows: false }) : finished(index)); if (!one) return;
    const foot = studio.current.foot(settings); setPaper((had) => (had && had.width === one.width && had.height === one.height && had.foot.x === foot.x && had.foot.y === foot.y ? had : { width: one.width, height: one.height, foot }));
    const live = brushed.current.live(); const seen = live && showsPaint(layer) ? { ...one, [layer]: withLive({ width: one.width, height: one.height, data: one[layer], foot }, live) } : one;
    if (!ghosts || played_.current || count < 2) { show(seen, layer); return; }
    const near = (far: number): Paintable | null => { const other = finished((index + far + count) % count); return other && { width: other.width, height: other.height, foot, data: other[layer] }; }, data = seen[layer].slice(); withGhosts({ width: one.width, height: one.height, foot, data }, near(-1), near(1)); show({ ...seen, [layer]: data }, layer);
  }, [settings, layer, show, heavy, finished, beats, count, ghosts, showsPaint]);
  useEffect(() => { redrawn.current = () => draw(current.current % count); }, [draw, count]);
  // As big as there is room for it, in whole pixels.
  useEffect(() => { const box = stage.current; if (!box) return; const watch = new ResizeObserver(() => redrawn.current()); watch.observe(box); return () => watch.disconnect(); }, []);

  // The frame in sight, at once; the whole cycle, a little at a time once the hand rests. What is played is what is saved.
  useEffect(() => {
    if (!ready || busy) return;
    cycle.current = []; draw(current.current % count); let cancelled = false; const done: Frame[] = [];
    const next = () => {
      if (cancelled || !studio.current) return;
      const until = performance.now() + 24; while (done.length < count && performance.now() < until) done.push(finished(done.length, done.at(-1))!);
      if (done.length < count) { timer = window.setTimeout(next); return; }
      cycle.current = done; if (heavy) show(done[current.current % done.length]!, layer); const shots: Shot[] = done.map((f, index) => ({ frame: f, clip: settings.clip, direction: "front", index })), sheet = layOut(shots, trim, studio.current.foot(settings));
      if (strip.current) { const picture = toCanvas(paintSheet(sheet, layer)), up = Math.max(1, Math.floor(96 / Math.max(1, sheet.height))); strip.current.width = picture.width; strip.current.height = picture.height; strip.current.style.width = `${picture.width * up}px`; setFilm(sheet.cells.map(({ at }) => ({ left: at.x * up, top: at.y * up, width: at.width * up, height: at.height * up }))); strip.current.getContext("2d")!.drawImage(picture, 0, 0); }
      setMeasure(audit(sheet, trim, scale));
      const timedShots = held(shots, beats); if (staged) setLive(drawingOf(timedShots, studio.current.foot(settings), settings.fps), source.name, source.credit);
      if (beside === "engine") { const cells = layOut(timedShots, "pivot", studio.current.foot(settings)).cells; setEngine({ width: cells[0]!.cut.width, height: cells[0]!.cut.height, fps: settings.fps, frames: cells.map((c) => toCanvas(paintCell(c, "albedo")).toDataURL()), normals: cells.map((c) => toCanvas(paintCell(c, "normal")).toDataURL()) }); }
      setCycleReady((n) => n + 1);
    };
    let timer = window.setTimeout(next, 180); return () => { cancelled = true; window.clearTimeout(timer); };
  }, [ready, busy, settings, revision, draw, finished, show, heavy, layer, trim, scale, beside, staged, setLive, source, beats, count]);

  useEffect(() => {
    if (!ready || !playing || busy) return;
    let request = 0, last = 0, times = 0;
    const tick = (now: number) => {
      if (!document.hidden && now - last >= 1000 / settings.fps - 2) { last = now; if (++times < (beats[current.current]?.hold ?? 1)) { request = requestAnimationFrame(tick); return; } times = 0; current.current = (current.current + 1) % count; draw(current.current); setFrame(current.current); }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick); return () => cancelAnimationFrame(request);
  }, [ready, playing, busy, settings.fps, count, beats, draw]);

  // The one that has been chosen is always in sight in the strip.
  useEffect(() => { const row = filmRow.current, cell = film[frame % count]; if (playing || !row || !cell) return; if (cell.left < row.scrollLeft || cell.left + cell.width > row.scrollLeft + row.clientWidth) row.scrollLeft = cell.left - (row.clientWidth - cell.width) / 2; }, [frame, film, playing, count]);
  /** One of the sprites of a sheet: still, in its animation. Seeing them all in a row, it stays so. */
  const pickSprite = (row: number, column: number) => {
    const whole = clips.length > 1 && settings.clip === clips.at(-1), clip = whole ? settings.clip : clips[row] ?? settings.clip, before = sheetCuts?.rows.slice(0, row).reduce((n, one) => n + one.length, 0) ?? 0, many = counts[clip] ?? settings.frames, index = Math.min(many - 1, whole || !clips[row] ? before + column : column);
    setPlaying(false); current.current = index; setFrame(index); if (clip !== settings.clip || settings.frames !== many) setSettings((s) => ({ ...s, clip, frames: many })); else draw(index);
  };
  const seek = (index: number) => { const next = ((index % count) + count) % count; setPlaying(false); current.current = next; setFrame(next); draw(next); };

  /** What is done with a frame: it is repeated, moved, taken away or kept for longer. */
  const changeFrame = (index: number, what: FrameChange): Result<{ frame: number; frames: number }> => {
    const made = frameChanged(seenOf(settings), paintNow.current.length ? paintNow.current : undefined, index, what); if (!made.ok) return made; const { timeline: order, paint: layers, frame: at, frames } = made.value;
    setPlaying(false); wear({ layers: layers ?? UNPAINTED, ...(order ? { timeline: order } : {}) }, "hold" in what ? `hold ${index}` : ""); current.current = at; setFrame(at); return done({ frame: at, frames });
  };

  /** Frames the model without cutting it in any direction that is going to be saved. */
  const fit = (base = settings, count = directions) => { if (studio.current) { const s = studio.current; setSettings((now) => ({ ...now, ...s.fit(base, DIRECTIONS[count].map((d) => base.angle + d.angle)) })); } };

  /** Another size, another way up or another origin. */
  function resize(change: Partial<Settings>, refit: boolean) {
    const tool = studio.current; if (!tool) return; const next = { ...settings, ...change }; if (refit) Object.assign(next, tool.fit(next, DIRECTIONS[directions].map((d) => next.angle + d.angle)));
    setBody((b) => b && { ...b, ...tool.measure(next) }); setSettings(next);
  }

  async function load(files: readonly File[], sample?: Sample) {
    if (!files.length || !studio.current) return;
    setBusy(true); setPlaying(false); setStatus(`Abriendo ${files[0]!.name}…`); await new Promise((r) => setTimeout(r, 30));
    try {
      const before_ = sample ? null : await openWork(files); if (before_) { await goOn(before_.work, before_.files); return; }
      if (await reopen(files)) return;
      const model = await studio.current.load(files); if (!mounted.current || !model) return; opened.current = files; setKept(true);
      if (model.pictures) { showPicture(Object.assign(model.pictures, { rows: sample?.rows }), sample); return; }
      const names = model.clips.length ? model.clips : ["static"], first = names.find((c) => clipName(c) === sample?.clip) ?? named(names, ...WALKING) ?? names[0]!, animated = model.clips.length > 0;
      const before = flat ? forModel(settings) : settings, base: Settings = { ...before, ...AS_IT_COMES, elevation: sample ? DEFAULTS.elevation : before.elevation, angle: 0, motion: "none", clip: first, frames: animated ? 12 : 1, ...sample?.settings }; if (base.motion !== "none" && base.frames === 1) base.frames = 12;
      const next = { ...base, ...studio.current.fit(base, DIRECTIONS[animated ? directions : 1].map((d) => base.angle + d.angle)) };
      // Its own colours to begin with, unless a palette has been chosen on purpose.
      if ([DEFAULTS.palette, "custom"].includes(next.palette)) { next.palette = "custom"; next.customPalette = ownPalette(16, next); }
      setFlat(false); setClips(names); setChosen([]); setRoles({ rest: named(names, ...RESTING) ?? first, walk: named(names, ...WALKING) ?? first }); setKind(animated && directions >= 4 ? "character" : "object");
      setBody({ ...studio.current.measure(next), triangles: model.triangles }); setSettings(next); setSource({ name: sample?.name ?? model.name, credit: model.credit, note: `${model.triangles.toLocaleString("es")} triángulos` }); current.current = 0; setFrame(0); setRevision((n) => n + 1); setPaint(UNPAINTED); easel.none(); history.clear(); setPlaying(next.frames > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setStatus(animated ? `${model.clips.length} ${model.clips.length === 1 ? "animación disponible" : "animaciones disponibles"}. Encuadrado para que no se corte nada.` : "Modelo cargado, sin animaciones propias. En «Movimiento» puedes hacer que gire, se meza o bote.");
    } catch (error) { if (mounted.current) setStatus(error instanceof Error ? error.message : "No se pudo abrir el archivo."); }
    finally { if (mounted.current) setBusy(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  /** As it was left: what was opened, its settings, what was painted and the order of its frames. */
  async function goOn(work: Work, files: readonly File[]) {
    const tool = studio.current; if (!tool) return; if (files.length) { const model = await tool.load(files); if (!mounted.current || !model) return; opened.current = files; const names = model.clips.length ? model.clips : ["static"]; if (model.pictures) { setBody(null); setCanCut(Boolean(model.pictures.whole)); setDirections(1); setKind("object"); } else { setBody({ ...tool.measure(work.settings), triangles: model.triangles }); setClips(names); setRoles({ rest: named(names, ...RESTING) ?? names[0]!, walk: named(names, ...WALKING) ?? names[0]! }); } } else { tool.reset(); opened.current = []; setBody(null); setClips(EXPLORER); setRoles({ rest: "idle", walk: "walk" }); }
    if (work.flat) { const list = tool.animations(work.settings); setClips(list.map((one) => one.id)); setCounts(Object.fromEntries(list.map((one) => [one.id, one.count]))); setSheetCuts(tool.cuts(work.settings)); }
    setFlat(work.flat); setChosen([]); setSettings({ ...DEFAULTS, ...work.settings }); setPaletteDraft(work.settings.customPalette.join(" ")); setSource({ name: work.name, credit: work.credit, note: work.note }); current.current = 0; setFrame(0); setRevision((n) => n + 1); easel.none(); history.clear(); wear({ layers: work.layers.length ? work.layers : UNPAINTED, ...(work.timeline ? { timeline: work.timeline } : {}) }); setPlaying(false); setKept(true);
    setStatus(`«${work.name}», como lo dejaste. Para empezar de nuevo: Archivo › Volver al Explorador.`);
  }
  const workNow = (): Work => ({ version: 1, name: source.name, ...(source.credit ? { credit: source.credit } : {}), ...(source.note ? { note: source.note } : {}), flat, settings, layers: paint, ...(timeline ? { timeline } : {}) });

  /** A picture, or an animation made of several, takes the place of the model. */
  function showPicture({ name, frames, whole, fps, size, plain, vivid, enlarged, clips: tags, aseprite }: Pictures, sample?: Sample) {
    const tool = studio.current!, count = frames.length, before = { ...(flat ? settings : forModel(settings)), angle: 0, elevation: 0, stretch: 100, twist: 0, motion: "none" as const, clip: "static", frames: count, ...(count > 1 ? { fps: Math.min(24, Math.max(2, Math.round(fps))) } : {}), cutout: plain, cutoutInside: vivid, sheet: "none" as const, size: settings.size === given.current ? DEFAULTS.size : settings.size };
    const cutting = tool.detect(before), sheet = cutting.sheet !== "none", { next, list } = arrange({ ...before, ...cutting, ...(sheet ? { fps: 10 } : {}), ...sample?.settings }, true, sample?.clip);
    if (aseprite) next.palette = "render"; else if ([DEFAULTS.palette, "custom"].includes(next.palette)) { next.palette = "custom"; next.customPalette = ownPalette(16, next, true, list.map((a) => a.id)); }
    setBody(null); setFlat(true); setCanCut(Boolean(whole)); setDirections(1); setKind("object"); setWays((w) => ({ ...w, first: 0, still: 0 }));
    setSettings(next); setSource({ name: sample?.name ?? name, note: `${size[0]} × ${size[1]} px${count > 1 ? ` · ${count} fotogramas` : ""}${enlarged ? ` · estaba ampliada × ${enlarged[0]}` : ""}` }); current.current = 0; setFrame(0); setRevision((n) => n + 1); setPaint(UNPAINTED); easel.none(); history.clear(); setPlaying(next.frames > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setStatus(aseprite ? `Archivo de Aseprite abierto, con sus colores${tags ? ` y ${list.length === 1 ? "su animación" : `${list.length} animaciones`}` : ""}.${aseprite.left.length ? ` No se han podido leer estas capas de mosaicos: ${aseprite.left.join(", ")}.` : ""}` : sheet ? `Hoja de sprites: ${describeCuts(list)}. Si no está bien cortada, corrígela en «Imagen».` : plain ? "Imagen abierta. Tenía un fondo liso y se lo he quitado: puedes recuperarlo en «Imagen»." : count > 1 ? `Animación abierta, con ${count} fotogramas.` : "Imagen abierta. Sube el «Lienzo» para tener más detalle, o quítale el fondo en «Imagen».");
  }

  const describeCuts = (list: { id: string; count: number }[]) => list.length > 1 ? `${list.length - 1} filas y ${list.at(-1)!.count} fotogramas` : `${list[0]!.count} fotogramas`;

  /** Cuts the picture as the settings say, and leaves its animations ready to be chosen. */
  function arrange(wanted: Settings, fresh = false, clip?: string) {
    const tool = studio.current!, list = tool.animations(wanted), found = tool.cuts(wanted), same = !fresh && list.find((a) => a.id === wanted.clip && a.count === counts[a.id]);
    // A last row that is not full is the end of a single animation, not another one.
    const first = same || list.find((a) => clipName(a.id) === clip) || (found && goesOn(found.rows) ? list.at(-1)! : list[0]!), longest = tool.native(wanted), opaque = tool.opaque(wanted), small = longest + (opaque ? 0 : 2) <= DEFAULTS.size;
    const base = forPicture({ ...wanted, clip: first.id, frames: same ? wanted.frames : first.count }, opaque);
    // What already is pixel art is respected: its own size, and no cleaning or line that it did not ask for.
    if (small && fresh) { base.size = SIZES.find((n) => n >= longest + (opaque ? 0 : 2))!; Object.assign(base, { outline: "none", orphans: false, islands: 0 }); given.current = base.size; }
    if (!same) { setClips(list.map((a) => a.id)); setChosen([]); setRoles({ rest: first.id, walk: first.id }); current.current = 0; setFrame(0); }
    setCounts(Object.fromEntries(list.map((a) => [a.id, a.count]))); setSheetCuts(found); if (list.length < 5) setKind("object");
    return { next: { ...base, ...tool.fit(base, [base.angle]) }, list };
  }

  function cutSheet(change: Partial<Settings>) {
    if (!studio.current) return; const { next, list } = arrange({ ...settings, ...change }); setSettings(next); setPlaying(next.frames > 1);
    setStatus(next.sheet === "none" ? "La imagen se usa entera." : `Cortada: ${describeCuts(list)}.`);
  }
  function detectCuts() { const found = studio.current?.detect(settings); if (!found) return; if (found.sheet === "none") setStatus("No veo varios fotogramas separados. Prueba a quitar el fondo, o di cuántas columnas y filas tiene."); else cutSheet(found); }

  /** With or without its background, the drawing takes the whole canvas. */
  function cutOut(cutout: boolean) {
    const tool = studio.current; if (!tool) return; const before = { ...settings, cutout, outline: cutout ? DEFAULTS.outline : settings.outline }, { next } = arrange(before);
    // Its own colours are others now. A palette chosen by hand is left alone.
    if (next.palette === "custom" && next.customPalette.join() === taken.current) next.customPalette = ownPalette(next.customPalette.length > 16 ? 32 : 16, next);
    setSettings(next);
  }

  async function openSample(sample: Sample) {
    setStatus(`Abriendo ${sample.name}…`);
    try { const response = await fetch(sample.file); if (!response.ok) throw new Error(); await load([new File([await response.blob()], sample.file.split("/").pop()!)], sample); } catch { if (mounted.current) setStatus("No se pudo descargar la prueba. Recarga la página y vuelve a intentarlo."); }
  }

  function resetModel() {
    if (!studio.current) return; studio.current.reset(); opened.current = []; setKept(false); void forgetWork(); setBody(null); setFlat(false); const base: Settings = { ...(flat ? forModel(settings) : settings), ...AS_IT_COMES, clip: "walk", frames: 12, motion: "none", angle: 0 };
    setClips(EXPLORER); setChosen([]); setRoles({ rest: "idle", walk: "walk" }); setSource({ name: "Explorador", note: "modelo de prueba" }); setSettings({ ...base, ...studio.current.fit(base, DIRECTIONS[directions].map((d) => d.angle)) });
    current.current = 0; setFrame(0); setRevision((n) => n + 1); setPaint(UNPAINTED); easel.none(); history.clear(); setStatus("Explorador recuperado. Tus ajustes de dibujo se conservan.");
  }

  function applyPalette() {
    try { const list = parsePalette(paletteDraft); setSettings((s) => ({ ...s, palette: "custom", customPalette: list })); setPaletteDraft(list.join(" ")); setPaletteError(""); } catch (error) { setPaletteError(error instanceof Error ? error.message : "Revisa los colores HEX."); }
  }
  const editPalette = () => { const list = [...colours]; setSettings((s) => ({ ...s, palette: "custom", customPalette: list })); setPaletteDraft(list.join(" ")); setPaletteError(""); };

  /** The colours that best tell this model, looked for in several moments and from every side. */
  function ownPalette(size: number, base = settings, card = flat, names: readonly string[] = clips) {
    if (!studio.current) return base.customPalette;
    const free: Settings = { ...base, palette: "render", outline: "none", innerLines: 0, dither: false, orphans: false }, pictures: Uint8ClampedArray[] = [];
    for (const { angle } of DIRECTIONS[card ? 1 : 4]) for (const i of [0, Math.floor(base.frames / 3), Math.floor(base.frames * 2 / 3)]) pictures.push(studio.current.frame(i, free, base.angle + angle).final.slice());
    // The colours have to do for every animation of a sheet, not just for the one in sight.
    if (card) for (const clip of names.slice(0, 12)) for (const i of [0, 1]) pictures.push(studio.current.frame(i, { ...free, clip, frames: 2 }, base.angle).final.slice());
    const list = extractPalette(pictures, size); taken.current = list.join(); setPaletteDraft(list.join(" ")); setPaletteError(""); return list;
  }

  const chooseStyle = (id: string) => {
    const style = STYLES.find((s) => s.id === id)!, styled = withStyle(settings, style.settings), next = flat ? forPicture(styled, studio.current?.opaque(styled) ?? false) : styled;
    if (flat && studio.current) { const { current: tool } = studio, room = tool.native(next) + 2; if (room <= next.size) { next.size = SIZES.find((n) => n >= room)!; next.orphans = false; } Object.assign(next, tool.fit(next, [next.angle])); }
    if (style.own) { next.palette = "custom"; next.customPalette = ownPalette(style.own, next); }
    setSettings(next); setStatus(`${style.name}: ${style.hint.toLowerCase()}.`);
  };

  // A picture can be pasted too.
  const opener = useRef(load); useEffect(() => { opener.current = load; });
  useEffect(() => { const paste = (e: ClipboardEvent) => { const files = [...e.clipboardData?.files ?? []]; if (files.length) { e.preventDefault(); void opener.current(files); } }; window.addEventListener("paste", paste); return () => window.removeEventListener("paste", paste); }, []);

  /** With a sheet, a character is four of its rows. The last animation is all of them together: it does not count. */
  const rowCount = flat && settings.sheet !== "none" ? clips.length - 1 : 0, walker = flat && kind === "character" && rowCount >= 4;
  const walkerRows = walker ? rowsOfWays(ways.order, Math.min(ways.first, rowCount - 4)).map(({ way, row }) => ({ way, clip: clips[row]! })) : [], steps = walker ? counts[walkerRows.find(({ way }) => way === "south")!.clip] ?? 1 : 0;
  const exported = useMemo(() => kind === "character" ? [...new Set([roles.rest, roles.walk, ...chosen])] : chosen.length ? chosen : [settings.clip], [kind, roles, chosen, settings.clip]);
  /** Each row of a sheet has its own number of frames; the animation in sight, those chosen. */
  const framesOf = (clip: string) => clip !== settings.clip && flat ? counts[clip] ?? settings.frames : settings.frames, beatsFor = (clip: string) => beatsOf({ settings: { ...settings, clip, frames: framesOf(clip) }, timeline });
  const total = walker ? (steps + 1) * 4 : exported.reduce((n, clip) => n + beatsFor(clip).reduce((sum, { hold }) => sum + hold, 0), 0) * directions;

  async function exportAs(what: "frame" | "sheet" | "json" | "gif" | "kit") {
    const tool = studio.current; if (!tool) return;
    setBusy(true); setPlaying(false); setStatus("Dibujando los fotogramas…"); await new Promise((r) => setTimeout(r, 40));
    try {
      const id = slug(source.name), list = DIRECTIONS[directions];
      if (what === "frame") { const index = current.current % count, one = cycle.current[index] ?? drawnWith(tool, index, settings); save(await png(enlarge(paintCell(layOut([{ frame: one, clip: settings.clip, direction: "front", index }], "frame", tool.foot(settings)).cells[0]!, layer), scale)), `${id}.png`, "image/png"); }
      else {
        const shots: Shot[] = [], asWalker = walker && what === "kit";
        if (asWalker) for (const { way, clip } of walkerRows) {
          let previous: Frame | undefined; const one = { ...settings, clip, frames: steps };
          for (let index = 0; index < steps; index++) { previous = drawnWith(tool, index, one, settings.angle, previous); shots.push({ frame: previous, clip: "walk", direction: way, index }); }
          shots.push({ frame: drawnWith(tool, Math.min(ways.still, steps - 1), one), clip: "rest", direction: way, index: 0 });
        }
        else for (const clip of what === "gif" ? [settings.clip] : exported) for (const direction of what === "gif" ? [list[0]!] : list) {
          let previous: Frame | undefined;
          const order_ = beatsFor(clip); let at = 0;
          for (let index = 0; index < order_.length; index++) { previous = drawnWith(tool, index, { ...settings, clip, frames: framesOf(clip) }, settings.angle + direction.angle, previous); /* One that lasts longer is there as many times: it is played right anywhere. */ for (let n = 0; n < order_[index]!.hold; n++) shots.push({ frame: previous, clip, direction: direction.id, index: at++ }); if (shots.length % 8 === 0) { setStatus(`Dibujando ${shots.length} de ${total}…`); await new Promise((r) => setTimeout(r)); if (!mounted.current) return; } }
        }
        const cut: Trim = what === "gif" ? "set" : kind === "character" && what === "kit" ? "pivot" : trim, sheet = layOut(shots, cut, tool.foot(settings)), job: Job = { sheet, settings, trim: cut, scale, name: source.name, credit: source.credit, directions: (asWalker ? DIRECTIONS[4] : list).map((d) => ({ id: d.id, angle: (settings.angle + d.angle) % 360 })) };
        if (sheet.width * scale > 16384 || sheet.height * scale > 16384) throw new Error("La hoja pasaría de 16.384 píxeles de lado. Baja el aumento, los fotogramas o los movimientos.");
        setMeasure(audit(sheet, cut, scale));
        if (what === "sheet") save(await png(enlarge(paintSheet(sheet, layer), scale)), `${id}${layer === "final" ? "" : `-${layer}`}.png`, "image/png");
        else if (what === "json") save(new Blob([JSON.stringify(describe(job, { final: `${id}.png` }), null, 2)], { type: "application/json" }), `${id}.json`);
        else if (what === "gif") { const gif = encodeGif(sheet.cells.map((c) => enlarge(paintCell(c, "final"), Math.max(scale, Math.floor(320 / c.cut.height) || 1))), settings.fps); if (!gif) throw new Error("Un GIF admite 255 colores: elige una paleta."); save(gif, `${id}.gif`, "image/gif"); }
        else save(await buildKit(job, { layers, frames: true, lit, roles: asWalker ? { rest: "rest", walk: "walk" } : kind === "character" ? roles : null }, (done, all) => { if (done % 8 === 0) setStatus(`Guardando ${done} de ${all}…`); }), `${id}.zip`, "application/zip");
      }
      if (mounted.current) setStatus(what === "kit" ? "Kit guardado: hojas, normales, fotogramas sueltos, JSON y el código para el motor." : what === "gif" ? "GIF guardado con los colores exactos." : "Guardado. Cada píxel es exacto y no sobra ni una fila.");
    } catch (error) { if (mounted.current) setStatus(error instanceof Error ? error.message : "No se pudo exportar."); }
    finally { if (mounted.current) { setBusy(false); setRevision((n) => n + 1); } }
  }

  /** Something slow of the panels, with the lab waiting. */
  async function run(what: (tell: (text: string) => Promise<void>) => Promise<string>) {
    setBusy(true); setPlaying(false); const tell = async (text: string) => { setStatus(text); await new Promise((r) => setTimeout(r, 20)); };
    try { setStatus(await what(tell)); } catch (error) { setStatus(error instanceof Error ? error.message : "No se pudo dibujar."); } finally { if (mounted.current) { setBusy(false); setRevision((n) => n + 1); } }
  }

  // ── In the scene ──
  /** Draws the model with pixels of `unit`, on the smallest canvas where it fits. */
  function drawnAt(base: Settings, unit: number) {
    const room = studio.current!.fit(base, DIRECTIONS[directions].map((d) => base.angle + d.angle)), size = SIZES.find((n) => n >= room.span / unit) ?? SIZES.at(-1)!; return { ...base, ...room, size, height: 0, span: size * unit };
  }
  function drawTall(pixels: number) { const tall = stageTool.live?.drawing.height; if (tall && studio.current) setSettings((s) => drawnAt(s, s.span / s.size * tall / pixels)); }
  // The figure of the lab is a person: in a set, as tall as one.
  const asPerson = useRef(""), tallNow = useRef(drawTall); useEffect(() => { tallNow.current = drawTall; });
  useEffect(() => { const key = `${stageTool.look.set} ${stageTool.person}`; if (source.name !== "Explorador" || !stageTool.person || !stageTool.live || asPerson.current === key) return; asPerson.current = key; tallNow.current(stageTool.person); }, [stageTool.look.set, stageTool.person, stageTool.live, source]);
  /** Seen and lit like the set, at the size it had. */
  function matchStage() {
    const { settings: set, set: id } = stageTool.look; if (!studio.current) return; const seen = set.shading === "flat" ? {} : { elevation: set.elevation, light: set.light, lightHeight: set.lightHeight, keyLight: set.keyLight, keyColor: set.keyColor, fillLight: set.fillLight, fillColor: set.fillColor };
    if (flat || !Object.keys(seen).length) { setStatus(flat ? "Una imagen ya trae su luz pintada: solo cambian la cámara y la luz de un modelo." : "Este fondo es una imagen: no se sabe cómo es su cámara. Prueba con sus colores."); return; }
    setSettings((s) => drawnAt({ ...s, ...seen }, s.span / s.size)); setStatus(`Visto e iluminado como ${id === "own" ? "tu escenario" : "el escenario"}.`);
  }
  function wearStagePalette() { const list = [...paletteColors(stageTool.look.settings)]; if (!list.length) { setStatus("El escenario usa los colores del render. Elige antes una paleta para él."); return; } setSettings((s) => ({ ...s, palette: "custom", customPalette: list })); setPaletteDraft(list.join(" ")); setStatus("El dibujo usa ahora los colores del escenario."); }
  async function playScene() {
    setBusy(true); setStatus("Preparando la escena para el motor…"); await new Promise((r) => setTimeout(r, 40)); const hero = !flat && kind === "character" && clips.length > 1 && !stageTool.place.hidden && studio.current ? { tool: studio.current, settings, roles } : null;
    try { setPlayed(await stageTool.play(hero)); setStatus(hero ? `Anda ${source.name}, el modelo de la mesa.` : "Anda el Explorador. Para que ande tu modelo, elige «Personaje que anda» en «Exportar»."); } catch (error) { setStatus(error instanceof Error ? error.message : "No se pudo jugar la escena."); } finally { if (mounted.current) setBusy(false); }
  }
  async function saveScene() {
    setBusy(true); setStatus("Guardando la escena…"); await new Promise((r) => setTimeout(r, 40));
    try { const { name, data } = await stageTool.save(); save(data, name, "application/zip"); setStatus("Escena guardada: fondo, piezas, código para el motor, y lista para volver a abrirla aquí."); } catch (error) { setStatus(error instanceof Error ? error.message : "No se pudo guardar la escena."); } finally { if (mounted.current) setBusy(false); }
  }

  // ── Controls ──
  const range = (key: NumberKey, label: string, min: number, max: number, step = 1, unit = "") => <label key={key}>{label} <output aria-live="off">{Math.round(settings[key] * 100) / 100}{unit}</output><input type="range" aria-label={label} min={min} max={max} step={step} value={settings[key]} onChange={(e) => patch(key, Number(e.target.value))} /></label>;
  const check = (key: FlagKey, label: string) => <label className={styles.check}><input type="checkbox" checked={settings[key]} onChange={(e) => patch(key, e.target.checked)} /> {label}</label>;
  const select = <K extends keyof Settings>(key: K, label: string, options: Record<string, string>, disabled = false) => <label>{label}<select aria-label={label} disabled={disabled} value={String(settings[key])} onChange={(e) => patch(key, (typeof settings[key] === "number" ? Number(e.target.value) : e.target.value) as Settings[K])}>{Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>;
  const colour = (key: "keyColor" | "fillColor" | "rimColor" | "outlineHex", label: string) => <label className={styles.colour}>{label}<input type="color" aria-label={label} value={settings[key]} onChange={(e) => patch(key, e.target.value)} /></label>;
  const section = (title: string, open: boolean, children: ReactNode) => <details className={styles.section} open={open}><summary>{title}</summary><fieldset disabled={!ready || busy}>{children}</fieldset></details>;
  /** The usual ones, and the one there is: an animation can bring any number of frames. */
  const sizes = (list: number[], unit: string, now?: number) => Object.fromEntries([...new Set(now === undefined ? list : [...list, now])].sort((a, b) => a - b).map((n) => [n, `${n}${unit}`]));
  const format = formatOf(settings);
  /** How far the camera can go: a real street is longer than a drawing. */
  const far = body && body.big !== 1 ? Math.ceil(Math.max(...body.size)) : 0, fine = far > 40 ? .1 : .02;
  /** A measure in pixels, that is taken when it is finished writing. */
  const measureOf = (label: string, value: number, take: (n: number) => void) => <label>{label}<input key={value} type="number" aria-label={label} min={8} max={1024} defaultValue={value} onBlur={(e) => { const n = Math.round(Number(e.target.value)); if (n >= 8 && n <= 1024 && n !== value) take(n); else e.target.value = String(value); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>;
  const ok = (good: boolean, text: string) => <li data-ok={good}>{text}</li>;

  const inPanel = (children: ReactNode) => <div className={styles.controls}>{children}</div>;
  const [finding, setFinding] = useState(false), closeFinding = useCallback(() => setFinding(false), []), same = (word: string) => word;
  const panels: Panel[] = [
    { id: "model", title: flat ? "Imagen" : "Modelo", spot: "left/0", render: () => inPanel(<>
          {section(flat ? "Imagen" : "Modelo", true, <>
            <p className={styles.source}><strong>{source.name}</strong> {source.note}</p>{source.credit && <p className={styles.hint}>{source.credit}</p>}
            <div className={styles.actions}><button className={styles.main} onClick={() => fileInput.current?.click()}>Abrir modelo o imagen…</button><button onClick={resetModel}>Explorador</button></div>
            <input ref={fileInput} className={styles.file} type="file" multiple accept={ACCEPT} aria-label="Archivos del modelo" onChange={(e) => void load([...e.target.files ?? []])} />
            <p className={styles.hint}>{FORMATS.slice(0, -1).map((f) => f.toUpperCase()).join(", ")} o {FORMATS.at(-1)!.toUpperCase()}, sueltos, con sus texturas al lado o en un ZIP. O imágenes: PNG, JPG, WebP, GIF, AVIF, BMP y SVG; varias a la vez son los fotogramas de una animación. También se pueden arrastrar o pegar aquí. No salen de tu ordenador.</p>
            {flat && <>
              <label className={styles.check}><input type="checkbox" checked={settings.cutout} onChange={(e) => cutOut(e.target.checked)} /> Quitar el fondo</label>
              {settings.cutout && <>{range("cutoutTolerance", "Cuánto fondo quitar", 0, 60)}{check("cutoutInside", "También lo que queda dentro del dibujo")}</>}
              {canCut && <>
                <label>Hoja de sprites<select aria-label="Hoja de sprites" value={settings.sheet} onChange={(e) => { const sheet = e.target.value as Settings["sheet"], found = sheet === "grid" ? studio.current?.detect(settings) : null; cutSheet(found?.sheet === "grid" ? found : { sheet, ...(sheet === "grid" && settings.columns * settings.rows === 1 ? { columns: 4 } : {}) }); }}>{Object.entries(SHEETS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
                {settings.sheet === "grid" && <div className={styles.pair}>{([["columns", "Columnas", MOST_COLUMNS], ["rows", "Filas", MOST_ROWS]] as const).map(([key, label, most]) => <label key={key}>{label}<input type="number" aria-label={label} min={1} max={most} value={settings[key]} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (n >= 1 && n <= most) cutSheet({ [key]: n }); }} /></label>)}</div>}
                {settings.sheet !== "none" && sheetCuts && <><SheetView {...sheetCuts} onPick={pickSprite} /><p className={styles.hint}>Cada fila es una animación. Pulsa un sprite para verlo, parado.</p></>}
                <div className={styles.actions}><button onClick={detectCuts}>Detectar los cortes</button></div>
              </>}
              {range("relief", "Relieve para la luz del motor", 0, 100, 5, " %")}
            </>}
            {([["Modelos de prueba", SAMPLES], ["Hojas de sprites de prueba", SHEET_SAMPLES]] as const).map(([label, samples]) => <label key={label}>{label}<select aria-label={label} value="" onChange={(e) => { const s = samples.find((x) => x.id === e.target.value); if (s) void openSample(s); }}><option value="">Elige {samples === SAMPLES ? "uno" : "una"}…</option>{samples.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>)}
          </>)}
          {body && section("Tamaño y origen", false, <SizePanel settings={settings} body={body} triangles={body.triangles} onChange={resize} />)}
          {body && section("Piezas del modelo", false, <PartsPanel key={source.name + body.triangles} tool={() => studio.current} onChange={() => setRevision((n) => n + 1)} />)}
          {section("Movimiento", true, <>
            <label>Animación<select aria-label="Animación" value={settings.clip} onChange={(e) => { const clip = e.target.value; setSettings((s) => ({ ...s, clip, ...(flat && counts[clip] ? { frames: counts[clip] } : {}) })); if (flat && (counts[clip] ?? 1) > 1) setPlaying(true); current.current = 0; setFrame(0); }}>{clips.map((c) => <option value={c} key={c}>{clipName(c)}</option>)}</select></label>
            <label>Movimiento añadido<select aria-label="Movimiento añadido" value={settings.motion} onChange={(e) => setSettings((s) => ({ ...s, motion: e.target.value as Settings["motion"], frames: e.target.value !== "none" && s.frames < 6 ? 12 : s.frames }))}>{Object.entries(MOTIONS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            {!["none", "spin"].includes(settings.motion) && range("motionAmount", "Cantidad", 5, 100, 5, " %")}
            <div className={styles.pair}>{select("frames", "Fotogramas", sizes([1, 2, 4, 6, 8, 10, 12, 16, 24, 32], "", settings.frames))}{select("fps", "Por segundo", sizes([4, 6, 8, 10, 12, 15, 24], "", settings.fps))}</div>
            {check("inPlace", "Quitar el avance: anda en el sitio")}
          </>)}
    </>) },
    { id: "view", title: "Vista", spot: "left/1", render: () => inPanel(<>
          {section("Vista", false, <>
            {VIEW_FIELDS.map(({ key, label, unit }) => range(key, label, VIEW_LIMITS[key].min, key === "span" ? Math.max(14, far * 2) : VIEW_LIMITS[key].max, VIEW_LIMITS[key].step, unit))}{range("targetX", "Centro, a los lados", -Math.max(4, far), Math.max(4, far), fine)}{range("targetY", "Altura del centro", -Math.max(1, far), Math.max(4, far), fine)}{range("targetZ", "Centro, al fondo", -Math.max(4, far), Math.max(4, far), fine)}
            {!flat && <>{range("cutNear", "Quitar por delante", 0, 95, 1, " %")}{range("cutFar", "Quitar por detrás", 0, 95, 1, " %")}</>}
            <div className={styles.actions}><button onClick={() => fit()}>Encuadrar</button><button aria-label="Girar 45 grados a la izquierda" onClick={() => patch("angle", wrapAngle(settings.angle - 45))}>↶ 45°</button><button aria-label="Girar 45 grados a la derecha" onClick={() => patch("angle", wrapAngle(settings.angle + 45))}>45° ↷</button></div>
            <p id="pixel-view-help" className={styles.hint}>Arrastra sobre cualquiera de los visores para girar e inclinar; con Mayús o el botón central, para moverte. La rueda acerca hacia el puntero y dos clics centran ese punto. Con el visor enfocado, flechas, W A S D y + / −. Para un personaje, deja 0° con la cara hacia ti.</p>
          </>)}
          {!flat && section("Vistas y secciones", false, <ViewsPanel tool={() => studio.current} settings={settings} setSettings={setSettings} name={source.name} frame={visible} layers={layers} run={run} save={(data, name) => save(data, name, "application/zip")} />)}
    </>) },
    { id: "drawing", title: "Dibujo", spot: "right/0", render: () => inPanel(<>
          {section("Cuadrícula", true, <>
            <label>Formato<select aria-label="Formato" value={format ?? "own"} onChange={(e) => { const to = e.target.value; reshape({ size: settings.size, height: to === "own" ? (settings.height || settings.size) - 1 : heightIn(to as CanvasFormat, settings.size) }); }}>{Object.entries(FORMATS_OF_CANVAS).map(([id, [name]]) => <option key={id} value={id}>{name}</option>)}<option value="own">A medida</option></select></label>
            {!format && <div className={styles.pair}>{measureOf("Ancho", settings.size, (size) => reshape({ size, height: settings.height }))}{measureOf("Alto", settings.height, (height) => reshape({ size: settings.size, height }))}</div>}
            <div className={styles.pair}>{select("size", format === "square" ? "Lienzo" : "Ancho del lienzo", sizes(SIZES, " px", settings.size))}{select("samples", "Muestras", { 1: "1 · tosco", 2: "4 por píxel", 4: "16 por píxel", 6: "36 por píxel" })}</div>
            {select("reduce", "Color de cada píxel", { sample: "El más representativo · nítido", average: "La media · suave" })}
            {range("coverage", "Lo que hay que cubrir para pintar", .1, .9, .05)}
            {range("islands", "Borrar motas de menos de", 0, 16, 1, " px")}{check("orphans", "Quitar píxeles sueltos de otro color")}{range("stability", "Estabilidad entre fotogramas", 0, 100, 5, " %")}
          </>)}
          {section("Paleta y color", true, <>
            {select("palette", "Paleta", PALETTE_NAMES)}
            <div className={styles.swatches} aria-label="Colores de la paleta">{colours.map((c, i) => settings.palette === "custom"
              ? <input key={i} type="color" aria-label={`Color ${i + 1}`} title={c} value={c} onChange={(e) => { const next = [...settings.customPalette]; next[i] = e.target.value; patch("customPalette", next); setPaletteDraft(next.join(" ")); }} /> : <span key={c} title={c} style={{ backgroundColor: c }} />)}</div>
            <p className={styles.hint}>Sacar una paleta de este modelo:</p>
            <div className={styles.actions}>{[4, 8, 16, 32].map((n) => <button key={n} aria-label={`Paleta propia de ${n} colores`} onClick={() => { const list = ownPalette(n); setSettings((s) => ({ ...s, palette: "custom", customPalette: list })); }}>{n}</button>)}</div>
            <details className={styles.paletteEditor}><summary>Escribir los colores</summary>
              <label>Colores HEX<textarea aria-label="Colores HEX" rows={4} value={paletteDraft} onChange={(e) => setPaletteDraft(e.target.value)} spellCheck={false} aria-invalid={Boolean(paletteError)} /></label>
              <div className={styles.actions}><button onClick={applyPalette}>Usar estos</button><button disabled={!colours.length} onClick={editPalette}>Partir de la actual</button></div>{paletteError && <p role="alert" className={styles.paletteError}>{paletteError}</p>}
            </details>
            {select("colorMode", "Elegir el color", { perceptual: "Como lo ve el ojo", color: "Por cercanía RGB", luminance: "Solo por su luz" }, !colours.length)}
            {range("brightness", "Brillo", -50, 50, 1)}{range("contrast", "Contraste", -50, 50, 1)}{range("saturation", "Saturación", -100, 100, 5)}{range("hue", "Tono", -180, 180, 5, "°")}
          </>)}
          {section("Luz", false, <>
            {select("shading", "Sombreado", { toon: "Por bandas", pbr: "El del modelo", clay: "Arcilla", flat: "Sin luz" })}{settings.shading === "toon" && range("shadeBands", "Bandas", 2, 8)}
            {range("light", "De dónde viene", -180, 180, 5, "°")}{range("lightHeight", "A qué altura", 0, 85, 5, "°")}{range("keyLight", "Luz principal", 0, 200, 5, " %")}{range("fillLight", "Relleno", 0, 150, 5, " %")}{range("rimLight", "Contraluz en el borde", 0, 100, 5, " %")}
            <div className={styles.colours}>{colour("keyColor", "Principal")}{colour("fillColor", "Relleno")}{colour("rimColor", "Contraluz")}</div>{check("castShadows", "Se hace sombra a sí mismo")}
          </>)}
          {section("Forma", false, <>{check("facets", "Caras planas, como tallado")}{range("grid", "Encajar en bloques", 0, 32)}{range("stretch", "Alto y delgado, o bajo y ancho", 50, 150, 5, " %")}{range("twist", "Retorcer", -180, 180, 5, "°")}</>)}
          {section("Trama", false, <>
            {check("dither", "Mezclar colores con una trama")}
            <fieldset className={styles.patternOptions} disabled={!settings.dither}>
              {select("pattern", "Patrón", PATTERNS)}{select("ditherMode", "Se aplica", { color: "Al elegir el color", lighting: "A la luz, pegada a la superficie" })}
              {range("ditherStrength", "Intensidad de la trama", 0, 100, 5, " %")}{settings.ditherMode === "lighting" ? range("surfaceDensity", "Densidad sobre la superficie", 6, 80, 2) : <div className={styles.pair}>{select("patternScale", "Escala", sizes([1, 2, 3, 4], " px"))}{select("patternRotation", "Giro", sizes([0, 90, 180, 270], "°"))}</div>}
              {select("ditherZone", "Dónde", { all: "En todo", shadows: "En las sombras", midtones: "En los medios tonos", highlights: "En las luces" })}
              {settings.pattern === "custom" && <div className={styles.patternGrid} role="group" aria-label="Editor de trama 4 por 4">{settings.customPattern.map((value, i) => <button key={i} aria-label={`Celda ${Math.floor(i / 4) + 1}, ${i % 4 + 1}`} aria-pressed={Boolean(value)} onClick={() => patch("customPattern", settings.customPattern.map((c, j) => i === j ? 1 - c : c))} />)}</div>}
            </fieldset>
          </>)}
          {section("Línea", false, <>
            {select("outline", "Contorno", { none: "Sin contorno", outside: "Por fuera de la silueta", inside: "Por dentro" })}{select("outlineInk", "Tinta", { palette: "El más oscuro de la paleta", shade: "Cada color, en sombra", custom: "Otro color" }, settings.outline === "none")}
            {settings.outlineInk === "custom" && settings.outline !== "none" && colour("outlineHex", "Color de la línea")}{check("corners", "Cerrar también las esquinas")}{range("innerLines", "Líneas interiores", 0, 100, 5, " %")}
          </>)}
    </>) },
    { id: "export", title: "Exportar", spot: "right/1", render: () => inPanel(<>
          {section("Exportar", true, <>
            <div className={styles.pair}><label>Direcciones<select aria-label="Direcciones" value={directions} disabled={flat} onChange={(e) => { const n = Number(e.target.value) as 1 | 4 | 8; setDirections(n); setKind(n === 4 && clips.length > 1 ? "character" : "object"); fit(settings, n); }}><option value={1}>Esta vista</option><option value={4}>4 · personaje</option><option value={8}>8 · cada 45°</option></select></label>
              <label>Aumento<select aria-label="Aumento" value={scale} onChange={(e) => setScale(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n} value={n}>× {n}</option>)}</select></label></div>
            <label>Recorte<select aria-label="Recorte" value={trim} onChange={(e) => setTrim(e.target.value as Trim)}>{Object.entries(TRIMS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
            {clips.length > 1 && <details className={styles.paletteEditor}><summary>Movimientos: {exported.length}</summary><div className={styles.clipList}>{clips.map((c) => <label key={c} className={styles.check}><input type="checkbox" checked={exported.includes(c)} onChange={(e) => setChosen(e.target.checked ? [...exported, c] : exported.filter((x) => x !== c))} /> {clipName(c)}</label>)}</div></details>}
            <p className={styles.hint}>{total} {total === 1 ? "fotograma" : "fotogramas"}: {walker ? "cuatro direcciones, andando y quieto" : exported.length === 1 ? `${directions} × ${total / directions}` : `${exported.length} movimientos`}. Lo que se ve en la tira es lo que se guarda.</p>
            <label>Kit para el motor<select aria-label="Kit para el motor" value={kind} disabled={flat && rowCount < 4} onChange={(e) => { const next = e.target.value as typeof kind; setKind(next); if (next === "character" && directions === 1 && !flat) { setDirections(4); fit(settings, 4); } }}><option value="object">Objeto o decorado</option><option value="character">Personaje que anda</option></select></label>
            {walker && <>
              <label>Hacia dónde anda en cada fila<select aria-label="Hacia dónde anda en cada fila" value={ways.order} onChange={(e) => setWays((w) => ({ ...w, order: e.target.value as RowOrder }))}>{Object.entries(ROW_ORDERS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
              <div className={styles.pair}><label>Empieza en la fila<select aria-label="Empieza en la fila" value={Math.min(ways.first, rowCount - 4)} onChange={(e) => setWays((w) => ({ ...w, first: Number(e.target.value) }))}>{Array.from({ length: rowCount - 3 }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label>
                <label>Fotograma quieto<select aria-label="Fotograma quieto" value={Math.min(ways.still, steps - 1)} onChange={(e) => setWays((w) => ({ ...w, still: Number(e.target.value) }))}>{Array.from({ length: steps }, (_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label></div>
            </>}
            {kind === "character" && !flat && <div className={styles.pair}><label>Quieto<select aria-label="Animación quieto" value={roles.rest} onChange={(e) => setRoles((r) => ({ ...r, rest: e.target.value }))}>{clips.map((c) => <option key={c} value={c}>{clipName(c)}</option>)}</select></label><label>Andando<select aria-label="Animación andando" value={roles.walk} onChange={(e) => setRoles((r) => ({ ...r, walk: e.target.value }))}>{clips.map((c) => <option key={c} value={c}>{clipName(c)}</option>)}</select></label></div>}
            <label>Color de los fotogramas<select aria-label="Color de los fotogramas" value={lit ? "lit" : "engine"} onChange={(e) => setLit(e.target.value === "lit")}><option value="engine">Sin luz y con normales: ilumina el juego</option><option value="lit">Con esta luz pintada</option></select></label>
            <div className={styles.clipList}>{(Object.keys(LAYERS) as Layer[]).filter((l) => l !== "final").map((l) => <label key={l} className={styles.check}><input type="checkbox" checked={layers.includes(l)} onChange={(e) => setLayers((s) => e.target.checked ? [...s, l] : s.filter((x) => x !== l))} /> {LAYERS[l]}</label>)}</div>
            <button className={styles.primary} onClick={() => void exportAs("kit")}>Descargar el kit completo</button>
            <div className={styles.actions}><button onClick={() => void exportAs("sheet")}>Hoja PNG</button><button onClick={() => void exportAs("frame")}>Este fotograma</button></div><div className={styles.actions}><button onClick={() => void exportAs("gif")}>GIF animado</button><button onClick={() => void exportAs("json")}>JSON</button></div>
          </>)}
    </>) },
    { id: "paint", title: "Capas", spot: "right/1", render: () => <LayerList lit easel={easel} target={visible} layers={paint} frames={count} index={visible} has={(id, i) => pixelsOf(paint.find((one) => one.id === id)?.pixels, seenOf(settings), i) !== undefined} onFrame={seek} tell={told} t={(word) => word} /> },
    { id: "history", title: "Historial", spot: "right/1", render: () => <><p>Pulsa un paso para volver a él.</p><StepList t={(word) => word} steps={history.steps} at={history.at} onGo={history.jump} onName={history.name} /></> },
    { id: "scene", title: "Escena", spot: "right/1", render: () => inPanel(<>
          {section("Escenario", true, <StagePanel stage={stageTool} onHeight={drawTall} onMatch={matchStage} onPalette={wearStagePalette} onSave={() => void saveScene()} />)}
    </>) },
    { id: "help", title: "Ayuda", spot: "right/1", at: [-arrangement.width.right - 392, 48], render: () => <HelpPanel commands={latest.current} menus={MENUS} run={press} t={same} spanish topics={LAB_TOPICS} gestures={LAB_GESTURES} /> },
  ];
  const sides = sidesOf(arrangement, panels, page); useRoom(BAR, sides, !narrow);
  const touched = countPainted(paint, seenOf(settings), visible), told = (answer: Result<unknown> | Promise<Result<unknown>>) => void Promise.resolve(answer).then((made) => { if (!made.ok) setStatus(made.error.message); });

  // ── What can be done, for the bar, the keys and whoever gives orders by name ──
  const say = (value: unknown = null) => done(value), now = (condition: boolean, why: string) => (condition ? {} : { why }), idle = ready && !busy;
  const commands: Command[] = [
    { id: "file.open", menu: "file", section: "open", label: "Abrir modelo o imagen…", keys: "Ctrl+O", args: "{ url }", run: async ({ url }) => { if (typeof url !== "string") { fileInput.current?.click(); return say(); } const answer = await fetch(url).catch(() => null); if (!answer?.ok) return failed("not-found", `${url}: ${answer?.status ?? "it could not be reached"}.`); await load([new File([await answer.blob()], url.split("/").pop()!.split("?")[0]!)]); return say(); } },
    { id: "file.save", menu: "file", section: "save", label: "Guardar el trabajo, para seguir otro día", keys: "Ctrl+Shift+S", ...now(idle, "Espera un momento."), args: "() → a ZIP with what was opened, its settings, what is painted and the order of its frames; it is opened here again", run: async () => { const data = await packWork(workNow(), opened.current); save(data, `${slug(source.name)}-taller.zip`, "application/zip"); setStatus("Trabajo guardado. Para seguir, abre aquí ese mismo ZIP."); return done({ bytes: data.length }); } },
    { id: "file.explorer", menu: "file", section: "open", label: "Volver al Explorador", ...now(idle, "Espera un momento."), run: () => { resetModel(); return say(); } },
    ...([["Modelos de prueba", SAMPLES], ["Hojas de prueba", SHEET_SAMPLES]] as const).flatMap(([section, samples]) => samples.map((sample): Command => ({ id: `file.sample.${sample.id}`, menu: "file", section, label: sample.name, ...now(idle, "Espera un momento."), run: async () => { await openSample(sample); return say(); } }))),
    ...([["kit", "Kit completo (ZIP)", "Ctrl+S"], ["sheet", "Hoja PNG"], ["frame", "Este fotograma"], ["gif", "GIF animado"], ["json", "JSON"]] as const).map(([what, label, keys]): Command => ({ id: `export.${what}`, menu: "export", section: "export", label, ...(keys ? { keys } : {}), ...now(idle, "Espera un momento."), run: async () => { await exportAs(what); return say(); } })),
    { id: "edit.undo", menu: "edit", section: "history", label: "Deshacer", keys: "Ctrl+Z", ...now(history.undo, "No hay nada que deshacer."), run: () => { history.go(-1); return say(); } },
    { id: "edit.redo", menu: "edit", section: "history", label: "Rehacer", keys: "Ctrl+Shift+Z", ...now(history.redo, "No hay nada que rehacer."), run: () => { history.go(1); return say(); } },
    { id: "history.list", menu: "edit", section: "history", label: "history.list", silent: true, args: "() → { at, steps }: what was changed at each step, and the names that were given", run: () => done({ at: history.at, steps: history.steps.map(({ keys, at, name }, step) => ({ step, keys, when: new Date(at).toISOString(), ...(name ? { name } : {}) })) }) },
    { id: "history.go", menu: "edit", section: "history", label: "history.go", silent: true, args: "{ step }: everything as it was then", run: ({ step }) => (history.jump(Number(step)) ? say() : failed("no-such-step", `There is no step ${String(step)}.`, `There are ${history.steps.length}, from 0, and it is at ${history.at}.`)) },
    { id: "history.name", menu: "edit", section: "history", label: "history.name", silent: true, args: "{ step?, name }: a name for a step, to find it again", run: ({ step, name }) => (history.name(step === undefined ? history.at : Number(step), String(name ?? "")) ? say() : failed("no-such-step", `There is no step ${String(step)}.`)) },
    { id: "edit.unpaint", menu: "edit", section: "paint", label: "Quitar lo pintado en este fotograma", ...now(touched > 0, "Aquí no hay nada pintado."), run: () => { setPaint(frameCleared(paintNow.current, seenOf(settings), visible)); return say(); } },
    { id: "edit.unpaint-all", menu: "edit", section: "paint", label: "Quitar todo lo pintado", ...now(paint.length > 0, "No hay nada pintado."), run: () => { setPaint(UNPAINTED); return say(); } },
    { id: "export.aseprite", menu: "export", section: "export", label: "Archivo de Aseprite", ...now(idle, "Espera un momento."), args: "{ data? } → its layers and its frames. data: the file itself too, in base64", run: ({ data }) => {
      const tool = studio.current, pictures = Array.from({ length: settings.frames }, (_, i) => bareFrame(i)); if (!tool || pictures.some((one) => !one)) return failed("not-ready", "Nothing is open yet."); const { bytes, ...made } = toAseprite({ piece: seenOf(settings), layers: paint, foot: tool.foot(settings), name: source.name, pictures: pictures.map((one) => ({ width: one!.width, height: one!.height, data: one!.final })) });
      if (data === true) return done({ ...made, data: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")) }); save(bytes, `${slug(source.name)}.aseprite`); setStatus("Guardado para Aseprite: el dibujo debajo y cada capa pintada en la suya."); return done(made);
    } },
    ...pixelCommands({ easel, t: (word) => word, menu: "tools", which: "frame?", now: idle ? visible : null, target: ({ frame: index = visible }) => done(Number(index)) }),
    ...([["repeat", "Repetir el fotograma", () => ({ repeat: true })], ["earlier", "Adelantar el fotograma", (at) => ({ to: at - 1 })], ["later", "Retrasar el fotograma", (at) => ({ to: at + 1 })], ["remove", "Quitar el fotograma", () => ({ remove: true })]] as [string, string, (at: number) => FrameChange][]).map(([id, label, what]): Command => ({ id: `frames.${id}`, menu: "tools", section: "Fotogramas", label, args: "{ frame? } → the frame that it is now, and how many there are", ...now(idle && (id === "repeat" || count > 1), "Solo hay un fotograma."), run: ({ frame: index = visible }) => changeFrame(Number(index), what(Number(index))) })),
    { id: "view.ghosts", menu: "view", section: "Mesa", label: "Papel cebolla", on: ghosts, ...now(count > 1, "Solo hay un fotograma."), args: "{ on? }", run: ({ on }) => { setGhosts(typeof on === "boolean" ? on : !ghosts); setPlaying(false); return say(); } },
    { id: "view.fit", menu: "view", section: "Mesa", label: "Encuadrar", ...now(idle, "Espera un momento."), run: () => { fit(); return say(); } },
    ...TOOLS.map(([id, label, , key]): Command => ({ id: `tool.${id}`, menu: "tools", section: "tools", label, keys: key, on: tool === id, run: () => { pickTool(id); return say(); } })),
    ...STYLES.map((style): Command => ({ id: `style.${style.id}`, menu: "styles", section: "styles", label: style.name, ...now(idle, "Espera un momento."), run: () => { chooseStyle(style.id); return say(); } })),
    ...Object.entries(LAYERS).map(([id, label]): Command => ({ id: `view.layer.${id}`, menu: "view", section: "Capa a la vista", label, on: layer === id, run: () => { setLayer(id as Layer); if (!showsPaint(id as Layer)) setTool("look"); return say(); } })),
    ...([["both", "Modelo y sprite"], ["sprite", "Solo el sprite"]] as const).map(([id, label]): Command => ({ id: `view.${id}`, menu: "view", section: "Mesa", label, on: alone === (id === "sprite"), run: () => { setAlone(id === "sprite"); return say(); } })),
    { id: "view.play", menu: "view", section: "Mesa", label: playing ? "Pausar" : "Reproducir", keys: " ", on: playing, ...now(count > 1, "Solo hay un fotograma."), run: () => { setPlaying((on) => !on); return say(); } },
    ...panels.map(({ id, title, spot }): Command => ({ id: `windows.${id}`, menu: "windows", section: "windows", label: title, on: table.seen({ id, spot }, panels.find((one) => one.spot === spot)!.id), args: "{ on? }", run: ({ on }) => { table.show({ id, spot }, typeof on === "boolean" ? on : !table.seen({ id, spot }, panels.find((one) => one.spot === spot)!.id)); return say(); } })),
    { id: "windows.all", menu: "windows", section: "all", label: "Solo el lienzo", keys: "Shift+Tab", on: arrangement.away.length === 2, run: () => { table.set({ away: arrangement.away.length === 2 ? [] : ["left", "right"] }); return say(); } },
    ...layoutCommands(table, (word) => word, "windows"),
    ...helpCommands({ t: same, show: () => { if (!table.get().loose.includes("help")) table.set({ loose: [...table.get().loose, "help"] }); }, find: () => setFinding(true), docs: "/docs/editor-drawing" }),
    // For whoever gives orders by name.
    ...([
      ["frames.list", "() → each frame: which one of those that are drawn it is, and for how many times it is seen", () => done({ clip: settings.clip, perSecond: settings.fps, frames: beats.map(({ of, hold }, index) => ({ frame: index, of, hold, painted: countPainted(paint, seenOf(settings), index) })) })],
      ["frames.hold", "{ frame?, times }: how long it is seen, from 1 to 60 times", ({ frame: index = visible, times }) => changeFrame(Number(index), { hold: Number(times) })], ["frames.move", "{ frame?, to }", ({ frame: index = visible, to }) => changeFrame(Number(index), { to: Number(to) })],
      ["draw.get", "() → every setting of the drawing, and what is open", () => done({ settings, source, clips, flat, layers: Object.keys(LAYERS) })],
      ["draw.set", "{ …settings }: changes some of them. What is wrong is refused", (args) => { const wrong = wrongSettings(args, DEFAULTS); if (wrong) return wrong; setSettings((s) => ({ ...s, ...args })); return say(); }],
      ["draw.controls", "() → every control, with its limits", () => done(SECTIONS.map(({ id, fields }) => ({ id, fields: fields.map((field) => ({ ...field, when: undefined, now: settings[field.key] })) })))],
      ["draw.palette", "{ count }: its own colours, and it is drawn with them", ({ count = 16 }) => { const list = ownPalette(Math.max(2, Math.min(64, Number(count)))); setSettings((s) => ({ ...s, palette: "custom", customPalette: list })); return done(list); }],
      ["draw.read", "{ frame?, layer? } → { rows, legend, foot }: a frame as text, one letter for each pixel", ({ frame: index = visible, layer: which = "final" }) => { const one = finished(Number(index)); return !one ? failed("not-ready", "Nothing is open yet.") : !(String(which) in LAYERS) ? failed("bad-value", `There is no layer "${String(which)}".`, `There are: ${Object.keys(LAYERS).join(", ")}.`) : done({ ...toText({ width: one.width, height: one.height, data: one[which as Layer] }), foot: studio.current!.foot(settings), frames: count }); }],
      ["draw.paint", "{ frame?, rows, legend, at? }: as `draw.read` gives it; a space leaves what there is and a dot takes it away. On the layer in use (`pixels.layers`), and only inside what is selected", (args) => { const list = fromText(args as unknown as TextPicture, (args.at as [number, number] | undefined) ?? [0, 0]); if (typeof list === "string") return failed("bad-value", list); const foot = studio.current!.foot(settings), index = Number(args.frame ?? visible); return easel.paint(index, Object.fromEntries(list.map(({ at: [x, y], colour }) => [`${x - foot.x},${y - foot.y}`, colour]))); }],
    ] as [string, string, Command["run"]][]).map(([id, args, run]): Command => ({ id, menu: "edit", section: "orders", label: id, args, silent: true, run })),
  ];
  const latest = useRef(commands); useEffect(() => { latest.current = commands; });
  const order = useCallback((id: string, args: Args = {}) => runCommand(latest.current, id, args), []);
  useEffect(() => {
    // The same door as the editor of a game: `pointclick edit` and `pointclick mcp` (`engine-cli`) open this one too.
    const list = () => latest.current.map((command) => ({ ...command, run: undefined, can: command.why === undefined }));
    const api = { help: () => done({ how: "`commands()` tells what there is; `run(id, args)` does it.", menus: MENUS.map(([id]) => id) }), observe: () => done({ scene: "pixel-lab", status: said.current }), commands: (menu?: string) => done(list().filter((command) => menu === undefined || command.menu === menu)), run: order, snapshot: async () => { const canvas = pixel.current; return canvas ? done({ png: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height }) : failed("nothing-to-see", "Nothing is drawn yet."); } };
    Object.assign(window, { __editor: api });
    const key = (e: KeyboardEvent) => { if (e.target instanceof HTMLElement && e.target.closest("textarea, select, button, [role=group]:not([aria-disabled=true]), input:not([type=range]):not([type=checkbox])") && !(e.ctrlKey || e.metaKey)) return; const moved = arrowMoves(easel, current.current, e); if (moved) { e.preventDefault(); return; } const command = latest.current.find(({ keys }) => keys && pressed(keys, e)); if (!command) return; e.preventDefault(); if (!e.repeat) void order(command.id); };
    window.addEventListener("keydown", key); return () => { window.removeEventListener("keydown", key); if ((window as unknown as { __editor?: unknown }).__editor === api) delete (window as unknown as { __editor?: unknown }).__editor; };
  }, [order, easel]);
  const press = (id: string) => void order(id).then((answer) => { if (!answer.ok) setStatus(answer.error.message); });

  // ── What was being done the last time, and what is being done now ──
  const goingOn = useRef(goOn), working = useRef(workNow); useEffect(() => { goingOn.current = goOn; working.current = workNow; });
  useEffect(() => { if (!ready) return; let gone = false; void readWork().then(async (found) => { if (!found || gone || opened.current.length || !mounted.current) return; setBusy(true); try { await goingOn.current(found.work, found.files); } catch { void forgetWork(); } finally { if (mounted.current) setBusy(false); } }); return () => { gone = true; }; }, [ready]);
  // The explorer, as it comes, is nobody's work.
  const touchedOnce = kept || art !== NO_ART || history.undo; useEffect(() => { if (!ready || busy || !touchedOnce) return; const timer = setTimeout(() => void keepWork(working.current(), opened.current), 900); return () => clearTimeout(timer); }, [ready, busy, touchedOnce, settings, art, source, flat]);
  const frameMenu = (e: React.MouseEvent, index: number) => { seek(index); openMenu(e, `Fotograma ${index + 1}`, [["frames.repeat", { frame: index }], ["frames.earlier", { frame: index }], ["frames.later", { frame: index }], null, ...[1, 2, 4, 8].map((times) => ["frames.hold", { frame: index, times }, `Que dure ${times === 1 ? "lo normal" : `× ${times}`}`] as const), null, ["frames.remove", { frame: index }], ["edit.unpaint"], ["export.frame"]]); };
  const viewMenu: readonly Entry[] = [["view.fit"], ["view.play"], ["view.ghosts"], null, ["tool.pencil"], ["tool.select"], null, ["view.both"], ["view.sprite"], null, ["export.frame"], ["export.sheet"], ["export.kit"], ["file.save"]];

  return <main className={styles.page} data-narrow={narrow || undefined} onDragOver={(e) => { e.preventDefault(); setDropping(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDropping(false); }} onDrop={(e) => { e.preventDefault(); setDropping(false); void load([...e.dataTransfer.files]); }} data-dropping={dropping}>
    <style>{STYLE}</style>
    <h1 className={styles.hidden}>Taller de sprites</h1>
    <div className={`pce-studio ${styles.furniture}`}>
      {menu && <ContextMenu t={(word) => word} asked={menu} commands={commands} run={(id, args) => void order(id, args).then((answer) => { if (!answer.ok) setStatus(answer.error.message); })} onClose={closeMenu} />}
      <MenuBar menus={MENUS} commands={commands} run={press} onOpen={() => {}} t={(word) => word} status={`${source.name} · ${settings.size} × ${settings.height || settings.size}`} />
      {finding && <Palette commands={commands} menus={MENUS} run={press} onClose={closeFinding} t={same} />}
      {!narrow && <Workspace store={table} panels={panels} top={BAR} words={WORDS} />}
    </div>
    <section className={styles.workbench} aria-label="Mesa de trabajo">
      <div className={styles.presets} role="group" aria-label="Estilos"><Link href="/lab">← Laboratorios</Link>{STYLES.map((s) => <button key={s.id} disabled={!ready || busy} title={s.hint} onClick={() => chooseStyle(s.id)}>{s.name}</button>)}</div>
      <div className={styles.paintBar}>
        <div className="pce-studio"><ToolBar label="Herramientas" t={(word) => word} tool={tool} onTool={pickTool} /></div>
        {tool !== "look" && <><div className="pce-studio" data-brush><BrushSettings easel={easel} target={visible} tool={tool} size={brushSize} onSize={setBrushSize} tell={(answer) => void Promise.resolve(answer).then((made) => { if (!made.ok) setStatus(made.error.message); })} t={(word) => word} /></div>
          <div className={styles.inks} role="group" aria-label="Pintar con la paleta">{colours.slice(0, 64).map((c, i) => <button key={`${i} ${c}`} type="button" title={c} aria-label={`Pintar con ${c}`} aria-pressed={c === colour_} style={{ background: c }} onClick={() => easel.dye(c)} />)}</div></>}
        {selection && <small>{selection.size} seleccionados</small>}{touched > 0 && <small>{touched} píxeles pintados</small>}
      </div>
      {staged && <SceneStage stage={stageTool} moving={playing} playing={played} onPlay={() => void playScene()} onStop={() => setPlayed(null)} busy={!ready || busy || stageTool.working} />}
      <div className={styles.comparison} data-alone={alone || undefined}>
            <figure className={styles.preview}>
              <figcaption><span role="group" aria-label="Qué se compara" className={styles.tabs}><button aria-pressed={beside === "model"} onClick={() => setBeside("model")}>{flat ? "Imagen" : "Modelo"}</button><button aria-pressed={beside === "engine"} onClick={() => setBeside("engine")}>En el motor</button></span><small>{beside === "engine" ? "mueve la luz con el puntero" : "sin tocar"}</small></figcaption>
              {beside === "model" ? <OrbitViewer className={styles.stage} view={settings} onChange={changeView} onPick={centre} disabled={!ready || busy} label={flat ? "Imagen original" : "Rotar modelo original"}><canvas ref={model} width={480} height={480} aria-label={flat ? "Imagen sin tocar" : "Modelo 3D con sus materiales"} /></OrbitViewer> : <EngineLight sprite={engine} />}
            </figure>
            <figure className={styles.preview}>
              <figcaption><span>SPRITE <small>{settings.size} × {settings.height || settings.size}</small></span><select aria-label="Capa a la vista" value={layer} onChange={(e) => setLayer(e.target.value as Layer)}>{Object.entries(LAYERS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></figcaption>
              <div ref={stage} data-tool={tool} className={styles.paintable} onContextMenu={(e) => { e.preventDefault(); if (tool === "look") openMenu(e, "El dibujo", viewMenu); else if (opensMenu(tool)) openMenu(e, "Píxeles", PIXEL_MENU); }} onPointerDownCapture={(e) => { if (tool !== "look" && pixel.current) brush.down(e, pixel.current); }} onPointerMoveCapture={(e) => { if (tool !== "look" && pixel.current) brush.move(e, pixel.current); }} onPointerUpCapture={brush.up} onPointerCancelCapture={brush.up}><OrbitViewer className={`${styles.stage} ${styles.pixelStage}`} view={settings} onChange={changeView} onPick={centre} disabled={!ready || busy || tool !== "look"} label="Rotar sprite final"><div className="pce-studio-paper"><canvas ref={pixel} width={96} height={96} aria-label="Sprite a su resolución" /><Chosen selection={selection} picture={paper} mirror={mirror?.at} /></div></OrbitViewer></div>
            </figure>
      </div>
          {measure && <ul className={styles.audit} aria-label="Comprobación del resultado" data-cycle={cycleReady}>
            {ok(measure.square, scale === 1 ? "Píxeles exactos" : `Píxeles exactos de ${scale} × ${scale}`)}{ok(measure.binary, "Bordes limpios, sin medias tintas")}{ok(!colours.length || measure.colours <= colours.length + 1, measure.colours === 1 ? "1 color" : `${measure.colours} colores`)}{ok(measure.tight, trim === "none" ? "Sin recortar" : `Recorte justo: ${measure.largest.width} × ${measure.largest.height} px`)}
          </ul>}
          <div className={styles.transport}>
            <button disabled={!ready || busy || count < 2} aria-label={playing ? "Pausar animación" : "Reproducir animación"} onClick={() => setPlaying((p) => !p)}>{playing ? "Ⅱ Pausar" : "▶ Reproducir"}</button>
            <button disabled={!ready || busy} aria-label="Fotograma anterior" onClick={() => seek(current.current - 1)}>←</button><button disabled={!ready || busy} aria-label="Fotograma siguiente" onClick={() => seek(current.current + 1)}>→</button>
            <input aria-label="Fotograma" type="range" min={0} max={count - 1} value={visible} disabled={!ready || busy} onChange={(e) => seek(Number(e.target.value))} /><output aria-live="off">{String(visible + 1).padStart(2, "0")} / {count}</output>
            <label className={styles.check}><input type="checkbox" checked={ghosts} disabled={count < 2} onChange={(e) => { setGhosts(e.target.checked); setPlaying(false); }} /> Papel cebolla</label>
          </div>
          <div ref={filmRow} className={styles.filmScroll} role="group" aria-label="Todos los fotogramas, como se guardan"><div><canvas ref={strip} aria-label="Tira de fotogramas" />{count > 1 && film.length === count && film.map((cell, i) => <button key={i} type="button" style={cell} title={`Fotograma ${i + 1}`} aria-label={`Ver el fotograma ${i + 1}`} aria-pressed={i === visible} disabled={!ready || busy} onClick={() => seek(i)} onContextMenu={(e) => frameMenu(e, i)}>{beats[i]!.hold > 1 && <small>× {beats[i]!.hold}</small>}</button>)}</div></div>
      <p role="status" aria-label="Estado del laboratorio" className={styles.status}>{status}</p>
      {narrow && <div className={styles.stack}>{panels.map(({ id, title, render }) => <section key={id} aria-label={title}><h2>{title}</h2>{render()}</section>)}</div>}
      <footer className={styles.footer}><p>Todo se calcula en tu navegador, sin IA generativa. Los modelos y las hojas de prueba son libres: <a href="/assets/lab/pixel-character/README.md">créditos y licencias</a>.</p></footer>
    </section>
  </main>;
}
