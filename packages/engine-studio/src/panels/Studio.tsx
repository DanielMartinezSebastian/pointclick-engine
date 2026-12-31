"use client";
// The studio over a game: its windows, and the pieces that are moved with the mouse. It goes in `studio` of `GameViewport`.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { useThree } from "@react-three/fiber";
import type { OrthographicCamera } from "three";
import { getSceneState, useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { getConditionContext, getDeclaredScene, getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { editorAsked, setStudioOverrides, getStudioGame, getStudioOverrides, useStudioGame, useStudioOverrides, type StudioProps } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ACCEPT } from "../pixel/loadModel";
import { PALETTE_NAMES, SHEETS, STYLES, type Settings } from "../pixel/settings";
import { createStudioApi } from "../api";
import { createEditorApi } from "../editor/api";
import { commandsOf, LAYERS, pressed, runCommand, type Desk } from "../editor/commands";
import { getWorkView, resetWorkView, setWorkView, useWorkView } from "../editor/view";
import { done, failed, type Result } from "../result";
import { createDrawer } from "../stage/drawer";
import { gridOf } from "../stage/native";
import { openZip } from "../stage/pack";
import { roomLightAt } from "../stage/roomLight";
import { createStage, type Piece, type Stage } from "../stage/stage";
import { DebugPanel } from "./DebugWindow";
import { fitted, look, moveZoom, roomPoint, zoomTo } from "./eye";
import { MenuBar } from "./MenuBar";
import { setMeasured } from "../perf/meter";
import { PerfPanel } from "./PerfWindow";
import { STYLE } from "./style";
import { Window } from "./Window";
import { useWords } from "./words";

/** Any room of the game, as it was written. */
function roomOf(id: string) { const room = getDeclaredScene(id) as Partial<GameScene> | undefined; return room?.ground ? { ground: room.ground, pixelArt: room.pixelArt } : null; }

/** The stage of the game that is open: the part in the canvas and the one in the page share it, and so does whoever gives it orders. */
let open: Stage | null = null;
export function getStage(): Stage {
  open ??= createStage({ scene: () => { const { sceneId, scene } = getSceneState(); return { id: sceneId, scene }; }, onScene: (tell) => useSceneStore.subscribe((now, before) => { if (now.sceneId !== before.sceneId) tell(); }), sceneById: roomOf, pose: (poses) => getSceneAnimationState().setPoses(poses), light: (place) => roomLightAt(getSceneState().scene.lighting, place, getConditionContext()) }, createDrawer());
  return open;
}

/** Zooms that make the game bigger in this window. */
function zoomsNow(): number[] { const own = fitted(); return own ? [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32].filter((n) => n > own).slice(0, 8) : []; }

let users = 0;
/** Keeps the stage while somebody uses it. React takes a component away and brings it back at once while developing: that is not leaving. */
function hold() {
  users++;
  return () => { users--; setTimeout(() => { if (users) return; open?.dispose(); open = null; }, 500); };
}

/** Inside the canvas: how it is looked at, and the pieces that move. */
export function Scene(_: StudioProps) {
  const camera = useThree((s) => s.camera), gl = useThree((s) => s.gl), scene = useThree((s) => s.scene);
  useEffect(() => { look(camera as OrthographicCamera, gl, scene); return () => look(null); }, [camera, gl, scene]);
  useEffect(() => { setMeasured(gl, scene); return () => setMeasured(null); }, [gl, scene]);
  useEffect(() => { const timer = setInterval(() => getStage().tick(), 1000 / 24); return () => clearInterval(timer); }, []);
  return null;
}

const Range = ({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void }) => (
  <label className="pce-studio-range"><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /><output>{Math.round(value * 100) / 100}{unit}</output></label>
);
const Check = ({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) => <label className="pce-studio-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;

/** Over the game: the windows. */
export function Page({ sceneId }: StudioProps) {
  const stage = useMemo(getStage, []), { pieces, selected, busy, clips, undo, redo } = useSyncExternalStore(stage.subscribe, stage.getState, stage.getState), here = pieces.filter((piece) => piece.scene === sceneId), piece = here.find(({ id }) => id === selected);
  const game = useStudioGame(), overrides = useStudioOverrides(), [said, setSaid] = useState(""), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null);
  const t = useWords(), folding = { fold: t("Plegar"), unfold: t("Abrir"), close: t("Cerrar") }, view = useWorkView(), { zoom, grid, hands: moving } = view, lines = useRef<HTMLDivElement>(null);
  /** Whole pixels of the screen for each one of the game, from the first that is bigger than what is seen. */
  const [zooms, setZooms] = useState<number[]>([]), measure = () => setZooms(zoomsNow());
  useEffect(hold, []);
  useEffect(() => { zoomTo(zoom || null); }, [zoom, sceneId]);
  useEffect(() => () => { zoomTo(null); resetWorkView(); }, []);
  // The grid goes with the camera of the game, that moves by itself.
  useEffect(() => {
    if (!grid) return; let request = 0;
    const follow = () => { const at = roomPoint(0, 0), line = lines.current; if (at && line) { line.style.backgroundSize = `${at.pixel}px ${at.pixel}px`; line.style.backgroundPosition = `${-(at.x % 1) * at.pixel}px ${-(at.y % 1) * at.pixel}px`; line.hidden = at.pixel < 5; } request = requestAnimationFrame(follow); };
    follow(); return () => cancelAnimationFrame(request);
  }, [grid]);
  useEffect(() => { const api = window.__studio = createStudioApi(stage); return () => { if (window.__studio === api) delete window.__studio; }; }, [stage]);
  /** What went wrong is told; what went well can be seen. */
  const tell = (answer: Result<unknown> | Promise<Result<unknown>>) => { void Promise.resolve(answer).then((result) => setSaid(result.ok ? "" : [result.error.message, result.error.hint].filter(Boolean).join(" "))); };
  /** A model, a picture, or a ZIP that came out of here. */
  const bring = (files: readonly File[]) => {
    if (!files.length) return;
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

  // ── The editor: the same, and more, from its bar, its keys and its orders ──
  const editor = editorAsked(typeof window === "undefined" ? "" : window.location.search);
  useEffect(() => {
    if (!editor) return; const root = document.documentElement;
    // The game leaves it room (`--pce-editor-bar`), and measures itself again.
    root.style.setProperty("--pce-editor-bar", "32px"); return () => { root.style.removeProperty("--pce-editor-bar"); };
  }, [editor]);
  const desk: Desk = {
    t, stage, sceneId, view, setView: setWorkView, overrides, setOverrides: setStudioOverrides, game, zooms, pick: () => file.current?.click(), fetch: (args) => createStudioApi(stage).open(args as { url: string }),
    download: () => save(), leave: () => { const url = new URL(window.location.href); url.searchParams.delete("editor"); window.location.assign(url); },
    copy: async (text) => { try { await navigator.clipboard.writeText(text); setSaid(t("Copiado.")); return done(text); } catch { setSaid(t("No se ha podido copiar.")); return done(text); } },
  }, desks = useRef(desk);
  useEffect(() => { desks.current = desk; });
  const order = (id: string) => { setSaid(""); void runCommand(commandsOf(desks.current), id).then((result) => { if (!result.ok) setSaid([result.error.message, result.error.hint].filter(Boolean).join(" ")); }); };
  useEffect(() => {
    if (!editor) return;
    // An order just after another finds what that one left: the desk is always today's, and not that of the last drawing.
    const api = window.__editor = createEditorApi(() => ({ ...desks.current, view: getWorkView(), overrides: getStudioOverrides(), game: getStudioGame(), zooms: zoomsNow(), sceneId: getSceneState().sceneId }));
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("textarea, [contenteditable], select, input:not([type=range]):not([type=checkbox])")) return;
      const command = commandsOf(desks.current).find(({ keys }) => keys && pressed(keys, e)); if (!command) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) order(command.id);
    };
    window.addEventListener("keydown", key, true); return () => { window.removeEventListener("keydown", key, true); if (window.__editor === api) delete window.__editor; };
  }, [editor]);

  useEffect(() => {
    if (editor) return;
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (e.target instanceof HTMLElement && e.target.closest("textarea, [contenteditable], input:not([type=range]):not([type=checkbox])"))) return;
      const again = e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey); if (!again && e.key.toLowerCase() !== "z") return; e.preventDefault(); tell(again ? stage.redo() : stage.undo());
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    const drag = (e: DragEvent) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); setOver(e.type !== "dragleave" && e.type !== "drop"); if (e.type === "drop") bring([...e.dataTransfer.files]); };
    const paste = (e: ClipboardEvent) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); bring(files); } };
    const kinds = ["dragenter", "dragover", "dragleave", "drop"] as const; kinds.forEach((kind) => window.addEventListener(kind, drag)); window.addEventListener("paste", paste);
    return () => { kinds.forEach((kind) => window.removeEventListener(kind, drag)); window.removeEventListener("paste", paste); };
  });

  // ── With the mouse, over the room ──
  const held = useRef<{ id: string; dx: number; dy: number } | null>(null), walked = useRef<{ x: number; y: number } | null>(null),
    /** With the middle button, the piece turns: from where, and where to. It is drawn as fast as it can be, and no faster. */
    turned = useRef<{ id: string; x: number; y: number; angle: number; elevation: number; to: { angle: number; elevation: number } | null; drawing: boolean } | null>(null), [columns, rows] = gridOf(getSceneState().scene), poses = getSceneAnimationState().poses;
  const under = (x: number, y: number): Piece | undefined => here.filter(({ id, hidden, locked }) => { const rect = poses[`studio:${id}`]?.rect; return !hidden && !locked && rect && x >= rect[0] * columns && x <= (rect[0] + rect[2]) * columns && y >= rect[1] * rows && y <= (rect[1] + rect[3]) * rows; }).sort((a, b) => (b.depthRow ?? b.y) - (a.depthRow ?? a.y))[0];
  const grab = (e: ReactPointerEvent) => {
    const at = roomPoint(e.clientX, e.clientY), found = moving && e.button < 2 && at && under(at.x, at.y); e.currentTarget.setPointerCapture(e.pointerId);
    if (found && e.button === 1) { stage.select(found.id); turned.current = { id: found.id, x: e.clientX, y: e.clientY, angle: found.angle, elevation: found.settings.elevation, to: null, drawing: false }; return; }
    if (!found) { if (e.button === 0) stage.select(null); if (e.button < 2) walked.current = { x: e.clientX, y: e.clientY }; return; }
    stage.select(found.id); held.current = { id: found.id, dx: found.x - at.x, dy: found.y - at.y };
  };
  const turn = async (from: NonNullable<typeof turned.current>) => {
    if (from.drawing) return; from.drawing = true;
    while (from.to) { const { angle, elevation } = from.to, flat = stage.getState().pieces.find(({ id }) => id === from.id)?.kind === "picture"; from.to = null; tell(await stage.change(from.id, { angle, ...(flat ? {} : { settings: { elevation } }) }, true)); }
    from.drawing = false; if (turned.current !== from) void stage.finish(from.id);
  };
  const drag = (e: ReactPointerEvent) => {
    const round = turned.current; if (round) { round.to = { angle: (((Math.round(round.angle + (e.clientX - round.x) * 0.6)) % 360) + 360) % 360, elevation: Math.max(-85, Math.min(85, Math.round(round.elevation + (e.clientY - round.y) * 0.4))) }; void turn(round); return; }
    const step = walked.current; if (step) { moveZoom(e.clientX - step.x, e.clientY - step.y); walked.current = { x: e.clientX, y: e.clientY }; return; } const from = held.current, at = from && roomPoint(e.clientX, e.clientY); if (from && at) tell(stage.change(from.id, { x: Math.round(at.x + from.dx), y: Math.round(at.y + from.dy) }));
  };
  const drop = () => { const round = turned.current; if (round && !round.drawing && stage.getState().pieces.some(({ id }) => id === round.id)) void stage.finish(round.id); held.current = walked.current = turned.current = null; };

  const shown = (id: string) => !editor || !view.closed.includes(id), away = editor ? (id: string) => setWorkView({ closed: [...view.closed, id] }) : undefined;

  if (typeof document === "undefined") return null;
  return createPortal(<div className="pce-studio" data-page-cursor data-over={over || undefined} data-drop={t("Suéltalo aquí")}>
    <style>{STYLE}</style>
    <input ref={file} type="file" multiple hidden accept={ACCEPT} aria-label={t("Archivos de la pieza")} onChange={(e) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
    {editor && <MenuBar commands={commandsOf(desk)} run={order} onOpen={measure} t={t} status={said || [game?.rooms.find(({ id }) => id === sceneId)?.label ?? sceneId, piece?.name, zoom ? `× ${zoom}` : ""].filter(Boolean).join(" · ")} />}
    {grid && <div ref={lines} className="pce-studio-grid" hidden />}
    {((moving && here.length > 0) || zoom > 0) && <div className="pce-studio-hands" data-testid="studio-hands" onPointerDown={grab} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />}
    {shown("scene") && <Window words={folding} onClose={away} id="scene" title={t("Escena")} at={[12, 56]}>
      <button type="button" className="pce-studio-main" onClick={() => file.current?.click()}>{t("Importar modelo o imagen")}</button>
      <p>{t("También puedes arrastrarlo aquí o pegarlo. Con el ZIP del estudio, sigues donde lo dejaste.")}</p>
      {here.length > 0 && <Check label={t("Mover piezas con el ratón")} value={moving} onChange={(hands) => setWorkView({ hands })} />}
      {here.length > 0 && moving && <p>{t("Arrastra una pieza para moverla. Con el botón central, gira.")}</p>}
      <ul>{here.map((one) => <li key={one.id} data-selected={one.id === selected || undefined}>
        <button type="button" aria-pressed={one.id === selected} onClick={() => stage.select(one.id)}>{one.name}{busy.includes(one.id) ? " …" : ""}</button>
        <button type="button" aria-label={one.hidden ? `${t("Mostrar")} ${one.name}` : `${t("Ocultar")} ${one.name}`} aria-pressed={one.hidden} onClick={() => tell(stage.change(one.id, { hidden: !one.hidden }))}>{one.hidden ? "○" : "●"}</button>
        <button type="button" aria-label={`${t("Quitar")} ${one.name}`} onClick={() => tell(stage.remove(one.id))}>×</button>
      </li>)}</ul>
      {(undo || redo) && <div className="pce-studio-two"><button type="button" disabled={!undo} title="Ctrl+Z" onClick={() => tell(stage.undo())}>{t("Deshacer")}</button><button type="button" disabled={!redo} title="Ctrl+Shift+Z" onClick={() => tell(stage.redo())}>{t("Rehacer")}</button></div>}
      {pieces.length > 0 && <button type="button" onClick={download}>{t("Descargar todo (ZIP)")}</button>}
      {said && !editor && <p role="alert">{said}</p>}
    </Window>}
    {piece && shown("piece") && <Window words={folding} onClose={away} id="piece" title={t("Pieza")} at={[-280, 108]}>
      <Range label={t("Altura")} unit=" px" min={4} max={rows} value={piece.height} onChange={(height) => change({ height })} />
      <Range label={t("Giro")} unit="°" min={0} max={359} value={piece.angle} onChange={(angle) => change({ angle })} />
      <Range label={t("Vista desde arriba")} unit="°" min={-85} max={85} value={piece.settings.elevation} onChange={(elevation) => draw({ elevation })} />
      <Range label={t("Columna")} min={0} max={columns} value={piece.x} onChange={(x) => change({ x })} />
      <Range label={t("Fila del pie")} min={0} max={rows + 40} value={piece.y} onChange={(y) => change({ y })} />
      <Check label={t("Profundidad propia")} value={piece.depthRow !== undefined} onChange={(own) => change({ depthRow: own ? piece.y : undefined })} />
      {piece.depthRow !== undefined && <Range label={t("Fila de profundidad")} min={0} max={rows + 40} value={piece.depthRow} onChange={(depthRow) => change({ depthRow })} />}
      {(clips[piece.id]?.length ?? 0) > 0 && <label className="pce-studio-pick"><span>{t("Movimiento")}</span><select aria-label={t("Movimiento")} value={piece.settings.frames > 1 ? piece.settings.clip : ""} onChange={(e) => draw(e.target.value ? { clip: e.target.value, frames: 8 } : { frames: 1 })}><option value="">{t("Quieta")}</option>{clips[piece.id]!.map((clip) => <option key={clip} value={clip}>{clip.replace(/^\d+:/, "")}</option>)}</select></label>}
      <Check label={t("Reacciona a la luz de la sala")} value={Boolean(piece.lit)} onChange={(lit) => change({ lit })} />
      <Check label={t("Bloqueada")} value={piece.locked} onChange={(locked) => change({ locked })} />
    </Window>}
    {piece && shown("pixels") && <Window words={folding} onClose={away} id="pixels" title={t("Pixelado")} at={[-556, 108]} open={false}>
      <label className="pce-studio-pick"><span>{t("Estilo")}</span><select aria-label={t("Estilo")} defaultValue="" key={piece.id} onChange={(e) => tell(stage.style(piece.id, e.target.value))}><option value="" disabled>{t("Elige uno…")}</option>{STYLES.map(({ id, name }) => <option key={id} value={id}>{t(name)}</option>)}</select></label>
      <label className="pce-studio-pick"><span>{t("Colores")}</span><select aria-label={t("Colores")} value={piece.settings.palette} onChange={(e) => draw({ palette: e.target.value as Settings["palette"] })}>{Object.entries(PALETTE_NAMES).map(([id, name]) => <option key={id} value={id}>{t(id === "custom" ? "Los de esta sala" : name)}</option>)}</select></label>
      <label className="pce-studio-pick"><span>{t("Contorno")}</span><select aria-label={t("Contorno")} value={piece.settings.outline} onChange={(e) => draw({ outline: e.target.value as Settings["outline"] })}><option value="none">{t("Sin contorno")}</option><option value="outside">{t("Por fuera")}</option><option value="inside">{t("Por dentro")}</option></select></label>
      {piece.lit && <p>{t("La sombrean las luces del juego, también cuando cambian. Para darle una luz fija, quita «Reacciona a la luz de la sala».")}</p>}
      {piece.kind === "model" ? <>
        {!piece.lit && <>
        <Range label={t("Tonos de luz")} min={2} max={8} value={piece.settings.shadeBands} onChange={(shadeBands) => draw({ shadeBands })} />
        <Range label={t("De dónde viene la luz")} unit="°" min={-180} max={180} value={piece.settings.light} onChange={(light) => draw({ light })} />
        <Range label={t("Luz principal")} unit=" %" min={0} max={200} value={piece.settings.keyLight} onChange={(keyLight) => draw({ keyLight })} />
        <Range label={t("Relleno")} unit=" %" min={0} max={200} value={piece.settings.fillLight} onChange={(fillLight) => draw({ fillLight })} />
        </>}
        <Range label={t("Contraluz")} unit=" %" min={0} max={100} value={piece.settings.rimLight} onChange={(rimLight) => draw({ rimLight })} />
        <Range label={t("Líneas interiores")} unit=" %" min={0} max={100} value={piece.settings.innerLines} onChange={(innerLines) => draw({ innerLines })} />
      </> : <>
        <Check label={t("Quitar el fondo")} value={piece.settings.cutout} onChange={(cutout) => draw({ cutout })} />
        <label className="pce-studio-pick"><span>{t("Hoja de sprites")}</span><select aria-label={t("Hoja de sprites")} value={piece.settings.sheet} onChange={(e) => draw({ sheet: e.target.value as Settings["sheet"] })}>{Object.entries(SHEETS).map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}</select></label>
      </>}
      <Range label={t("Brillo")} min={-100} max={100} value={piece.settings.brightness} onChange={(brightness) => draw({ brightness })} />
      <Range label={t("Saturación")} min={-100} max={100} value={piece.settings.saturation} onChange={(saturation) => draw({ saturation })} />
      <Check label={t("Trama")} value={piece.settings.dither} onChange={(dither) => draw({ dither })} />
      {!piece.lit && <><div className="pce-studio-two"><button type="button" onClick={() => tell(stage.light(piece.id))}>{t("Teñir con la luz de la sala")}</button><button type="button" disabled={piece.settings.tint.every((n) => n === 1)} onClick={() => tell(stage.light(piece.id, false))}>{t("Sin teñir")}</button></div>
      <p>{t("La luz se queda pintada: si la mueves, vuelve a teñirla.")}</p></>}
    </Window>}
    {game && shown("debug") && <Window words={folding} onClose={away} id="debug" title={t("Debug")} at={[12, -84]} open={false}><DebugPanel game={game} /></Window>}
    {shown("perf") && <Window words={folding} onClose={away} id="perf" title={t("Rendimiento")} at={[12, -44]} open={false}><PerfPanel tell={(answer) => tell(answer)} /></Window>}
    {shown("view") && <Window words={folding} onClose={away} id="view" title={t("Vista de trabajo")} at={[-280, 64]} open={false}>
      <label className="pce-studio-pick"><span>{t("Zoom")}</span><select aria-label={t("Zoom")} value={zoom} onPointerDown={measure} onFocus={measure} onChange={(e) => setWorkView({ zoom: Number(e.target.value) })}><option value={0}>{t("Ajustado")}</option>{[...new Set([...zooms, ...(zoom ? [zoom] : [])])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>× {n}</option>)}</select></label>
      {zoom > 0 && <p>{t("Arrastra el fondo, o con el botón central, para moverte.")}</p>}
      <Check label={t("Cuadrícula de píxeles")} value={grid} onChange={(on) => setWorkView({ grid: on })} />
      {LAYERS.map(([key, label]) => <Check key={key} label={t(label)} value={overrides[key] !== false} onChange={(on) => setStudioOverrides({ [key]: on })} />)}
      <Check label={t("Calidad baja, para ir ligero")} value={overrides.quality === "low"} onChange={(low) => setStudioOverrides({ quality: low ? "low" : null })} />
    </Window>}
  </div>, document.body);
}
