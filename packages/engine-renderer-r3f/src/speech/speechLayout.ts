/**
 * Layout of the text of a bubble (pure: without React, three or the DOM).
 *
 * The text is broken into lines ONCE, with widths measured from the real font, and the renderer paints them as they are (without breaking them
 * again). That way the bubble has its final size from the first letter, and typing moves nothing.
 *
 * The lines come out balanced (like `text-wrap: balance` in CSS): the smallest width that keeps the number of lines of the greedy split is found, so
 * that no word is left alone at the end and no long line sits over a short one.
 */

/** Width of a text in `em` (1 = the font size). */
export type MeasureText = (text: string) => number;

export interface SpeechLayoutOptions {
  /** Widest a line can be, in em. */
  maxWidthEm: number;
  /** If `maxWidthEm` gives more lines, this width is allowed (long texts, less tall). */
  wideWidthEm?: number;
  /** Number of lines from which `wideWidthEm` is used. */
  wideAfterLines?: number;
}

export interface SpeechLayout {
  lines: string[];
  /** Width of the longest line, in em. */
  widthEm: number;
}

export const DEFAULT_SPEECH_LAYOUT: Required<SpeechLayoutOptions> = {
  maxWidthEm: 14,
  wideWidthEm: 19,
  wideAfterLines: 5,
};

/** Breaks a word wider than `width` into pieces that fit (letter by letter). */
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

/** Greedy split of a paragraph into lines of up to `width` em. */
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
 * Smallest width (in em, to the precision of `step`) that splits the text into `targetLines` lines or fewer. The greedy split is monotonic: the
 * wider, the same or fewer lines.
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

/** Balanced lines and width of the text of a bubble. */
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
