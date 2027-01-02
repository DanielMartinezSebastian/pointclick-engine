"use client";
// The drawing table: a sprite as big as there is room for it, over its room or without it, with its tools at one side and its frames below. And its panels: what can be drawn on, and the colours and layers.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { MOST_PAPER, PAPERS } from "../editor/drawCommands";
import type { LayerView } from "../editor/layers";
import type { Easel } from "../paint/easel";
import { countPainted, layerOf } from "../paint/layers";
import { pixelsOf, viewOf, type Point } from "../paint/paint";
import { beatsOf, LONGEST_HOLD } from "../paint/timeline";
import { LAYERS, paletteColors, type Layer } from "../pixel/settings";
import type { Result } from "../result";
import type { Spotted } from "../stage/easelOf";
import { trimmed } from "../stage/native";
import type { Inspected, Piece, Stage } from "../stage/stage";
import type { Rect } from "../pixel/sheet";
import { Strip } from "./AssetWindow";
import { Check, PaletteEditor, Pick, Range } from "./controls";
import type { OpenMenu } from "./ContextMenu";
import { BACKS, getDrawing, setDrawing, useDrawing, type Back } from "./drawing";
import { lookAtPixel, roomBehind } from "./eye";
import { arrowMoves, BrushSettings, Chosen, LayerList, opensMenu, PIXEL_MENU, ToolBar, TOOLS, useBrush, useEasel, withGhosts, withLive, type Tool } from "./painting";
import { useWords } from "./words";

type Tell = (answer: Result<unknown> | Promise<Result<unknown>>) => void;
type Run = (id: string, args?: Record<string, unknown>) => void;
const MOST = 48;
/** The layer of a piece that is painted on. */
const paintedOf = (piece: Piece, easel: Easel<Spotted>): Layer => (layerOf(piece.paint, easel.getState().layer)?.relief ? "normal" : piece.lit ? "albedo" : "final");
export function pickTool(tool: Tool): void { setDrawing({ tool, ...(tool === "look" ? {} : { layer: null, playing: false }) }); }

/** In the middle. */
export function DrawTable({ stage, easel, piece, frame, onFrame, room, run, onMenu, tell }: { stage: Stage; easel: Easel<Spotted>; piece: Piece | undefined; frame: number; onFrame: (index: number) => void; /** What its room is called. */ room: string; run: Run; onMenu: OpenMenu; tell: Tell }) {
  const t = useWords(), { back, zoom } = useDrawing();
  return <section className="pce-studio-draw" aria-label={t("Mesa de dibujo")} data-testid="draw-table">
    <header><button type="button" onClick={() => run("draw.back")}>← {t("Volver a la escena")}</button>{piece ? <p><strong>{piece.name}</strong> · {t("solo está en")} {room}</p> : <p>{t("Elige qué quieres dibujar")}</p>}
      {piece && <><label><span>{t("Fondo")}</span><select aria-label={t("Fondo")} value={back} onChange={(e) => setDrawing({ back: e.target.value as Back })}>{BACKS.map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}</select></label><span role="group" aria-label={t("Zoom")}><button type="button" aria-label={t("Alejar")} onClick={() => zoomBy(-1)}>−</button><button type="button" title={t("Verlo entero")} onClick={() => setDrawing({ zoom: 0, at: [0, 0] })}>{zoom ? `× ${zoom}` : t("Ajustado")}</button><button type="button" aria-label={t("Acercar")} onClick={() => zoomBy(1)}>＋</button></span></>}</header>
    {piece ? <Paper key={piece.id} stage={stage} easel={easel} piece={piece} frame={frame} onFrame={onFrame} run={run} onMenu={onMenu} tell={tell} /> : <div className="pce-studio-draw-none"><h2>{t("Elige qué quieres dibujar")}</h2><div><button type="button" onClick={() => run("draw.new")}><b>{t("Un sprite nuevo")}</b><span>{t("En blanco, del tamaño que digas.")}</span></button><button type="button" onClick={() => run("file.import")}><b>{t("Abrir un archivo")}</b><span>{t("Una imagen, una hoja de sprites, un .aseprite o un modelo 3D.")}</span></button></div><p>{t("O elige a la izquierda algo que ya esté en la sala.")}</p></div>}
  </section>;
}
/** How big it is seen now, also when it is as big as it can be. */
let seenAt = 4;
function zoomBy(step: number, [x, y]: readonly [number, number] = [0, 0]): void { const { at } = getDrawing(), from = seenAt, next = Math.max(1, Math.min(MOST, from + Math.sign(step) * Math.max(1, Math.round(from * 0.2)))), k = next / from; setDrawing({ zoom: next, at: [x - (x - at[0]) * k, y - (y - at[1]) * k] }); }

function Paper({ stage, easel, piece, frame: asked, onFrame, run, onMenu, tell }: { stage: Stage; easel: Easel<Spotted>; piece: Piece; frame: number; onFrame: (index: number) => void; run: Run; onMenu: OpenMenu; tell: Tell }) {
  const t = useWords(), drawing = useDrawing(), { tool, size, back, zoom, at, ghosts, playing, folded } = drawing, canvas = useRef<HTMLCanvasElement>(null), behind = useRef<HTMLCanvasElement>(null), viewer = useRef<HTMLDivElement>(null), [room, setRoom] = useState<{ x: number; y: number; width: number; height: number } | null>(null), [seenAs, setSeenAs] = useState<Omit<Inspected, "layers"> | null>(null), [box, setBox] = useState<readonly [number, number]>([600, 400]), [spot, setSpot] = useState<Point | null>(null), [turning, setTurning] = useState(0), /** What is drawn in all of its paper when it is laid on the table: what is looked at. Painting does not move it. */ [part, setPart] = useState<Rect | null>(null), looked = useRef("");
  const { settings } = piece, beats = beatsOf(piece), count = beats.length, index = Math.min(playing ? turning : asked, count - 1), target = useMemo(() => ({ id: piece.id, frame: index }), [piece.id, index]), { selection, of, mirror, layer: wanted } = useEasel(easel), relief = Boolean(layerOf(piece.paint, wanted)?.relief), layer = drawing.layer ?? (relief ? "normal" : piece.lit ? "albedo" : "final"), draw = useRef(() => {});
  // All of its paper is seen while it is here, and not only what is drawn.
  useLayoutEffect(() => { stage.wide(piece.id); draw.current(); return () => stage.wide(null); }, [stage, piece.id]);
  const brush = useBrush({ easel, target, tool, onTool: pickTool, size, redraw: () => draw.current(), eager: true, tell }), brushed = useRef(brush); useEffect(() => { brushed.current = brush; });
  const paint = useCallback(() => {
    const node = canvas.current, made = node && stage.inspect(piece.id, index); if (!node || !made) return; const { width, height, foot } = made, data = withLive({ ...made, data: made.layers[layer] }, brushed.current.live());
    if (ghosts && !playing && count > 1) { const [before, after] = [-1, 1].map((far) => { const other = stage.inspect(piece.id, (index + far + count) % count); return other && { ...other, data: other.layers[layer] }; }); withGhosts({ width, height, foot, data }, before, after); }
    const view = `${viewOf(piece)} ${piece.paper?.join()} ${width} ${height}`; if (looked.current !== view) { looked.current = view; const solid = piece.paper ? null : trimmed({ width, height, data: made.layers.final })?.box, room = 6; setPart(solid ? { x: Math.max(0, solid.x - room), y: Math.max(0, solid.y - room), width: Math.min(width, solid.width + room * 2), height: Math.min(height, solid.height + room * 2) } : { x: 0, y: 0, width, height }); }
    node.width = width; node.height = height; node.getContext("2d")!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
    setSeenAs((had) => (had && had.width === width && had.height === height && had.foot.x === foot.x && had.foot.y === foot.y ? had : { width, height, foot }));
    // Its paper is another one if what is seen of it changes.
  }, [stage, piece, layer, index, ghosts, playing, count]);
  useEffect(() => { draw.current = paint; paint(); }, [paint, piece]);
  useEffect(() => { if (!playing || count < 2) return; const timer = setTimeout(() => setTurning((index + 1) % count), (1000 * beats[index]!.hold) / settings.fps); return () => clearTimeout(timer); }, [playing, index, count, beats, settings.fps]);
  useEffect(() => { const node = viewer.current!, watch = new ResizeObserver(() => setBox([node.clientWidth, node.clientHeight])); watch.observe(node); node.focus({ preventScroll: true }); return () => watch.disconnect(); }, []);
  // Its room, without it, where it is: the camera goes there, and back to whom it follows afterwards.
  const shown = back === "dim" || back === "room", { x, y } = piece; useEffect(() => { lookAtPixel([x, y]); return () => lookAtPixel(null); }, [x, y]);
  useEffect(() => { if (!shown) return; const look = () => { const node = behind.current, made = node && document.visibilityState === "visible" ? roomBehind(node, piece.id) : null; setRoom((had) => (made && had && had.x === made.x && had.y === made.y && had.width === made.width && had.height === made.height ? had : made)); }, timer = setInterval(look, 300); look(); return () => clearInterval(timer); }, [shown, piece.id]);

  const on = part ?? { x: 0, y: 0, width: seenAs?.width ?? 1, height: seenAs?.height ?? 1 }, fit = seenAs ? Math.max(1, Math.min(MOST, Math.floor(Math.min((box[0] - 24) / on.width, (box[1] - 24) / on.height)))) : 4, k = zoom || fit, place = seenAs && { left: Math.round(box[0] / 2 + at[0] - (on.x + on.width / 2) * k), top: Math.round(box[1] / 2 + at[1] - (on.y + on.height / 2) * k), width: seenAs.width * k, height: seenAs.height * k }; useEffect(() => { seenAt = k; }, [k]);
  useEffect(() => { const node = viewer.current!, wheel = (e: WheelEvent) => { e.preventDefault(); const on = node.getBoundingClientRect(); if (e.deltaY) zoomBy(e.deltaY < 0 ? 1 : -1, [e.clientX - on.left - on.width / 2, e.clientY - on.top - on.height / 2]); }; node.addEventListener("wheel", wheel, { passive: false }); return () => node.removeEventListener("wheel", wheel); }, []);
  /** With the middle button, or looking, the paper is what moves. */
  const pulled = useRef<{ x: number; y: number; at: readonly [number, number] } | null>(null), down = (e: ReactPointerEvent) => { if (e.button === 1 || (e.button === 0 && tool === "look")) { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pulled.current = { x: e.clientX, y: e.clientY, at }; } else if (canvas.current) brush.down(e, canvas.current); };
  const move = (e: ReactPointerEvent) => { const from = pulled.current; if (from) setDrawing({ at: [from.at[0] + e.clientX - from.x, from.at[1] + e.clientY - from.y] }); else if (canvas.current) { const on = brush.move(e, canvas.current); setSpot((had) => (on && had && on[0] === had[0] && on[1] === had[1] ? had : on)); } }, up = () => { if (pulled.current) pulled.current = null; else brush.up(); };
  const seek = (next: number) => { setDrawing({ playing: false }); onFrame(next); }, touched = countPainted(piece.paint, piece, index), elsewhere = (piece.paint ?? []).some(({ pixels }) => Object.keys(pixels).some((view) => view !== viewOf(piece))), chosen = of === piece.id ? selection : null;

  return <>
    <ToolBar label={t("Herramientas")} t={t} tool={tool} onTool={pickTool} />
    <div ref={viewer} className="pce-studio-draw-paper" data-pixels data-back={back} data-tool={tool} tabIndex={0} role="group" aria-label={t("El dibujo, de cerca")} onPointerDownCapture={() => viewer.current?.focus({ preventScroll: true })} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setSpot(null)} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
      onContextMenu={(e) => { e.preventDefault(); if (opensMenu(tool)) onMenu(e, t("Píxeles"), PIXEL_MENU); }} onKeyDown={(e) => { const moved = arrowMoves(easel, target, e), found = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && TOOLS.find(([, , , key]) => key === e.key.toLowerCase()); if (moved) tell(moved); else if (found) pickTool(found[0]); else return; e.preventDefault(); e.stopPropagation(); }}>
      <canvas ref={behind} aria-hidden hidden={!shown || !room} className="pce-studio-draw-room" style={room && place && seenAs ? { left: place.left + (room.x - (x - seenAs.foot.x)) * k, top: place.top + (room.y - (y - seenAs.foot.y)) * k, width: room.width * k, height: room.height * k } : undefined} />
      <div className="pce-studio-paper" data-edged={piece.paper ? "" : undefined} style={place ?? undefined}><canvas ref={canvas} data-testid="draw-canvas" /><Chosen selection={chosen} picture={seenAs} mirror={mirror?.of === piece.id ? mirror.at : null} /></div>
      <p>{seenAs && `${piece.paper ? piece.paper.join(" × ") : `${Math.max(1, on.width - 12)} × ${Math.max(1, on.height - 12)}`}`}{spot && seenAs && ` · ${spot[0] + seenAs.foot.x}, ${spot[1] + seenAs.foot.y}`}{chosen ? ` · ${chosen.size} ${t("seleccionados")}` : ""}{touched > 0 && ` · ${touched} ${t("píxeles pintados")}`}{elsewhere && ` · ${t("Hay algo pintado con otro giro o tamaño: vuelve a él y lo verás.")}`}</p>
    </div>
    <footer data-folded={folded || undefined}>
      <div><button type="button" aria-expanded={!folded} onClick={() => setDrawing({ folded: !folded })}>{folded ? "▸" : "▾"} {t("Fotogramas")}</button>
        <button type="button" disabled={count < 2} onClick={() => { if (playing) seek(index); else { setTurning(index); setDrawing({ playing: true }); } }}>{playing ? `Ⅱ ${t("Parar")}` : `▶ ${t("Ver el movimiento")}`}</button>
        {piece.paper ? <button type="button" onClick={() => run("frames.empty")}>＋ {t("Vacío")}</button> : null}<button type="button" title={t("Repetir este fotograma, para pintarlo distinto")} onClick={() => run("frames.repeat")}>＋ {t("Repetir")}</button>
        <button type="button" aria-label={t("Adelantar el fotograma")} title={t("Adelantarlo")} disabled={index === 0} onClick={() => run("frames.earlier")}>⇤</button><button type="button" aria-label={t("Retrasar el fotograma")} title={t("Retrasarlo")} disabled={index === count - 1} onClick={() => run("frames.later")}>⇥</button><button type="button" aria-label={t("Quitar el fotograma")} title={t("Quitarlo de la animación")} disabled={count < 2} onClick={() => run("frames.remove")}>×</button>
        <Check label={t("Papel cebolla")} value={ghosts} onChange={(on) => setDrawing({ ghosts: on })} /><output>{index + 1} / {count}</output></div>
      {!folded && <Strip stage={stage} piece={piece} layer={layer} index={index} part={part} onPick={seek} />}
    </footer>
  </>;
}

/** Its colours and its layers. */
export function ColourPanel({ stage, easel, piece, frame, onFrame, clips, run, tell }: { stage: Stage; easel: Easel<Spotted>; piece: Piece; frame: number; onFrame: (index: number) => void; clips: readonly string[]; run: Run; tell: Tell }) {
  const t = useWords(), { tool, size, layer } = useDrawing(), { colour, layer: wanted } = useEasel(easel), beats = beatsOf(piece), count = beats.length, index = Math.min(frame, count - 1), target = useMemo(() => ({ id: piece.id, frame: index }), [piece.id, index]), relief = Boolean(layerOf(piece.paint, wanted)?.relief), colours = useMemo(() => paletteColors(piece.settings), [piece.settings]), { settings } = piece, painting = paintedOf(piece, easel);
  return <>
    <BrushSettings easel={easel} target={target} tool={tool} size={size} onSize={(next) => setDrawing({ size: next })} tell={tell} t={t} />
    {colours.length > 0 && !relief && <PaletteEditor colours={colours} chosen={colour} onChoose={easel.dye} onColours={() => {}} onOwn={() => {}} />}
    <h3>{t("Capas")}</h3><LayerList lit={Boolean(piece.lit)} easel={easel} target={target} layers={piece.paint} frames={count} index={index} has={(id, i) => pixelsOf(piece.paint?.find((one) => one.id === id)?.pixels, piece, i) !== undefined} onFrame={onFrame} tell={tell} t={t} />
    <Pick label={t("Se ve")} value={layer ?? painting} options={Object.entries(LAYERS).map(([id, name]) => ({ id, label: t(name) }))} onChange={(id) => setDrawing(id === painting ? { layer: null } : { layer: id as Layer, tool: "look" })} />
    <h3>{t("Animación")}</h3>
    {clips.length > 0 && <Pick label={t("Movimiento")} value={count > 1 ? settings.clip : ""} first={t("Quieta")} options={clips.map((id) => ({ id, label: id.replace(/^\d+:/, "") }))} onChange={(id) => { onFrame(0); tell(stage.animate(piece.id, id || null)); }} />}
    {count > 1 && <Range label={t("Por segundo")} min={1} max={30} value={settings.fps} onChange={(fps) => tell(stage.change(piece.id, { settings: { fps } }))} />}
    {count > 1 && <Range label={t("Este fotograma dura")} unit=" ×" min={1} max={Math.min(LONGEST_HOLD, Math.max(12, beats[index]!.hold))} value={beats[index]!.hold} onChange={(hold) => tell(stage.frame(piece.id, index, { hold }))} />}
    {piece.kind === "model" && clips.length > 0 && settings.frames > 1 && <Range label={t("Fotogramas")} min={2} max={24} value={settings.frames} onChange={(frames) => tell(stage.change(piece.id, { settings: { frames } }))} />}
    {piece.paper && <><h3>{t("Lienzo")}</h3><Size size={piece.paper} go={t("Cambiar")} onSize={(width, height) => run("draw.paper", { id: piece.id, width, height })} /></>}
  </>;
}
/** Two measures in pixels. */
function Size({ size, go, onSize }: { size: readonly [number, number]; go: string; onSize: (width: number, height: number) => void }) {
  const t = useWords(), [[width, height], setSize] = useState(size), known = useRef(size); useEffect(() => { if (known.current.join() !== size.join()) { known.current = size; setSize(size); } }, [size]);
  const one = (label: string, value: number, put: (n: number) => void) => <input type="number" aria-label={label} title={label} min={1} max={MOST_PAPER} value={value} onChange={(e) => put(Math.max(1, Math.min(MOST_PAPER, Math.round(Number(e.target.value)) || 1)))} />;
  return <form className="pce-studio-size-of" onSubmit={(e) => { e.preventDefault(); onSize(width, height); }}>{one(t("Ancho"), width, (n) => setSize([n, height]))}<span>×</span>{one(t("Alto"), height, (n) => setSize([width, n]))}<button type="submit">{go}</button></form>;
}

/** What can be drawn on in this room: what was brought or made, and the pictures that the game has. */
export function DrawingsPanel({ here, selected, layers, see, run }: { here: readonly Piece[]; selected: string | null; layers: readonly LayerView[]; /** An address, for the page. */ see: (url: string) => string; run: Run }) {
  const t = useWords(), [asking, setAsking] = useState(false), [size, setSize] = useState<readonly [number, number]>([64, 64]), { poses } = getSceneAnimationState(), theirs = layers.filter(({ images, hidden }) => images.length > 0 && !hidden);
  return <>
    <button type="button" className="pce-studio-main" aria-expanded={asking} onClick={() => setAsking(!asking)}>{t("Nuevo sprite")}</button>
    {asking && <div className="pce-studio-inner"><Pick label={t("Tamaño")} value={size.join("x")} options={PAPERS.map((one) => ({ id: one.join("x"), label: one.join(" × ") }))} first={t("Otro")} onChange={(id) => { const [w, h] = id.split("x").map(Number); if (w && h) setSize([w, h]); }} /><Size key={size.join()} size={size} go={t("Crear")} onSize={(width, height) => { setAsking(false); run("draw.new", { width, height }); }} /></div>}
    <button type="button" onClick={() => run("file.import")}>{t("Abrir un archivo")}</button>
    {here.length > 0 && <><h3>{t("Tuyos, en esta sala")}</h3><ul className="pce-studio-drawings">{here.map(({ id, name }) => { const url = (poses[`studio:${id}`] as { image?: string } | undefined)?.image; return <li key={id}><button type="button" aria-pressed={id === selected} onClick={() => run("draw.open", { id })}><i style={url ? { backgroundImage: `url("${url}")` } : undefined} /><span>{name}</span></button></li>; })}</ul></>}
    {theirs.length > 0 && <><h3>{t("Del juego, en esta sala")}</h3><ul className="pce-studio-drawings">{theirs.map(({ path, id, images }) => <li key={path}><button type="button" title={t("Se abre como pieza, en su sitio. El original se guarda.")} onClick={() => run("draw.open", { path })}><i style={{ backgroundImage: `url("${see(images[0]!)}")` }} /><span>{id}</span></button></li>)}</ul></>}
  </>;
}
