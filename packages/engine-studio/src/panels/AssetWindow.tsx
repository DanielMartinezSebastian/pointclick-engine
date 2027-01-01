"use client";
// A piece from close: each layer of its drawing, its animations, and the tools to paint on it. What is painted is seen in the room at once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Easel } from "../paint/easel";
import { pixelsOf, viewOf, type Point } from "../paint/paint";
import { beatsOf, LONGEST_HOLD } from "../paint/timeline";
import { environment } from "../pixel/kit";
import { LAYERS, paletteColors, type Layer } from "../pixel/settings";
import type { Result } from "../result";
import type { Spotted } from "../stage/easelOf";
import type { Inspected, Piece, Stage } from "../stage/stage";
import { Check, PaletteEditor, Pick, Range } from "./controls";
import { countPainted, layerOf } from "../paint/layers";
import type { Entry, OpenMenu } from "./ContextMenu";
import { arrowMoves, BrushSettings, Chosen, LayerList, opensMenu, ToolBar, TOOLS, useBrush, useEasel, withLive, type Tool } from "./painting";
import { useWords } from "./words";

type Shown = Layer | "environment";
/** How much is seen of the frames before and after, over 255. */
const GHOST = 90;
/** What can be done with what is selected. */
const CHOICE: readonly Entry[] = [["pixels.copy"], ["pixels.cut"], ["pixels.paste"], ["pixels.clear"], null, ["pixels.fill"], ["pixels.outline"], ["pixels.replace"], null, ["pixels.flip-x"], ["pixels.flip-y"], ["pixels.right"], null, ["pixels.all"], ["pixels.invert"], ["pixels.none"]];

export function AssetPanel({ stage, easel, piece, clips, frame: at, onFrame, onMenu, tell }: { onMenu: OpenMenu; stage: Stage; easel: Easel<Spotted>; piece: Piece; clips: readonly string[]; /** The one that is seen, and that the orders work on. */ frame: number; onFrame: (index: number) => void; tell: (answer: Result<unknown> | Promise<Result<unknown>>) => void }) {
  const t = useWords(), canvas = useRef<HTMLCanvasElement>(null), viewer = useRef<HTMLDivElement>(null), [layer, setLayer] = useState<Shown>(piece.lit ? "albedo" : "final"), [turning, setTurning] = useState<number | null>(null), [zoom, setZoom] = useState(4), [tool, setTool] = useState<Tool>("look"), [size, setSize] = useState(1), [ghosts, setGhosts] = useState(false), [seenAs, setSeenAs] = useState<Pick<Inspected, "width" | "height" | "foot"> | null>(null);
  const { settings } = piece, beats = beatsOf(piece), count = beats.length, playing = turning !== null, index = Math.min(turning ?? at, count - 1), [spot, setSpot] = useState<Point | null>(null), target = useMemo(() => ({ id: piece.id, frame: index }), [piece.id, index]), { colour, selection, of, layer: wanted, mirror } = useEasel(easel), relief = Boolean(layerOf(piece.paint, wanted)?.relief);
  const draw = useRef(() => {}), colours = useMemo(() => paletteColors(settings), [settings]), painting = relief ? "normal" as const : piece.lit ? "albedo" as const : "final" as const;
  // What is painted is what is seen.
  useEffect(() => { if (tool !== "look") setLayer(painting); /* Only when the layer changes. */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [painting]);
  const seek = (next: number) => { setTurning(null); onFrame(next); }, pickTool = (id: Tool) => { setTool(id); if (id !== "look") { if (playing) seek(index); if (relief ? layer !== "normal" : layer !== "final" && layer !== "albedo") setLayer(painting); } };

  // It is seen in the room while it is painted.
  const brush = useBrush({ easel, target, tool, onTool: setTool, size, redraw: () => draw.current(), eager: true, tell }), brushed = useRef(brush);
  useEffect(() => { brushed.current = brush; });
  const paint = useCallback(() => {
    const node = canvas.current; if (!node) return; const paper = node.getContext("2d")!;
    if (layer === "environment") { const made = environment(settings); node.width = made.width; node.height = made.height; node.style.width = `${made.width * 2}px`; paper.putImageData(new ImageData(made.data as Uint8ClampedArray<ArrayBuffer>, made.width, made.height), 0, 0); setSeenAs(null); return; }
    const made = stage.inspect(piece.id, index); if (!made) return; const { width, height, foot } = made, data = withLive({ ...made, data: made.layers[layer] }, brushed.current.live());
    if (ghosts && count > 1) for (const [far, tint] of [[-1, [255, 90, 90]], [1, [90, 150, 255]]] as const) {
      // Those before and after, behind this one: red the one that comes from, blue the one that goes to.
      const other = stage.inspect(piece.id, (index + far + count) % count); if (!other) continue;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const u = x - foot.x + other.foot.x, v = y - foot.y + other.foot.y, i = (y * width + x) * 4; if (data[i + 3] || u < 0 || v < 0 || u >= other.width || v >= other.height) continue; const j = (v * other.width + u) * 4; if (!other.layers[layer][j + 3]) continue; for (let c = 0; c < 3; c++) data[i + c] = (other.layers[layer][j + c]! + tint[c]!) / 2; data[i + 3] = GHOST; }
    }
    node.width = width; node.height = height; node.style.width = `${width * zoom}px`; paper.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height), 0, 0);
    setSeenAs((had) => (had && had.width === width && had.height === height && had.foot.x === foot.x && had.foot.y === foot.y ? had : { width, height, foot }));
  }, [stage, piece.id, layer, index, settings, zoom, ghosts, count]);
  // The piece is another object at every change: whatever changes in it is looked at again.
  useEffect(() => { draw.current = paint; paint(); }, [paint, piece]);
  useEffect(() => { if (!playing || count < 2) return; const timer = setTimeout(() => setTurning((index + 1) % count), (1000 * beats[index]!.hold) / settings.fps); return () => clearTimeout(timer); }, [playing, index, count, beats, settings.fps]);

  const touched = countPainted(piece.paint, piece, index), elsewhere = (piece.paint ?? []).some(({ pixels }) => Object.keys(pixels).some((view) => view !== viewOf(piece))), chosen = of === piece.id ? selection : null, does = (answer: Promise<Result<{ frame: number }>>) => { setTurning(null); tell(answer.then((made) => { if (made.ok) onFrame(made.value.frame); return made; })); };
  return <>
    <ToolBar label={t("Herramientas")} t={t} tool={tool} onTool={pickTool} />
    <div ref={viewer} className="pce-studio-viewer" data-pixels tabIndex={0} role="group" aria-label={t("El dibujo, de cerca")} onWheel={(e) => { if (e.deltaY) setZoom((z) => Math.max(1, Math.min(24, z + (e.deltaY < 0 ? 1 : -1)))); }} onContextMenu={(e) => { e.preventDefault(); if (opensMenu(tool)) onMenu(e, t("Píxeles"), CHOICE); }} onPointerDownCapture={() => viewer.current?.focus({ preventScroll: true })}
      onKeyDown={(e) => { const moved = arrowMoves(easel, target, e), found = !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && TOOLS.find(([, , , key]) => key === e.key.toLowerCase()); if (moved) tell(moved); else if (found) pickTool(found[0]); else return; e.preventDefault(); e.stopPropagation(); }}>
      <div className="pce-studio-paper"><canvas ref={canvas} data-testid="asset-canvas" data-tool={tool} onPointerDown={(e) => brush.down(e, e.currentTarget)} onPointerMove={(e) => setSpot(brush.move(e, e.currentTarget))} onPointerUp={brush.up} onPointerCancel={brush.up} onPointerLeave={() => setSpot(null)} /><Chosen selection={chosen} picture={seenAs} mirror={mirror?.of === piece.id ? mirror.at : null} /></div>
    </div>
    <p>× {zoom}{spot && ` · ${spot[0]}, ${spot[1]}`}{chosen && ` · ${chosen.size} ${t("seleccionados")}`}{touched > 0 && ` · ${touched} ${t("píxeles pintados")}`}</p>
    <Pick label={t("Se ve")} value={layer} options={[...Object.entries(LAYERS).map(([id, name]) => ({ id, label: t(name) })), { id: "environment", label: t("Mapa de entorno") }]} onChange={(id) => { setLayer(id as Shown); if (!["final", "albedo", ...(relief ? ["normal"] : [])].includes(id)) setTool("look"); }} />
    {tool !== "look" && <>
      <BrushSettings easel={easel} target={target} tool={tool} size={size} onSize={setSize} tell={tell} t={t} />
      {colours.length > 0 && !relief && <PaletteEditor colours={colours} chosen={colour} onChoose={easel.dye} onColours={() => {}} onOwn={() => {}} />}
      <p>{t(["select", "lasso", "wand"].includes(tool) ? "Con Mayús se añade a lo seleccionado; con Alt, se quita." : tool === "move" ? "Arrastra, o usa las flechas (con Mayús, de ocho en ocho). Con Alt, deja una copia." : tool === "gradient" ? "Arrastra de un color al otro: llena lo seleccionado, o lo que esté unido a donde empiezas." : "El botón derecho pinta con el segundo color. Con Alt, cualquier herramienta coge el de debajo.")}</p>
    </>}
    {elsewhere && <p>{t("Hay algo pintado con otro giro o tamaño: vuelve a él y lo verás.")}</p>}
    <details className="pce-studio-section" open><summary>{t("Capas pintadas")}</summary>
      <LayerList lit={Boolean(piece.lit)} easel={easel} target={target} layers={piece.paint} frames={count} index={index} has={(id, i) => pixelsOf(piece.paint?.find((one) => one.id === id)?.pixels, piece, i) !== undefined} onFrame={seek} tell={tell} t={t} />
      {touched > 0 && <button type="button" onClick={() => tell(stage.paint(piece.id, index, null))}>{t("Quitar lo pintado en este fotograma")}</button>}
    </details>
    <details className="pce-studio-section" open><summary>{t("Animación")}</summary>
      {clips.length > 0 ? <Pick label={t("Movimiento")} value={count > 1 ? settings.clip : ""} first={t("Quieta")} options={clips.map((id) => ({ id, label: id.replace(/^\d+:/, "") }))} onChange={(id) => { onFrame(0); setTurning(id ? 0 : null); tell(stage.animate(piece.id, id || null)); }} /> : <p>{t("No trae animaciones. En «Pixelado» puedes añadirle un movimiento.")}</p>}
      {count > 1 && <>
        <div className="pce-studio-four"><button type="button" aria-label={t("Fotograma anterior")} onClick={() => seek((index + count - 1) % count)}>←</button><button type="button" aria-label={playing ? t("Parar") : t("Reproducir")} onClick={() => (playing ? seek(index) : setTurning(index))}>{playing ? "Ⅱ" : "▶"}</button><button type="button" aria-label={t("Fotograma siguiente")} onClick={() => seek((index + 1) % count)}>→</button><output>{index + 1} / {count}</output></div>
        <Strip stage={stage} piece={piece} layer={layer === "environment" ? "final" : layer} index={index} onPick={seek} />
        <Check label={t("Papel cebolla")} value={ghosts} onChange={setGhosts} />
        <Range label={t("Por segundo")} min={1} max={30} value={settings.fps} onChange={(fps) => tell(stage.change(piece.id, { settings: { fps } }))} />
      </>}
      {(count > 1 || settings.frames > 1) && <Range label={t("Este fotograma dura")} unit=" ×" min={1} max={Math.min(LONGEST_HOLD, Math.max(12, beats[index]!.hold))} value={beats[index]!.hold} onChange={(hold) => { setTurning(null); onFrame(index); tell(stage.frame(piece.id, index, { hold })); }} />}
      <div className="pce-studio-four"><button type="button" title={t("Repetir este fotograma, para pintarlo distinto")} aria-label={t("Repetir el fotograma")} onClick={() => does(stage.frame(piece.id, index, { repeat: true }))}>＋</button><button type="button" title={t("Adelantarlo")} aria-label={t("Adelantar el fotograma")} disabled={index === 0} onClick={() => does(stage.frame(piece.id, index, { to: index - 1 }))}>⇤</button><button type="button" title={t("Retrasarlo")} aria-label={t("Retrasar el fotograma")} disabled={index === count - 1} onClick={() => does(stage.frame(piece.id, index, { to: index + 1 }))}>⇥</button><button type="button" title={t("Quitarlo de la animación")} aria-label={t("Quitar el fotograma")} disabled={count < 2} onClick={() => does(stage.frame(piece.id, index, { remove: true }))}>×</button></div>
      {piece.kind === "model" && clips.length > 0 && settings.frames > 1 && <Range label={t("Fotogramas")} min={2} max={24} value={settings.frames} onChange={(frames) => tell(stage.change(piece.id, { settings: { frames } }))} />}
    </details>
  </>;
}

/** Every frame, small, to go to one. Those that have something painted are marked, and how long each one lasts. */
function Strip({ stage, piece, layer, index, onPick }: { stage: Stage; piece: Piece; layer: Layer; index: number; onPick: (index: number) => void }) {
  const t = useWords(), row = useRef<HTMLDivElement>(null), beats = beatsOf(piece);
  useEffect(() => { row.current?.querySelectorAll("canvas").forEach((node, i) => { const made = stage.inspect(piece.id, i); if (!made) return; node.width = made.width; node.height = made.height; node.getContext("2d")!.putImageData(new ImageData(made.layers[layer].slice() as Uint8ClampedArray<ArrayBuffer>, made.width, made.height), 0, 0); }); }, [stage, piece, layer]);
  return <div ref={row} className="pce-studio-strip">{beats.map(({ key, hold }, i) => <button key={key} type="button" aria-label={`${t("Fotograma")} ${i + 1}`} aria-pressed={i === index} data-painted={countPainted(piece.paint, piece, i) ? "" : undefined} onClick={() => onPick(i)}><canvas />{hold > 1 && <small>× {hold}</small>}</button>)}</div>;
}
