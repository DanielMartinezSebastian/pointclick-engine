"use client";
// La letra del juego: 8x8, una fila por byte, con borde negro.
import { useEffect, useState } from "react";
import { type BitmapFont, type BitmapGlyph } from "@pointclick-engine/engine-core";
import { fitBitmapText, outlineBitmap } from "@pointclick-engine/engine-core/advanced";
import { useBitmapText } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ASSETS } from "../../../demo-content/queen";
import own from "./queen.module.css";

/** Filas de cada línea. */
export const ROW = 9;
/** Como la escribe el extractor. Las letras con tilde vienen con columnas vacías delante, que separarían las palabras: se quitan. */
function fontOf({ glyphs, widths }: { glyphs: number[][]; widths: number[] }): BitmapFont {
  const all = glyphs.map((rows, code): BitmapGlyph => {
    const inked = rows.reduce((sum, row) => sum | row, 0), lead = code > 0xa0 && inked ? Math.clz32(inked) - 24 : 0;
    // Deja una fila y una columna libres para el borde.
    const ink = [0, ...rows.map((row) => ((row << lead) & 0xff) << 7), 0];
    return { advance: lead ? widths[code]! - lead : widths[code] ?? 8, ink, edge: outlineBitmap(ink) };
  }), blank: BitmapGlyph = { advance: 8, ink: [] };
  return { lineHeight: ROW, margin: 1, edgesFirst: true, glyph: (character) => all[character.charCodeAt(0)] ?? blank };
}
let font: Promise<BitmapFont> | null = null, loaded: BitmapFont | null = null;
const loadFont = () => (font ??= fetch(`${ASSETS}/font.json`).then(async (r) => (loaded = fontOf(await r.json()))));
/** Lo que cabe de una frase en `max` columnas. */
export const fit = (text: string, max: number): string => (loaded ? fitBitmapText(loaded, text, max) : text);
/** La letra, cuando ya se ha descargado. */
export function useFont(): BitmapFont | null {
  const [letters, setLetters] = useState<BitmapFont | null>(loaded);
  useEffect(() => { void loadFont().then(setLetters); }, []);
  return letters;
}

const NONE = [1, 1] as const;
/** Lo más ancho de un letrero que empieza en un punto: cabe en una viñeta. */
const PINNED_MAX = 120;
/** Texto en píxeles del juego. Con `at`, encima de ese punto y dentro de `bounds` (las columnas de la sala que se ven) y de `top` (la primera fila). Con `pinned`, desde ese punto hacia abajo, o centrado en la vista. `flat`, sin borde.
 * `stretch` es lo que crece la letra respecto al píxel de la sala, para que sus trazos caigan en píxeles enteros de la pantalla. */
export function GameText({ text, color, at, bounds = [0, 320], top = 0, max = 300, left = false, flat = false, stretch = NONE, pinned }: { text: string; color: string; at?: [number, number]; bounds?: [number, number]; top?: number; max?: number; left?: boolean; flat?: boolean; stretch?: readonly [number, number]; pinned?: "left" | "middle" }) {
  const letters = useFont(), [sx, sy] = stretch, room = Math.floor((at ? Math.min(pinned === "left" ? PINNED_MAX : max, bounds[1] - bounds[0] - 8) : max) / sx), image = useBitmapText(letters, text, { color, edge: flat ? null : "#000", max: room, align: left ? "left" : "center" });
  if (!image) return null;
  const x = at ? Math.max(bounds[0], Math.min(pinned === "left" ? at[0] : (pinned ? (bounds[0] + bounds[1]) / 2 : at[0]) - (image.width * sx) / 2, bounds[1] - image.width * sx)) : 0, y = at ? Math.max(top, pinned ? at[1] : at[1] - image.height * sy - 2) : 0;
  const size = { width: `calc(var(--px) * ${image.width * sx})`, height: `calc(var(--py) * ${image.height * sy})` };
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={image.src} className={at ? own.speech : undefined} style={{ ...size, ...(at ? { left: `calc(var(--px) * ${Math.round(x)})`, top: `calc(var(--py) * ${Math.round(y)})` } : {}) }} />;
}
