"use client";
// The tools to paint on a drawing, whoever shows it: the editor of a game or the sprite lab.
import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { boxPoints, brushed, fillPoints, hexAt, linePoints, type Pixels, type Point } from "../paint/paint";

export const TOOLS = [["look", "Mirar", "✥", "v"], ["pencil", "Lápiz", "✎", "b"], ["eraser", "Goma", "▱", "e"], ["fill", "Cubo", "◪", "g"], ["picker", "Cuentagotas", "⌖", "i"], ["line", "Línea", "╱", "l"], ["box", "Rectángulo", "▭", "u"], ["block", "Rectángulo lleno", "▬", "j"]] as const;
export type Tool = (typeof TOOLS)[number][0];
/** The drawing that is painted on: its pixels, and where its foot is. */
export interface Paintable { width: number; height: number; data: Uint8ClampedArray; foot: { x: number; y: number } }

export function ToolBar({ tool, onTool, label, t }: { tool: Tool; onTool: (tool: Tool) => void; label: string; t: (word: string) => string }) {
  return <div className="pce-studio-tools" role="toolbar" aria-label={label}>{TOOLS.map(([id, name, sign, key]) => <button key={id} type="button" title={`${t(name)} (${key.toUpperCase()})`} aria-label={t(name)} aria-pressed={tool === id} onClick={() => onTool(id)}>{sign}</button>)}</div>;
}

export interface Brush {
  /** What is being painted now, until the button is let go. */
  live: () => Pixels | null;
  down(e: ReactPointerEvent, canvas: HTMLCanvasElement): void;
  move(e: ReactPointerEvent, canvas: HTMLCanvasElement): Point | null;
  up(): void;
}
/** `paint` takes the pixels of a stroke: the same `stroke` again is that stroke, longer; \`over\`, it has ended. */
export function useBrush({ seen, tool, onTool, colour, onColour, size, redraw, paint }: { seen: () => Paintable | null; tool: Tool; onTool: (tool: Tool) => void; colour: string; onColour: (colour: string) => void; size: number; redraw: () => void; paint: (pixels: Pixels, stroke: string, over: boolean) => void }): Brush {
  const now = useRef<{ stroke: string; from: Point; last: Point; pixels: Record<string, string>; pointer: number } | null>(null), count = useRef(0);
  const placeOf = (e: ReactPointerEvent, canvas: HTMLCanvasElement): Point | null => { const box = canvas.getBoundingClientRect(), on = seen(); return on ? [Math.floor(((e.clientX - box.left) / box.width) * on.width) - on.foot.x, Math.floor(((e.clientY - box.top) / box.height) * on.height) - on.foot.y] : null; };
  const put = (points: readonly Point[], hex: string) => { if (now.current) for (const [x, y] of brushed(points, size)) now.current.pixels[`${x},${y}`] = hex; redraw(); };
  return {
    live: () => now.current?.pixels ?? null,
    down(e, canvas) {
      const point = placeOf(e, canvas), on = seen(); if (!point || !on || tool === "look" || e.button) return; e.preventDefault(); e.stopPropagation(); const x = point[0] + on.foot.x, y = point[1] + on.foot.y;
      if (tool === "picker" || e.altKey) { const hex = hexAt(on, x, y); if (hex) onColour(hex); if (tool === "picker") onTool("pencil"); return; }
      if (tool === "fill") { paint(Object.fromEntries(fillPoints(on, [x, y]).map(([px, py]) => [`${px - on.foot.x},${py - on.foot.y}`, colour])), `stroke ${++count.current}`, true); return; }
      e.currentTarget.setPointerCapture(e.pointerId); now.current = { stroke: `stroke ${Date.now()} ${++count.current}`, from: point, last: point, pixels: {}, pointer: e.pointerId }; put([point], tool === "eraser" ? "" : colour);
    },
    move(e, canvas) {
      const point = placeOf(e, canvas), on = now.current; if (!point || !on || on.pointer !== e.pointerId) return point;
      if (tool === "pencil" || tool === "eraser") { put(linePoints(on.last, point), tool === "eraser" ? "" : colour); on.last = point; paint({ ...on.pixels }, on.stroke, false); }
      else { on.pixels = {}; put(tool === "line" ? linePoints(on.from, point) : boxPoints(on.from, point, tool === "block"), colour); }
      return point;
    },
    up() { const on = now.current; now.current = null; if (on) paint(on.pixels, on.stroke, true); },
  };
}
/** A drawing with what is being painted on it, that is not in it yet. */
export function withLive({ width, data, foot }: Paintable, live: Pixels | null): Uint8ClampedArray {
  const out = data.slice(); for (const [place, hex] of Object.entries(live ?? {})) { const [dx, dy] = place.split(",").map(Number) as [number, number], x = dx + foot.x, i = ((dy + foot.y) * width + x) * 4; if (x < 0 || x >= width || i < 0 || i >= out.length) continue; if (hex) { for (let c = 0; c < 3; c++) out[i + c] = parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16); out[i + 3] = 255; } else out[i + 3] = 0; }
  return out;
}
