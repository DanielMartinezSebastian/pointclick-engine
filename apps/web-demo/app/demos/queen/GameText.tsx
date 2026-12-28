"use client";
// La letra del juego: 8x8, una fila por byte, con borde negro.
import { useEffect, useMemo, useState } from "react";
import { ASSETS } from "../../../demo-content/queen";
import own from "./queen.module.css";

interface Font { glyphs: number[][]; widths: number[] }
let font: Promise<Font> | null = null;
/** Las letras con tilde vienen con columnas vacías delante, que separarían las palabras: se quitan. */
function tighten({ glyphs, widths }: Font): Font {
  const inked = glyphs.map((rows) => rows.reduce((all, row) => all | row, 0));
  const lead = inked.map((all, code) => (code > 0xa0 && all ? Math.clz32(all) - 24 : 0));
  return { glyphs: glyphs.map((rows, code) => rows.map((row) => (row << lead[code]!) & 0xff)), widths: widths.map((width, code) => (lead[code] ? width - lead[code]! : width)) };
}
const loadFont = () => (font ??= fetch(`${ASSETS}/font.json`).then(async (r) => (loaded = tighten((await r.json()) as Font))));
let loaded: Font | null = null;
const widthOf = ({ widths }: Font, line: string) => [...line].reduce((sum, ch) => sum + (widths[ch.charCodeAt(0)] ?? 8), 0);
/** Lo que cabe de una frase en `max` columnas. */
export function fit(text: string, max: number): string {
  let out = text;
  while (loaded && out && widthOf(loaded, out) > max) out = out.slice(0, -1);
  return out;
}
/** Filas de cada línea. */
export const ROW = 9;
/** La letra, cuando ya se ha descargado. */
export function useFont(): Font | null {
  const [letters, setLetters] = useState<Font | null>(loaded);
  useEffect(() => { void loadFont().then(setLetters); }, []);
  return letters;
}
/** Una frase, partida en líneas de `max` columnas. */
export function wrap(font: Font, text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) { const next = lines.length ? `${lines.at(-1)} ${word}` : word; if (lines.length && widthOf(font, next) <= max) lines[lines.length - 1] = next; else lines.push(word); }
  return lines;
}
function textImage(letters: Font, text: string, color: string, max: number, centered: boolean, flat: boolean) {
  const { glyphs, widths } = letters, lines = wrap(letters, text, max), width = (line: string) => widthOf(letters, line);
  const w = Math.max(...lines.map(width)) + 2, h = lines.length * ROW + 2, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
  canvas.width = w; canvas.height = h;
  for (const [dx, dy, fill] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 0]].slice(flat ? -1 : 0).map(([x, y]) => [x!, y!, x || y ? "#000" : color] as const)) {
    ctx.fillStyle = fill;
    lines.forEach((line, row) => {
      let x = 1 + (centered ? (w - 2 - width(line)) >> 1 : 0);
      for (const ch of line) { const code = ch.charCodeAt(0); glyphs[code]?.forEach((bits, y) => { for (let i = 0; i < 8; i++) if (bits & (0x80 >> i)) ctx.fillRect(x + i + dx, 1 + row * ROW + y + dy, 1, 1); }); x += widths[code] ?? 8; }
    });
  }
  return { src: canvas.toDataURL(), w, h };
}

const NONE = [1, 1] as const;
/** Lo más ancho de un letrero que empieza en un punto: cabe en una viñeta. */
const PINNED_MAX = 120;
/** Texto en píxeles del juego. Con `at`, encima de ese punto y dentro de `bounds` (las columnas de la sala que se ven) y de `top` (la primera fila). Con `pinned`, desde ese punto hacia abajo, o centrado en la vista. `flat`, sin borde.
 * `stretch` es lo que crece la letra respecto al píxel de la sala, para que sus trazos caigan en píxeles enteros de la pantalla. */
export function GameText({ text, color, at, bounds = [0, 320], top = 0, max = 300, left = false, flat = false, stretch = NONE, pinned }: { text: string; color: string; at?: [number, number]; bounds?: [number, number]; top?: number; max?: number; left?: boolean; flat?: boolean; stretch?: readonly [number, number]; pinned?: "left" | "middle" }) {
  const letters = useFont(), [sx, sy] = stretch, room = Math.floor((at ? Math.min(pinned === "left" ? PINNED_MAX : max, bounds[1] - bounds[0] - 8) : max) / sx), image = useMemo(() => (letters && text ? textImage(letters, text, color, room, !left, flat) : null), [letters, text, color, room, left, flat]);
  if (!image) return null;
  const x = at ? Math.max(bounds[0], Math.min(pinned === "left" ? at[0] : (pinned ? (bounds[0] + bounds[1]) / 2 : at[0]) - (image.w * sx) / 2, bounds[1] - image.w * sx)) : 0, y = at ? Math.max(top, pinned ? at[1] : at[1] - image.h * sy - 2) : 0;
  const size = { width: `calc(var(--px) * ${image.w * sx})`, height: `calc(var(--py) * ${image.h * sy})` };
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={image.src} className={at ? own.speech : undefined} style={{ ...size, ...(at ? { left: `calc(var(--px) * ${Math.round(x)})`, top: `calc(var(--py) * ${Math.round(y)})` } : {}) }} />;
}
