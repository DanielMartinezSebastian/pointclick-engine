"use client";
// The studio over a game: its windows, and the pieces that are moved with the mouse. It goes in `studio` of `GameViewport`.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { useThree } from "@react-three/fiber";
import type { OrthographicCamera } from "three";
import { getSceneState, useSceneStore, type GameScene } from "@pointclick-engine/engine-core";
import { getDeclaredScene, getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { setStudioOverrides, useStudioOverrides, type StudioOverrides, type StudioProps } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ACCEPT } from "../pixel/loadModel";
import { PALETTE_NAMES, SHEETS, STYLES, type Settings } from "../pixel/settings";
import { createStudioApi } from "../api";
import { failed, type Result } from "../result";
import { createDrawer } from "../stage/drawer";
import { gridOf } from "../stage/native";
import { openZip } from "../stage/pack";
import { createStage, type Piece, type Stage } from "../stage/stage";
import { look, roomPoint } from "./eye";
import { STYLE } from "./style";
import { Window } from "./Window";

/** Any room of the game, as it was written. */
function roomOf(id: string) { const room = getDeclaredScene(id) as Partial<GameScene> | undefined; return room?.ground ? { ground: room.ground, pixelArt: room.pixelArt } : null; }

/** The stage of the game that is open: the part in the canvas and the one in the page share it, and so does whoever gives it orders. */
let open: Stage | null = null;
export function getStage(): Stage {
  open ??= createStage({ scene: () => { const { sceneId, scene } = getSceneState(); return { id: sceneId, scene }; }, onScene: (tell) => useSceneStore.subscribe((now, before) => { if (now.sceneId !== before.sceneId) tell(); }), sceneById: roomOf, pose: (poses) => getSceneAnimationState().setPoses(poses) }, createDrawer());
  return open;
}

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
  useEffect(() => { const timer = setInterval(() => getStage().tick(), 1000 / 24); return () => clearInterval(timer); }, []);
  return null;
}

const Range = ({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void }) => (
  <label className="pce-studio-range"><span>{label}</span><input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /><output>{Math.round(value * 100) / 100}{unit}</output></label>
);
const Check = ({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) => <label className="pce-studio-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
const LAYERS: [Exclude<keyof StudioOverrides, "quality">, string][] = [["lights", "Luces"], ["shadows", "Sombras"], ["atmosphere", "Atmósfera"], ["sky", "Luna y estrellas"], ["weather", "Lluvia y niebla"], ["particles", "Partículas"], ["cameraEffects", "Efectos de cámara"], ["time", "Tiempo en marcha"]];

/** Over the game: the windows. */
export function Page({ sceneId }: StudioProps) {
  const stage = useMemo(getStage, []), { pieces, selected, busy, clips } = useSyncExternalStore(stage.subscribe, stage.getState, stage.getState), here = pieces.filter((piece) => piece.scene === sceneId), piece = here.find(({ id }) => id === selected);
  const overrides = useStudioOverrides(), [said, setSaid] = useState(""), [moving, setMoving] = useState(true), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null);
  useEffect(hold, []);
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
  const download = () => tell(stage.zip().then((made) => {
    if (made.ok) { const url = URL.createObjectURL(new Blob([made.value as BlobPart], { type: "application/zip" })), a = document.createElement("a"); a.href = url; a.download = `studio-${sceneId}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); }
    return made;
  }));
  const change = (patch: Parameters<Stage["change"]>[1]) => { if (piece) tell(stage.change(piece.id, patch)); }, draw = (settings: Partial<Settings>) => change({ settings });

  useEffect(() => {
    const drag = (e: DragEvent) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); setOver(e.type !== "dragleave" && e.type !== "drop"); if (e.type === "drop") bring([...e.dataTransfer.files]); };
    const paste = (e: ClipboardEvent) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); bring(files); } };
    const kinds = ["dragenter", "dragover", "dragleave", "drop"] as const; kinds.forEach((kind) => window.addEventListener(kind, drag)); window.addEventListener("paste", paste);
    return () => { kinds.forEach((kind) => window.removeEventListener(kind, drag)); window.removeEventListener("paste", paste); };
  });

  // ── With the mouse, over the room ──
  const held = useRef<{ id: string; dx: number; dy: number } | null>(null), [columns, rows] = gridOf(getSceneState().scene), poses = getSceneAnimationState().poses;
  const under = (x: number, y: number): Piece | undefined => here.filter(({ id, hidden, locked }) => { const rect = poses[`studio:${id}`]?.rect; return !hidden && !locked && rect && x >= rect[0] * columns && x <= (rect[0] + rect[2]) * columns && y >= rect[1] * rows && y <= (rect[1] + rect[3]) * rows; }).sort((a, b) => (b.depthRow ?? b.y) - (a.depthRow ?? a.y))[0];
  const grab = (e: ReactPointerEvent) => { const at = roomPoint(e.clientX, e.clientY), found = at && under(at.x, at.y); stage.select(found?.id ?? null); if (!found) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { id: found.id, dx: found.x - at.x, dy: found.y - at.y }; };
  const drag = (e: ReactPointerEvent) => { const from = held.current, at = from && roomPoint(e.clientX, e.clientY); if (from && at) tell(stage.change(from.id, { x: Math.round(at.x + from.dx), y: Math.round(at.y + from.dy) })); };
  const drop = () => { held.current = null; };

  if (typeof document === "undefined") return null;
  return createPortal(<div className="pce-studio" data-over={over || undefined}>
    <style>{STYLE}</style>
    {moving && here.length > 0 && <div className="pce-studio-hands" data-testid="studio-hands" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} />}
    <Window id="scene" title="Escena" at={[12, 56]}>
      <button type="button" className="pce-studio-main" onClick={() => file.current?.click()}>Importar modelo o imagen</button>
      <input ref={file} type="file" multiple hidden accept={ACCEPT} aria-label="Archivos de la pieza" onChange={(e) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <p>También puedes arrastrarlo aquí o pegarlo. Con el ZIP del estudio, sigues donde lo dejaste.</p>
      {here.length > 0 && <Check label="Mover piezas con el ratón" value={moving} onChange={setMoving} />}
      <ul>{here.map((one) => <li key={one.id} data-selected={one.id === selected || undefined}>
        <button type="button" aria-pressed={one.id === selected} onClick={() => stage.select(one.id)}>{one.name}{busy.includes(one.id) ? " …" : ""}</button>
        <button type="button" aria-label={one.hidden ? `Mostrar ${one.name}` : `Ocultar ${one.name}`} aria-pressed={one.hidden} onClick={() => tell(stage.change(one.id, { hidden: !one.hidden }))}>{one.hidden ? "○" : "●"}</button>
        <button type="button" aria-label={`Quitar ${one.name}`} onClick={() => tell(stage.remove(one.id))}>×</button>
      </li>)}</ul>
      {pieces.length > 0 && <button type="button" onClick={download}>Descargar todo (ZIP)</button>}
      {said && <p role="alert">{said}</p>}
    </Window>
    {piece && <Window id="piece" title="Pieza" at={[-280, 108]}>
      <Range label="Altura" unit=" px" min={4} max={rows} value={piece.height} onChange={(height) => change({ height })} />
      <Range label="Giro" unit="°" min={0} max={359} value={piece.angle} onChange={(angle) => change({ angle })} />
      <Range label="Vista desde arriba" unit="°" min={0} max={60} value={piece.settings.elevation} onChange={(elevation) => draw({ elevation })} />
      <Range label="Columna" min={0} max={columns} value={piece.x} onChange={(x) => change({ x })} />
      <Range label="Fila del pie" min={0} max={rows + 40} value={piece.y} onChange={(y) => change({ y })} />
      <Check label="Profundidad propia" value={piece.depthRow !== undefined} onChange={(own) => change({ depthRow: own ? piece.y : undefined })} />
      {piece.depthRow !== undefined && <Range label="Fila de profundidad" min={0} max={rows + 40} value={piece.depthRow} onChange={(depthRow) => change({ depthRow })} />}
      {(clips[piece.id]?.length ?? 0) > 0 && <label className="pce-studio-pick"><span>Movimiento</span><select aria-label="Movimiento" value={piece.settings.frames > 1 ? piece.settings.clip : ""} onChange={(e) => draw(e.target.value ? { clip: e.target.value, frames: 8 } : { frames: 1 })}><option value="">Quieta</option>{clips[piece.id]!.map((clip) => <option key={clip} value={clip}>{clip.replace(/^\d+:/, "")}</option>)}</select></label>}
      <Check label="Bloqueada" value={piece.locked} onChange={(locked) => change({ locked })} />
    </Window>}
    {piece && <Window id="pixels" title="Pixelado" at={[-556, 108]} open={false}>
      <label className="pce-studio-pick"><span>Estilo</span><select aria-label="Estilo" defaultValue="" key={piece.id} onChange={(e) => tell(stage.style(piece.id, e.target.value))}><option value="" disabled>Elige uno…</option>{STYLES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label className="pce-studio-pick"><span>Colores</span><select aria-label="Colores" value={piece.settings.palette} onChange={(e) => draw({ palette: e.target.value as Settings["palette"] })}>{Object.entries(PALETTE_NAMES).map(([id, name]) => <option key={id} value={id}>{id === "custom" ? "Los de esta sala" : name}</option>)}</select></label>
      <label className="pce-studio-pick"><span>Contorno</span><select aria-label="Contorno" value={piece.settings.outline} onChange={(e) => draw({ outline: e.target.value as Settings["outline"] })}><option value="none">Sin contorno</option><option value="outside">Por fuera</option><option value="inside">Por dentro</option></select></label>
      {piece.kind === "model" ? <>
        <Range label="Tonos de luz" min={2} max={8} value={piece.settings.shadeBands} onChange={(shadeBands) => draw({ shadeBands })} />
        <Range label="De dónde viene la luz" unit="°" min={-180} max={180} value={piece.settings.light} onChange={(light) => draw({ light })} />
        <Range label="Luz principal" unit=" %" min={0} max={200} value={piece.settings.keyLight} onChange={(keyLight) => draw({ keyLight })} />
        <Range label="Relleno" unit=" %" min={0} max={200} value={piece.settings.fillLight} onChange={(fillLight) => draw({ fillLight })} />
        <Range label="Líneas interiores" unit=" %" min={0} max={100} value={piece.settings.innerLines} onChange={(innerLines) => draw({ innerLines })} />
      </> : <>
        <Check label="Quitar el fondo" value={piece.settings.cutout} onChange={(cutout) => draw({ cutout })} />
        <label className="pce-studio-pick"><span>Hoja de sprites</span><select aria-label="Hoja de sprites" value={piece.settings.sheet} onChange={(e) => draw({ sheet: e.target.value as Settings["sheet"] })}>{Object.entries(SHEETS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </>}
      <Range label="Brillo" min={-100} max={100} value={piece.settings.brightness} onChange={(brightness) => draw({ brightness })} />
      <Range label="Saturación" min={-100} max={100} value={piece.settings.saturation} onChange={(saturation) => draw({ saturation })} />
      <Check label="Trama" value={piece.settings.dither} onChange={(dither) => draw({ dither })} />
    </Window>}
    <Window id="view" title="Vista de trabajo" at={[-280, 64]} open={false}>
      {LAYERS.map(([key, label]) => <Check key={key} label={label} value={overrides[key] !== false} onChange={(on) => setStudioOverrides({ [key]: on })} />)}
      <Check label="Calidad baja, para ir ligero" value={overrides.quality === "low"} onChange={(low) => setStudioOverrides({ quality: low ? "low" : null })} />
    </Window>
  </div>, document.body);
}
