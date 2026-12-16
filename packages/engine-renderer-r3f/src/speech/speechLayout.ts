/**
 * Maquetacion del texto de un bocadillo (pura: sin React, three ni DOM).
 *
 * El texto se parte en lineas UNA vez, con anchos medidos de la fuente real, y el renderer
 * las pinta tal cual (sin volver a partirlas). Asi el bocadillo tiene su tamano final desde
 * la primera letra y la escritura no mueve nada.
 *
 * Las lineas salen equilibradas (como `text-wrap: balance` de CSS): se busca el ancho minimo
 * que mantiene el numero de lineas del reparto voraz, para que no quede una palabra sola al
 * final ni una linea larga sobre otra corta.
 */

/** Ancho de un texto en `em` (1 = el tamano de la fuente). */
export type MeasureText = (text: string) => number;

export interface SpeechLayoutOptions {
  /** Ancho maximo de una linea, en em. */
  maxWidthEm: number;
  /** Si con `maxWidthEm` salen mas lineas, se permite este ancho (textos largos, menos altos). */
  wideWidthEm?: number;
  /** Lineas a partir de las que se usa `wideWidthEm`. */
  wideAfterLines?: number;
}

export interface SpeechLayout {
  lines: string[];
  /** Ancho de la linea mas larga, en em. */
  widthEm: number;
}

export const DEFAULT_SPEECH_LAYOUT: Required<SpeechLayoutOptions> = {
  maxWidthEm: 14,
  wideWidthEm: 19,
  wideAfterLines: 5,
};

/** Parte una palabra mas ancha que `width` en trozos que caben (letra a letra). */
function splitLongWord(word: string, width: number, measure: MeasureText): string[] {
  const parts: string[] = [];
  let current = "";
  for (const char of word) {
    if (current && measure(current + char) > width) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  if (current) parts.push(current);
  return parts;
}

/** Reparto voraz de un parrafo en lineas de hasta `width` em. */
export function greedyWrap(paragraph: string, width: number, measure: MeasureText): string[] {
  const words = paragraph.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const raw of words) {
    for (const word of measure(raw) > width ? splitLongWord(raw, width, measure) : [raw]) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && measure(candidate) > width) {
        lines.push(current);
        current = word;
      } else current = candidate;
    }
  }
  lines.push(current);
  return lines;
}

function wrapAll(paragraphs: string[], width: number, measure: MeasureText): string[] {
  return paragraphs.flatMap((p) => (p.trim().length === 0 ? [""] : greedyWrap(p, width, measure)));
}

/**
 * Ancho minimo (en em, con precision `step`) que reparte el texto en `targetLines` lineas
 * o menos. El reparto voraz es monotono: a mas ancho, igual o menos lineas.
 */
function balancedWidth(
  paragraphs: string[],
  maxWidth: number,
  targetLines: number,
  measure: MeasureText,
  step = 0.05,
): number {
  const longestWord = Math.max(
    0,
    ...paragraphs.flatMap((p) => p.split(/\s+/).filter(Boolean)).map((w) => Math.min(measure(w), maxWidth)),
  );
  let lo = longestWord;
  let hi = maxWidth;
  if (wrapAll(paragraphs, lo, measure).length <= targetLines) return lo;
  while (hi - lo > step) {
    const mid = (lo + hi) / 2;
    if (wrapAll(paragraphs, mid, measure).length <= targetLines) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Lineas equilibradas y ancho del texto de un bocadillo. */
export function layoutSpeechText(
  text: string,
  measure: MeasureText,
  options: SpeechLayoutOptions = DEFAULT_SPEECH_LAYOUT,
): SpeechLayout {
  const { maxWidthEm, wideWidthEm = maxWidthEm, wideAfterLines = Number.POSITIVE_INFINITY } = options;
  const paragraphs = text.trim().split("\n");
  let maxWidth = maxWidthEm;
  let greedy = wrapAll(paragraphs, maxWidth, measure);
  if (greedy.length > wideAfterLines && wideWidthEm > maxWidthEm) {
    maxWidth = wideWidthEm;
    greedy = wrapAll(paragraphs, maxWidth, measure);
  }
  const lines =
    greedy.length > 1 ? wrapAll(paragraphs, balancedWidth(paragraphs, maxWidth, greedy.length, measure), measure) : greedy;
  return { lines, widthEm: Math.max(0, ...lines.map((l) => measure(l))) };
}
