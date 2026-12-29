"use client";

import { useMemo, useState } from "react";
import { useEffect } from "../game";

import { NOTO_SANS } from "./notoSans";
import type { MeasureText } from "./speechLayout";

/**
 * Medida del texto del bocadillo con la fuente real (la misma URL que pinta Troika), cargada
 * en el navegador con `FontFace` y medida en un canvas 2D. Hasta que carga no hay medida:
 * el bocadillo espera (Troika tambien espera a la fuente para pintar).
 */
const FAMILY = "PointclickSpeech";
const MEASURE_PX = 100;

let font = NOTO_SANS;
/** La fuente de los bocadillos. */
export const speechFont = () => font;
/**
 * Otra fuente para los bocadillos (.ttf, .otf o .woff), antes de montar el juego. La incluida cubre los alfabetos latino,
 * griego y cirílico; lo que falte en una fuente, Troika lo pide a un servidor externo.
 */
export function setSpeechFont(url: string): void { font = url; }

const loads = new Map<string, Promise<boolean>>();
const ready = new Set<string>();
/** Nombre con el que quedo registrada cada fuente. */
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
 * Funcion de medida (en em) de la fuente de `url`, o `null` mientras carga. Si la fuente no
 * se puede cargar, mide con la de reserva del navegador (mejor un ajuste aproximado que nada).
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
