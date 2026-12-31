"use client";
// A piece from close: each layer of its drawing, its animations, and the tools to paint on it. What is painted is seen in the room at once.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { frameOf, pixelsOf, viewOf, type Point } from "../paint/paint";
import { environment } from "../pixel/kit";
import { LAYERS, paletteColors, type Layer } from "../pixel/settings";
import type { Result } from "../result";
import type { Inspected, Piece, Stage } from "../stage/stage";
import { PaletteEditor, Pick, Range } from "./controls";
import { ToolBar, useBrush, withLive, type Tool } from "./painting";
import { useWords } from "./words";

type Shown = Layer | "environment";

export function AssetPanel({ stage, piece, clips, tell }: { stage: Stage; piece: Piece; clips: readonly string[]; tell: (answer: Result<unknown> | Promise<Result<unknown>>) => void }) {
  const t = useWords(), canvas = useRef<HTMLCanvasElement>(null), frame = useRef<HTMLDivElement>(null), [layer, setLayer] = useState<Shown>(piece.lit ? "albedo" : "final"), [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [zoom, setZoom] = useState(4), [tool, setTool] = useState<Tool>("look"), [colour, setColour] = useState("#ffc857"), [size, setSize] = useState(1), [version, setVersion] = useState(0);
  const { settings } = piece, count = settings.frames, index = Math.min(at, count - 1), [spot, setSpot] = useState<Point | null>(null);
  /** What there is now. */
  const seen = useRef<Inspected | null>(null), draw = useRef(() => {});
  const colours = useMemo(() => { const own = paletteColors(settings); return own.length ? own : []; }, [settings]);

  const brush = useBrush({
    seen: () => (seen.current ? { width: seen.current.width, height: seen.current.height, foot: seen.current.foot, data: seen.current.layers[piece.lit ? "albedo" : "final"] } : null), tool, onTool: setTool, colour, onColour: setColour, size, redraw: () => draw.current(),
    // It is seen in the room while it is painted.
    paint: (pixels, stroke, over) => { setPlaying(false); tell(stage.paint(piece.id, index, pixels, `${piece.id} ${stroke}`).then((answer) => { if (over) setVersion((n) => n + 1); return answer; })); },
  }), brushed = useRef(brush);
  useEffect(() => { brushed.current = brush; });
  const paint = useCallback(() => {
    const node = canvas.current; if (!node) return; const paper = node.getContext("2d")!;
    if (layer === "environment") { const made = environment(settings); node.width = made.width; node.height = made.height; node.style.width = `${made.width * 2}px`; paper.putImageData(new ImageData(made.data as Uint8ClampedArray<ArrayBuffer>, made.width, made.height), 0, 0); seen.current = null; return; }
    const made = stage.inspect(piece.id, index); seen.current = made; if (!made) return;
    node.width = made.width; node.height = made.height; node.style.width = `${made.width * zoom}px`; const data = withLive({ ...made, data: made.layers[layer] }, brushed.current.live());
    paper.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, made.width, made.height), 0, 0);
  }, [stage, piece.id, layer, index, settings, zoom]);
  // The piece is another object at every change: whatever changes in it is looked at again.
  useEffect(() => { draw.current = paint; paint(); }, [paint, piece, version]);
  useEffect(() => { if (!playing || count < 2) return; const timer = setInterval(() => setAt((now) => (now + 1) % count), 1000 / settings.fps); return () => clearInterval(timer); }, [playing, count, settings.fps]);

  const touched = pixelsOf(piece.paint, piece, index), elsewhere = Object.keys(piece.paint ?? {}).some((view) => view !== viewOf(piece));
  return <>
    <ToolBar label={t("Herramientas")} t={t} tool={tool} onTool={(id) => { setTool(id); if (layer === "environment" || (id !== "look" && !["final", "albedo"].includes(layer))) setLayer(piece.lit ? "albedo" : "final"); }} />
    <div ref={frame} className="pce-studio-viewer" onWheel={(e) => { if (e.deltaY) setZoom((z) => Math.max(1, Math.min(24, z + (e.deltaY < 0 ? 1 : -1)))); }}>
      <canvas ref={canvas} data-testid="asset-canvas" aria-label={t("El dibujo, de cerca")} data-tool={tool} onPointerDown={(e) => brush.down(e, e.currentTarget)} onPointerMove={(e) => setSpot(brush.move(e, e.currentTarget))} onPointerUp={brush.up} onPointerCancel={brush.up} onPointerLeave={() => setSpot(null)} />
    </div>
    <p>× {zoom}{spot && ` · ${spot[0]}, ${spot[1]}`}{touched && ` · ${Object.keys(touched).length} ${t("píxeles pintados")}`}</p>
    <Pick label={t("Capa")} value={layer} options={[...Object.entries(LAYERS).map(([id, name]) => ({ id, label: t(name) })), { id: "environment", label: t("Mapa de entorno") }]} onChange={(id) => { setLayer(id as Shown); if (!["final", "albedo"].includes(id)) setTool("look"); }} />
    {tool !== "look" && <>
      <label className="pce-studio-pick"><span>{t("Color")}</span><input type="color" aria-label={t("Color para pintar")} value={colour} onChange={(e) => setColour(e.target.value)} /></label>
      <Range label={t("Tamaño del pincel")} unit=" px" min={1} max={6} value={size} onChange={setSize} />
      {colours.length > 0 && <PaletteEditor colours={colours} chosen={colour} onChoose={setColour} onColours={() => {}} onOwn={() => {}} />}
      <p>{t("Con Alt, cualquier herramienta coge el color de debajo.")}</p>
    </>}
    {touched && <button type="button" onClick={() => tell(stage.paint(piece.id, index, null).then((answer) => { setVersion((n) => n + 1); return answer; }))}>{t("Quitar lo pintado en este fotograma")}</button>}
    {elsewhere && <p>{t("Hay algo pintado con otro giro o tamaño: vuelve a él y lo verás.")}</p>}
    <details className="pce-studio-section" open><summary>{t("Animación")}</summary>
      {clips.length > 0 ? <Pick label={t("Movimiento")} value={count > 1 ? settings.clip : ""} first={t("Quieta")} options={clips.map((id) => ({ id, label: id.replace(/^\d+:/, "") }))} onChange={(id) => { setAt(0); setPlaying(id !== ""); tell(stage.animate(piece.id, id || null)); }} /> : <p>{t("No trae animaciones. En «Pixelado» puedes añadirle un movimiento.")}</p>}
      {count > 1 && <>
        <div className="pce-studio-four"><button type="button" aria-label={t("Fotograma anterior")} onClick={() => { setPlaying(false); setAt((index + count - 1) % count); }}>←</button><button type="button" aria-label={playing ? t("Parar") : t("Reproducir")} onClick={() => setPlaying(!playing)}>{playing ? "Ⅱ" : "▶"}</button><button type="button" aria-label={t("Fotograma siguiente")} onClick={() => { setPlaying(false); setAt((index + 1) % count); }}>→</button><output>{index + 1} / {count}</output></div>
        <Strip stage={stage} piece={piece} layer={layer === "environment" ? "final" : layer} index={index} version={version} onPick={(i) => { setPlaying(false); setAt(i); }} />
        <Range label={t("Por segundo")} min={1} max={30} value={settings.fps} onChange={(fps) => tell(stage.change(piece.id, { settings: { fps } }))} />
      </>}
      {piece.kind === "model" && clips.length > 0 && count > 1 && <Range label={t("Fotogramas")} min={2} max={24} value={count} onChange={(frames) => tell(stage.change(piece.id, { settings: { frames } }))} />}
    </details>
  </>;
}

/** Every frame, small, to go to one. Those that have something painted are marked. */
function Strip({ stage, piece, layer, index, version, onPick }: { stage: Stage; piece: Piece; layer: Layer; index: number; version: number; onPick: (index: number) => void }) {
  const t = useWords(), row = useRef<HTMLDivElement>(null);
  useEffect(() => { row.current?.querySelectorAll("canvas").forEach((node, i) => { const made = stage.inspect(piece.id, i); if (!made) return; node.width = made.width; node.height = made.height; node.getContext("2d")!.putImageData(new ImageData(made.layers[layer].slice() as Uint8ClampedArray<ArrayBuffer>, made.width, made.height), 0, 0); }); }, [stage, piece, layer, version]);
  const painted = piece.paint?.[viewOf(piece)] ?? {};
  return <div ref={row} className="pce-studio-strip">{Array.from({ length: piece.settings.frames }, (_, i) => <button key={i} type="button" aria-label={`${t("Fotograma")} ${i + 1}`} aria-pressed={i === index} data-painted={painted[frameOf(piece.settings, i)] ? "" : undefined} onClick={() => onPick(i)}><canvas /></button>)}</div>;
}
