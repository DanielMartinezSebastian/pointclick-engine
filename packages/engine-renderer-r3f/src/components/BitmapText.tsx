"use client";

import { useMemo, type CSSProperties } from "react";
import { type BitmapFont, type BitmapTextOptions } from "@pointclick-engine/engine-core";
import { layoutBitmapText, plotBitmapText } from "@pointclick-engine/engine-core/advanced";

export interface BitmapTextImage { canvas: HTMLCanvasElement; width: number; height: number; textWidth: number }
export interface BitmapTextStyle extends BitmapTextOptions {
  color: string;
  /** Color del borde; `null`, sin él. Por defecto, negro. */
  edge?: string | null;
}

/** Pinta un texto con una letra de mapa de bits: un píxel del lienzo por píxel del juego, transparente alrededor. */
export function renderBitmapText(font: BitmapFont, text: string, { color, edge = "#000", align = "left", ...options }: BitmapTextStyle): BitmapTextImage {
  const layout = layoutBitmapText(font, text, options), canvas = document.createElement("canvas"), context = canvas.getContext("2d")!;
  canvas.width = Math.max(1, layout.width);
  canvas.height = Math.max(1, layout.height);
  plotBitmapText(font, layout, align, (x, y, kind) => {
    const fill = kind === "ink" ? color : edge;
    if (fill === null) return;
    context.fillStyle = fill;
    context.fillRect(x, y, 1, 1);
  });
  return { canvas, width: canvas.width, height: canvas.height, textWidth: layout.textWidth };
}

/** Los mismos píxeles como imagen; se rehace solo si cambia algo. */
export function useBitmapText(font: BitmapFont | null, text: string, { color, edge, align, max, width }: BitmapTextStyle): { src: string; width: number; height: number } | null {
  return useMemo(() => {
    if (!font || !text) return null;
    const image = renderBitmapText(font, text, { color, edge, align, max, width });
    return { src: image.canvas.toDataURL(), width: image.width, height: image.height };
  }, [font, text, color, edge, align, max, width]);
}

/**
 * Un texto con la letra del juego, para la interfaz. Se lee con un lector de pantalla (es su `alt`). `pixel` es lo que mide cada
 * píxel suyo, en CSS: enteros de la pantalla, para que todos los trazos salgan iguales.
 */
export function BitmapText({ font, text, pixel = ["1px", "1px"], className, style, ...look }: BitmapTextStyle & {
  font: BitmapFont | null; text: string; pixel?: readonly [string, string]; className?: string; style?: CSSProperties;
}) {
  const image = useBitmapText(font, text, look);
  if (!image) return null;
  return <img alt={text} src={image.src} draggable={false} className={className} style={{ imageRendering: "pixelated", width: `calc(${pixel[0]} * ${image.width})`, height: `calc(${pixel[1]} * ${image.height})`, ...style }} />;
}
