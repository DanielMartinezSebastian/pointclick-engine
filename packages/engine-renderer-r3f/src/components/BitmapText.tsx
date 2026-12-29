"use client";

import { useMemo, type CSSProperties } from "react";
import { type BitmapFont, type BitmapTextOptions } from "@pointclick-engine/engine-core";
import { layoutBitmapText, plotBitmapText } from "@pointclick-engine/engine-core/advanced";

export interface BitmapTextImage { canvas: HTMLCanvasElement; width: number; height: number; textWidth: number }
export interface BitmapTextStyle extends BitmapTextOptions {
  color: string;
  /** Colour of the outline; `null`, none. Black by default. */
  edge?: string | null;
}

/** Paints a text with a bitmap font: one pixel of the canvas per pixel of the game, transparent around it. */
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

/** The same pixels as an image; made again only if something changes. */
export function useBitmapText(font: BitmapFont | null, text: string, { color, edge, align, max, width }: BitmapTextStyle): { src: string; width: number; height: number } | null {
  return useMemo(() => {
    if (!font || !text) return null;
    const image = renderBitmapText(font, text, { color, edge, align, max, width });
    return { src: image.canvas.toDataURL(), width: image.width, height: image.height };
  }, [font, text, color, edge, align, max, width]);
}

/**
 * A text with the lettering of the game, for the interface. Screen readers read it (it is its `alt`). `pixel` is how big each of its pixels is, in
 * CSS: whole screen pixels, so that every stroke comes out the same.
 */
export function BitmapText({ font, text, pixel = ["1px", "1px"], className, style, ...look }: BitmapTextStyle & {
  font: BitmapFont | null; text: string; pixel?: readonly [string, string]; className?: string; style?: CSSProperties;
}) {
  const image = useBitmapText(font, text, look);
  if (!image) return null;
  return <img alt={text} src={image.src} draggable={false} className={className} style={{ imageRendering: "pixelated", width: `calc(${pixel[0]} * ${image.width})`, height: `calc(${pixel[1]} * ${image.height})`, ...style }} />;
}
