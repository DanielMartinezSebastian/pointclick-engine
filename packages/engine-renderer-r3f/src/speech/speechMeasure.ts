"use client";

import { useMemo, useState } from "react";
import { useEffect } from "../game";

import { NOTO_SANS } from "./notoSans";
import type { MeasureText } from "./speechLayout";

/**
 * Measures the text of the bubble with the real font (the same URL Troika paints), loaded in the browser with `FontFace` and measured on a 2D canvas.
 * There is no measure until it loads: the bubble waits (Troika also waits for the font to paint).
 */
const FAMILY = "PointclickSpeech";
const MEASURE_PX = 100;

let font = NOTO_SANS;
/** The font of the bubbles. */
export const speechFont = () => font;
/**
 * Another font for the bubbles (.ttf, .otf or .woff), before mounting the game. The one included covers the Latin, Greek and Cyrillic alphabets;
 * whatever is missing from a font, Troika asks an external server for.
 */
export function setSpeechFont(url: string): void { font = url; }

const loads = new Map<string, Promise<boolean>>();
const ready = new Set<string>();
/** Name each font was registered with. */
const familyOf = new Map<string, string>();

function loadFont(url: string): Promise<boolean> {
  let load = loads.get(url);
  if (!load) {
    load =
      typeof FontFace === "undefined" || typeof document === "undefined"
        ? Promise.resolve(false)
        : new FontFace(`${FAMILY}-${loads.size}`, `url(${url})`)
            .load()
            .then((face) => {
              document.fonts.add(face);
              familyOf.set(url, face.family);
              ready.add(url);
              return true;
            })
            .catch(() => false);
    loads.set(url, load);
  }
  return load;
}


function canvasMeasure(family: string): MeasureText {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return (text) => text.length * 0.5;
  ctx.font = `${MEASURE_PX}px "${family}", sans-serif`;
  const cache = new Map<string, number>();
  return (text) => {
    let width = cache.get(text);
    if (width === undefined) {
      width = ctx.measureText(text).width / MEASURE_PX;
      cache.set(text, width);
    }
    return width;
  };
}

/**
 * Function that measures (in em) with the font at `url`, or `null` while it loads. If the font cannot be loaded, it measures with the browser's
 * fallback (an approximate fit is better than nothing).
 */
export function useSpeechMeasure(url: string): MeasureText | null {
  const [state, setState] = useState<"loading" | "ready" | "fallback">(() => (ready.has(url) ? "ready" : "loading"));
  useEffect(() => {
    if (state !== "loading") return;
    let alive = true;
    void loadFont(url).then((ok) => {
      if (alive) setState(ok ? "ready" : "fallback");
    });
    return () => {
      alive = false;
    };
  }, [state, url]);
  return useMemo(() => {
    if (state === "loading") return null;
    return canvasMeasure(state === "ready" ? familyOf.get(url) ?? FAMILY : "sans-serif");
  }, [state, url]);
}
