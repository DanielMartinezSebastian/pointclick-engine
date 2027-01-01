"use client";
// The tools to paint on a drawing, whoever shows it: the editor of a game or the sprite lab.
import { useEffect, useRef, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import type { Easel, EaselState, Paintable } from "../paint/easel";
import { layerOf, type Layers } from "../paint/layers";
import { grained, lookingTo, tidied, type MirrorKind } from "../paint/fine";
import { boxPoints, brushed, ellipsePoints, fillPoints, hexAt, linePoints, type PixelChange, type Point } from "../paint/paint";
import { keyOf, lassoPoints, outlineOf, type Joining, type Selection } from "../paint/select";
import type { Result } from "../result";
import type { Entry } from "./ContextMenu";
import { Range } from "./controls";

export type { Paintable } from "../paint/easel";
export const TOOLS = [
  ["look", "Mirar", "✥", "v"], ["pencil", "Lápiz", "✎", "b"], ["eraser", "Goma", "▱", "e"], ["restore", "Recuperar lo de debajo", "↺", "r"], ["fill", "Cubo", "◪", "g"], ["gradient", "Degradado con trama", "▤", "d"], ["picker", "Cuentagotas", "⌖", "i"], ["line", "Línea", "╱", "l"], ["box", "Rectángulo", "▭", "u"],
  ["block", "Rectángulo lleno", "▬", "j"], ["ellipse", "Elipse", "◯", "o"], ["disc", "Elipse llena", "⬤", "c"], ["select", "Seleccionar un rectángulo", "⬚", "m"], ["lasso", "Seleccionar a mano (lazo)", "◌", "q"], ["wand", "Seleccionar un color (varita)", "✦", "w"], ["move", "Mover lo seleccionado", "✢", "t"],
] as const;
export type Tool = (typeof TOOLS)[number][0];
/** Those that choose, and do not paint. */
const CHOOSING: readonly Tool[] = ["select", "lasso", "wand"];
/** Those whose right button has nothing of its own to do: it opens a menu. */
export const opensMenu = (tool: Tool) => tool === "look" || tool === "move" || CHOOSING.includes(tool);
type Tell = (answer: Result<unknown> | Promise<Result<unknown>>) => void;

export function ToolBar({ tool, onTool, label, t }: { tool: Tool; onTool: (tool: Tool) => void; label: string; t: (word: string) => string }) {
  return <div className="pce-studio-tools" role="toolbar" aria-label={label}>{TOOLS.map(([id, name, sign, key]) => <button key={id} type="button" title={`${t(name)} (${key.toUpperCase()})`} aria-label={t(name)} aria-pressed={tool === id} onClick={() => onTool(id)}>{sign}</button>)}</div>;
}
export const useEasel = <T,>(easel: Easel<T>): EaselState => useSyncExternalStore(easel.subscribe, easel.getState, easel.getState);

export interface Brush {
  /** What is being painted now, until the button is let go. */
  live: () => PixelChange | null;
  down(e: ReactPointerEvent, canvas: HTMLCanvasElement): void;
  move(e: ReactPointerEvent, canvas: HTMLCanvasElement): Point | null;
  up(): void;
}
interface Stroke { name: string; from: Point; last: Point; pixels: Record<string, string | null>; pointer: number; /** What was chosen when it began. */ had: Selection | null; how: Joining; path: Point[]; copy: boolean; moved: Point; /** How many of its places are new. */ fresh: number }
let strokes = 0;
/** `eager`: what is painted is put in the drawing while it is painted, and not only at the end. */
export function useBrush<T>({ easel, target, tool, onTool, size, redraw, eager, tell }: { easel: Easel<T>; target: T; tool: Tool; onTool: (tool: Tool) => void; size: number; redraw: () => void; eager: boolean; tell: Tell }): Brush {
  const now = useRef<Stroke | null>(null), /** It is done with the right button. */ second = useRef(false), seen = () => easel.board(target)?.picture ?? null, ink = () => easel.ink(target, second.current), value = () => (tool === "eraser" ? (second.current || easel.relief(target) ? null : "") : tool === "restore" ? null : ink());
  const placeOf = (e: ReactPointerEvent, canvas: HTMLCanvasElement): Point | null => { const box = canvas.getBoundingClientRect(), on = seen(); return on ? [Math.floor(((e.clientX - box.left) / box.width) * on.width) - on.foot.x, Math.floor(((e.clientY - box.top) / box.height) * on.height) - on.foot.y] : null; };
  const put = (points: readonly Point[], colour: string | null) => { const { grain } = easel.getState(), board = easel.board(target); if (now.current && board) for (const point of easel.reflected(board.id, brushed(points, size).filter((one) => grained(one, grain)))) now.current.pixels[keyOf(point)] = colour; redraw(); };
  /** By hand: a thin line leaves no corners. What may still change is not in the drawing yet. */
  const trace = (on: Stroke) => { if (size > 1 || !easel.getState().tidy) { put(on.path.slice(-Math.max(2, on.fresh)), value()); return { ...on.pixels }; } const line = tidied(on.path); on.pixels = {}; put(line.slice(0, -1), value()); const sure = { ...on.pixels }; put(line.slice(-1), value()); return sure; };
  const choose = (stroke: Stroke, points: readonly Point[]) => { if (stroke.how === "new" || !stroke.had) easel.none(); if (stroke.how !== "new" && stroke.had) easel.select(target, stroke.had); easel.select(target, points.map(keyOf), stroke.how); };
  /** The middle and the corners of what is drawn: with Shift, as wide as it is tall. */
  const corner = ([x0, y0]: Point, [x, y]: Point, even: boolean): Point => { if (!even) return [x, y]; const side = Math.max(Math.abs(x - x0), Math.abs(y - y0)); return [x0 + Math.sign(x - x0 || 1) * side, y0 + Math.sign(y - y0 || 1) * side]; };
  return {
    live: () => { const pixels = now.current?.pixels, board = pixels && easel.board(target), inside = board && easel.selection(board.id); return !pixels ? null : inside ? Object.fromEntries(Object.entries(pixels).filter(([key]) => inside.has(key))) : pixels; },
    down(e, canvas) {
      const point = placeOf(e, canvas), board = easel.board(target); if (!point || !board || tool === "look" || e.button === 1 || e.button > 2 || (e.button === 2 && opensMenu(tool)) || now.current) return; second.current = e.button === 2; e.preventDefault(); e.stopPropagation(); const { picture } = board, x = point[0] + picture.foot.x, y = point[1] + picture.foot.y;
      const choosing = CHOOSING.includes(tool), had = easel.selection(board.id), how: Joining = !choosing ? "new" : e.shiftKey && e.altKey ? "cross" : e.shiftKey ? "add" : e.altKey ? "take" : "new";
      if (tool === "picker" || (e.altKey && !choosing && tool !== "move")) { const hex = hexAt(picture, x, y); if (hex) (second.current ? easel.dyeOther : easel.dye)(hex); if (tool === "picker") onTool("pencil"); return; }
      if (tool === "fill" || tool === "wand") {
        const keys = fillPoints(picture, [x, y]).map(([px, py]) => `${px - picture.foot.x},${py - picture.foot.y}`);
        if (tool === "wand") easel.select(target, keys, how); else tell(easel.paint(target, Object.fromEntries(keys.map((key) => [key, ink()])), `stroke ${++strokes}`)); return;
      }
      if (tool === "move" && !had) easel.selectAll(target);
      e.currentTarget.setPointerCapture(e.pointerId); now.current = { name: `stroke ${Date.now()} ${++strokes}`, from: point, last: point, pixels: {}, pointer: e.pointerId, had, how, path: [point], copy: tool === "move" && (e.altKey || e.ctrlKey || e.metaKey), moved: [0, 0], fresh: 1 };
      if (choosing) { if (how === "new") easel.none(); } else if (tool === "gradient") redraw(); else if (tool !== "move") put([point], value());
    },
    move(e, canvas) {
      const point = placeOf(e, canvas), on = now.current; if (!point || !on || on.pointer !== e.pointerId || (point[0] === on.last[0] && point[1] === on.last[1])) return point;
      if (tool === "move") { tell(easel.move(target, point[0] - on.last[0], point[1] - on.last[1], on.copy)); on.copy = false; }
      else if (tool === "select") choose(on, boxPoints(on.from, corner(on.from, point, e.shiftKey && on.how === "new"), true));
      else if (tool === "lasso") { on.path.push(...linePoints(on.last, point).slice(1)); choose(on, lassoPoints(on.path)); }
      else if (tool === "pencil" || tool === "eraser" || tool === "restore") { const line = linePoints(on.last, point).slice(1); on.path.push(...line); on.fresh = line.length + 1; const sure = trace(on); if (eager && Object.keys(sure).length) tell(easel.paint(target, sure, on.name)); }
      else if (tool === "gradient") tell(easel.gradient(target, on.from, point, on.name, second.current));
      else { const to = corner(on.from, point, e.shiftKey && tool !== "line"); on.pixels = {}; put(tool === "line" ? linePoints(on.from, point) : tool === "ellipse" || tool === "disc" ? ellipsePoints(on.from, to, tool === "disc") : boxPoints(on.from, to, tool === "block"), ink()); }
      on.last = point; return point;
    },
    up() { const on = now.current; now.current = null; if (on && Object.keys(on.pixels).length) tell(easel.paint(target, on.pixels, on.name)); },
  };
}
/** What can be done with what is selected, for the right button. */
export const PIXEL_MENU: readonly Entry[] = [["pixels.copy"], ["pixels.cut"], ["pixels.paste"], ["pixels.clear"], null, ["pixels.fill"], ["pixels.outline"], ["pixels.replace"], null, ["pixels.flip-x"], ["pixels.flip-y"], ["pixels.right"], null, ["pixels.all"], ["pixels.invert"], ["pixels.none"]];
/** How much is seen of the frames before and after, over 255. */
const GHOST = 90;
/** Those before and after, behind a drawing and on it: red the one that it comes from, blue the one that it goes to. */
export function withGhosts({ width, height, foot, data }: Paintable, before: Paintable | null | undefined, after: Paintable | null | undefined): void {
  for (const [other, tint] of [[before, [255, 90, 90]], [after, [90, 150, 255]]] as const) {
    if (!other) continue;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const u = x - foot.x + other.foot.x, v = y - foot.y + other.foot.y, i = (y * width + x) * 4; if (data[i + 3] || u < 0 || v < 0 || u >= other.width || v >= other.height) continue; const j = (v * other.width + u) * 4; if (!other.data[j + 3]) continue; for (let c = 0; c < 3; c++) data[i + c] = (other.data[j + c]! + tint[c]!) / 2; data[i + 3] = GHOST; }
  }
}
/** A drawing with what is being painted on it, that is not in it yet. */
export function withLive({ width, data, foot }: Paintable, live: PixelChange | null): Uint8ClampedArray {
  const out = data.slice(); for (const [place, hex] of Object.entries(live ?? {})) { if (hex === null) continue; const [dx, dy] = place.split(",").map(Number) as [number, number], x = dx + foot.x, i = ((dy + foot.y) * width + x) * 4; if (x < 0 || x >= width || i < 0 || i >= out.length) continue; if (hex) { for (let c = 0; c < 3; c++) out[i + c] = parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16); out[i + 3] = 255; } else out[i + 3] = 0; }
  return out;
}
/** The arrows move what is chosen, one pixel or eight. Whether it was one of them. */
export function arrowMoves<T>(easel: Easel<T>, target: T, e: { key: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): Result<unknown> | Promise<Result<unknown>> | null {
  const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key], board = step && !e.ctrlKey && !e.metaKey && !e.altKey ? easel.board(target) : null; if (!step || !board || !easel.selection(board.id)) return null;
  const far = e.shiftKey ? 8 : 1; return easel.move(target, step[0] * far, step[1] * far);
}

/** The edge of what is chosen, over the canvas that it is beside: both in the same cell of `pce-studio-paper`. */
export function Chosen({ selection, picture, mirror }: { selection: Selection | null; picture: Pick<Paintable, "width" | "height" | "foot"> | null; /** Where one side sees the other. */ mirror?: { x?: number; y?: number } | null }) {
  if ((!selection?.size && !mirror) || !picture) return null; const { foot, width, height } = picture, path = selection?.size ? outlineOf(selection, foot) : "", axes = `${mirror?.x === undefined ? "" : `M${foot.x + (mirror.x + 1) / 2} 0V${height}`}${mirror?.y === undefined ? "" : `M0 ${foot.y + (mirror.y + 1) / 2}H${width}`}`;
  return <svg className="pce-studio-chosen" viewBox={`0 0 ${picture.width} ${picture.height}`} preserveAspectRatio="none" aria-hidden data-chosen={selection?.size ?? 0}>{axes && <path data-axis d={axes} />}{path && <><path d={path} /><path d={path} /></>}</svg>;
}

const MIRRORS: readonly (readonly [MirrorKind | null, string, string])[] = [[null, "Sin simetría", "—"], ["x", "Simetría a los lados", "↔"], ["y", "Simetría arriba y abajo", "↕"], ["both", "Simetría en las dos", "✛"]];
/** Everything that a brush has, for whoever shows it: its two colours, its size, how closely it is woven, and what it does at the other side. */
export function BrushSettings<T>({ easel, target, tool, size, onSize, tell, t }: { easel: Easel<T>; target: T; tool: Tool; size: number; onSize: (size: number) => void; tell: Tell; t: (word: string) => string }) {
  const { colour, other, grain, tidy, mirror, look } = useEasel(easel), relief = easel.relief(target), kind = mirror && mirror.of === easel.board(target)?.id ? mirror.kind : null, drawing = !CHOOSING.includes(tool) && tool !== "move";
  return <>
    {relief ? <div className="pce-studio-looks" role="group" aria-label={t("Hacia dónde mira")}>{[1, 0.5, 0, -0.5, -1].flatMap((up) => [-1, -0.5, 0, 0.5, 1].map((right) => { const hex = lookingTo(right, up); return <button key={`${right} ${up}`} type="button" aria-label={`${right}, ${up}`} aria-pressed={hex === look} style={{ background: hex }} onClick={() => easel.look(hex)} />; }))}</div>
      : <div className="pce-studio-inks"><input type="color" aria-label={t("Color para pintar")} title={t("Color para pintar")} value={colour} onChange={(e) => easel.dye(e.target.value)} /><button type="button" title={`${t("Intercambiar los dos colores")} (X)`} aria-label={t("Intercambiar los dos colores")} onClick={() => easel.swap()}>⇄</button><input type="color" aria-label={t("Segundo color")} title={t("Segundo color")} value={other} onChange={(e) => easel.dyeOther(e.target.value)} /></div>}
    {drawing && tool !== "gradient" && <><Range label={t("Tamaño del pincel")} unit=" px" min={1} max={8} value={size} onChange={onSize} /><Range label={t("Trama del pincel")} unit=" %" min={5} max={100} step={5} value={grain} onChange={easel.grain} /></>}
    {drawing && <div className="pce-studio-four" role="group" aria-label={t("Simetría")}>{MIRRORS.map(([id, name, sign]) => <button key={name} type="button" title={t(name)} aria-label={t(name)} aria-pressed={kind === id} onClick={() => tell(easel.mirror(target, id))}>{sign}</button>)}</div>}
    {tool === "pencil" && size === 1 && <label className="pce-studio-check"><input type="checkbox" checked={tidy} onChange={(e) => easel.tidy(e.target.checked)} />{t("Trazo limpio, sin escalones")}</label>}
    {!relief && <div className="pce-studio-two"><button type="button" title={t("De lo dibujado, o de lo seleccionado")} onClick={() => tell(easel.outline(target))}>{t("Contorno")}</button><button type="button" title={t("Cambiar el segundo color por el primero")} onClick={() => tell(easel.replace(target))}>{t("Cambiar color")}</button></div>}
  </>;
}

/** The painted layers, the one in front first, with what each one has in each frame. */
export function LayerList<T>({ easel, target, layers = [], frames, index, has, onFrame, tell, t, lit = false }: { /** The lights of the room find it: which way it looks can be painted. */ lit?: boolean; easel: Easel<T>; target: T; layers: Layers | undefined; frames: number; index: number; /** Whether there is something painted on that layer in that frame. */ has: (layer: string, frame: number) => boolean; onFrame: (index: number) => void; tell: Tell; t: (word: string) => string }) {
  const { layer: wanted, only } = useEasel(easel), used = layerOf(layers, wanted), row = useRef<HTMLUListElement>(null), change = (id: string, patch: Parameters<Easel<T>["changeLayer"]>[2]) => tell(easel.changeLayer(target, id, patch)), at = used ? layers.indexOf(used) : -1;
  useEffect(() => { row.current?.querySelectorAll("[aria-current=true]").forEach((cell) => { const line = cell.parentElement!; line.scrollLeft = (cell as HTMLElement).offsetLeft - line.clientWidth / 2; }); }, [index]);
  return <>
    <ul ref={row} className="pce-studio-layers" aria-label={t("Capas pintadas")}>
      {[...layers].reverse().map((layer) => <li key={layer.id} data-selected={layer.id === used?.id || undefined}>
        <button type="button" aria-label={`${t(layer.hidden ? "Mostrar" : "Ocultar")} ${layer.name}`} aria-pressed={!layer.hidden} onClick={() => change(layer.id, { hidden: !layer.hidden })}>{layer.hidden ? "○" : "●"}</button>
        <button type="button" aria-pressed={layer.id === used?.id} onClick={() => easel.use(layer.id)}><span>{layer.relief ? "◗ " : ""}{layer.name}</span><small>{layer.locked ? "⚿ " : ""}{layer.opacity === undefined ? "" : `${layer.opacity} %`}</small></button>
        {frames > 1 && <div className="pce-studio-cells">{Array.from({ length: frames }, (_, i) => <button key={i} type="button" tabIndex={-1} aria-label={`${layer.name}, ${t("Fotograma")} ${i + 1}`} aria-current={i === index} data-full={has(layer.id, i) || undefined} onClick={() => { easel.use(layer.id); onFrame(i); }} />)}</div>}
      </li>)}
      <li data-base=""><i aria-hidden>●</i><span>{t("El dibujo")}</span></li>
    </ul>
    <div className="pce-studio-four">
      <button type="button" title={t("Nueva capa")} aria-label={t("Nueva capa")} onClick={() => tell(easel.addLayer(target))}>＋</button>
      <button type="button" title={t("Subir")} aria-label={t("Subir la capa")} disabled={!used || at === layers.length - 1} onClick={() => change(used!.id, { to: at + 1 })}>↑</button>
      <button type="button" title={t("Bajar")} aria-label={t("Bajar la capa")} disabled={!used || at === 0} onClick={() => change(used!.id, { to: at - 1 })}>↓</button>
      <button type="button" title={t("Quitar")} aria-label={t("Quitar la capa")} disabled={!used} onClick={() => tell(easel.removeLayer(target, used!.id))}>×</button>
    </div>
    {lit && <button type="button" title={t("Se pinta hacia dónde mira cada parte, y la luz de la sala la encuentra así")} onClick={() => tell(easel.addLayer(target, undefined, true))}>＋ {t("Capa de relieve, para la luz")}</button>}
    {used && <>
      <label className="pce-studio-pick"><span>{t("Nombre")}</span><input key={`${used.id} ${used.name}`} type="text" aria-label={t("Nombre de la capa")} defaultValue={used.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== used.name) change(used.id, { name }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /></label>
      <Range label={t("Opacidad")} unit=" %" min={0} max={100} value={used.opacity ?? 100} onChange={(opacity) => change(used.id, { opacity })} />
      <div className="pce-studio-two"><button type="button" onClick={() => tell(easel.copyLayer(target, used.id))}>{t("Duplicar")}</button><button type="button" disabled={at === 0} onClick={() => tell(easel.mergeLayer(target, used.id))}>{t("Unir con la de abajo")}</button></div>
      <label className="pce-studio-check"><input type="checkbox" checked={Boolean(used.locked)} onChange={(e) => change(used.id, { locked: e.target.checked })} />{t("Bloqueada")}</label>
      <label className="pce-studio-check"><input type="checkbox" checked={only} onChange={(e) => easel.only(e.target.checked)} />{t("Mover y copiar solo lo de esta capa")}</label>
    </>}
  </>;
}
