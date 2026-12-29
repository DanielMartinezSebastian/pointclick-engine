/**
 * Bitmap lettering, like that of classic games: measuring, breaking into lines and painting pixel by pixel. It does not know where it is painted.
 * Everything in pixels of the game.
 */
export interface BitmapGlyph {
  /** How far it is to the next letter. */
  advance: number;
  /** One bit per column in each row: the highest of `BITMAP_COLUMNS` is the first. */
  ink: readonly number[];
  /** The outline, likewise. */
  edge?: readonly number[];
}

export interface BitmapFont {
  /** How far down the next line is. */
  lineHeight: number;
  /** Rows and columns that a letter sticks out of its place, above and to the left (the outline). */
  margin?: number;
  /** The outlines of all the letters go under all the inks; otherwise, the one of a letter treads on the previous one. */
  edgesFirst?: boolean;
  /** The letter of a character; for whatever is missing, the drawing the game prefers. */
  glyph(character: string): BitmapGlyph;
}

/** Columns that fit in a row of a letter. */
export const BITMAP_COLUMNS = 16;
const FIRST = 1 << (BITMAP_COLUMNS - 1);

export const measureBitmapText = (font: BitmapFont, text: string): number => [...text].reduce((sum, character) => sum + font.glyph(character).advance, 0);

/** Breaks at the spaces into lines of `max` pixels at most. A longer word stays whole in its own. */
export function wrapBitmapText(font: BitmapFont, text: string, max: number): string[] {
  const lines: string[] = [];
  let line: string | null = null, width = 0;
  const space = font.glyph(" ").advance;
  for (const word of text.split(" ")) {
    const own = measureBitmapText(font, word);
    if (line !== null && width + space + own <= max) { line += ` ${word}`; width += space + own; continue; }
    // A space that no longer fits does not start a line.
    if (line !== null && word === "") continue;
    if (line !== null) lines.push(line);
    line = word;
    width = own;
  }
  return line === null ? lines : [...lines, line];
}

/** What fits of a text in `max` pixels, without breaking it. */
export function fitBitmapText(font: BitmapFont, text: string, max: number): string {
  let width = 0, out = "";
  for (const character of text) {
    width += font.glyph(character).advance;
    if (width > max) break;
    out += character;
  }
  return out;
}

export interface BitmapTextLayout {
  lines: string[];
  /** The whole gap, with the margin of the outline. */
  width: number;
  height: number;
  /** The longest line, without margin. */
  textWidth: number;
}

export interface BitmapTextOptions {
  /** Widest a line can be. */
  max: number;
  align?: "left" | "center";
  /** The width in which the lines are placed; by default, that of the longest. */
  width?: number;
}

export function layoutBitmapText(font: BitmapFont, text: string, { max, width }: BitmapTextOptions): BitmapTextLayout {
  const lines = wrapBitmapText(font, text, max), margin = font.margin ?? 0, textWidth = Math.max(0, ...lines.map((line) => measureBitmapText(font, line)));
  return { lines, textWidth, width: (width ?? textWidth) + 2 * margin, height: lines.length * font.lineHeight + 2 * margin };
}

/** Goes over the painted pixels, in the order in which they have to be painted. */
export function plotBitmapText(font: BitmapFont, { lines, width }: BitmapTextLayout, align: "left" | "center", plot: (x: number, y: number, kind: "ink" | "edge") => void): void {
  const margin = font.margin ?? 0, room = width - 2 * margin;
  const draw = (kinds: readonly ("ink" | "edge")[]) => lines.forEach((line, row) => {
    let x = align === "center" ? (room - measureBitmapText(font, line)) >> 1 : 0;
    for (const character of line) {
      const glyph = font.glyph(character);
      for (const kind of kinds) glyph[kind]?.forEach((bits, y) => {
        for (let column = 0; column < BITMAP_COLUMNS; column++) if (bits & (FIRST >> column)) plot(x + column, row * font.lineHeight + y, kind);
      });
      x += glyph.advance;
    }
  });
  if (font.edgesFirst) { draw(["edge"]); draw(["ink"]); } else draw(["edge", "ink"]);
}

/** The one-pixel outline around an ink that leaves its first row and its first column free. */
export function outlineBitmap(ink: readonly number[]): number[] {
  const wide = (row: number) => row | (row << 1) | (row >> 1), rows = [0, ...ink.map(wide), 0];
  return ink.map((row, y) => (rows[y]! | rows[y + 1]! | rows[y + 2]!) & ~row & (2 * FIRST - 1));
}
