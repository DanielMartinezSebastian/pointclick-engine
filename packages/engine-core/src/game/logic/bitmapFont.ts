/**
 * Letra de mapa de bits, como la de los juegos clásicos: medir, partir en líneas y pintar píxel a píxel. No sabe de dónde se pinta.
 * Todo en píxeles del juego.
 */
export interface BitmapGlyph {
  /** Lo que avanza hasta la siguiente letra. */
  advance: number;
  /** Por fila, un bit por columna: el más alto de `BITMAP_COLUMNS` es la primera. */
  ink: readonly number[];
  /** El borde, igual. */
  edge?: readonly number[];
}

export interface BitmapFont {
  /** Lo que baja de una línea a la siguiente. */
  lineHeight: number;
  /** Filas y columnas que el dibujo de una letra se sale por arriba y por la izquierda de su sitio (el borde). */
  margin?: number;
  /** Los bordes de todas las letras van debajo de todas las tintas; sin ello, el de una letra pisa la anterior. */
  edgesFirst?: boolean;
  /** La letra de un carácter; lo que no esté, el dibujo que el juego prefiera. */
  glyph(character: string): BitmapGlyph;
}

/** Columnas que caben en una fila de una letra. */
export const BITMAP_COLUMNS = 16;
const FIRST = 1 << (BITMAP_COLUMNS - 1);

export const measureBitmapText = (font: BitmapFont, text: string): number => [...text].reduce((sum, character) => sum + font.glyph(character).advance, 0);

/** Parte por los espacios en líneas de `max` píxeles como mucho. Una palabra más larga se queda entera en la suya. */
export function wrapBitmapText(font: BitmapFont, text: string, max: number): string[] {
  const lines: string[] = [];
  let line: string | null = null, width = 0;
  const space = font.glyph(" ").advance;
  for (const word of text.split(" ")) {
    const own = measureBitmapText(font, word);
    if (line !== null && width + space + own <= max) { line += ` ${word}`; width += space + own; continue; }
    // Un espacio que ya no cabe no estrena línea.
    if (line !== null && word === "") continue;
    if (line !== null) lines.push(line);
    line = word;
    width = own;
  }
  return line === null ? lines : [...lines, line];
}

/** Lo que cabe de un texto en `max` píxeles, sin partirlo. */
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
  /** El hueco entero, con el margen del borde. */
  width: number;
  height: number;
  /** La línea más larga, sin margen. */
  textWidth: number;
}

export interface BitmapTextOptions {
  /** Ancho máximo de una línea. */
  max: number;
  align?: "left" | "center";
  /** El ancho en el que se colocan las líneas; por defecto, el de la más larga. */
  width?: number;
}

export function layoutBitmapText(font: BitmapFont, text: string, { max, width }: BitmapTextOptions): BitmapTextLayout {
  const lines = wrapBitmapText(font, text, max), margin = font.margin ?? 0, textWidth = Math.max(0, ...lines.map((line) => measureBitmapText(font, line)));
  return { lines, textWidth, width: (width ?? textWidth) + 2 * margin, height: lines.length * font.lineHeight + 2 * margin };
}

/** Recorre los píxeles pintados, en el orden en que hay que pintarlos. */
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

/** El borde de un píxel alrededor de una tinta que deja libres su primera fila y su primera columna. */
export function outlineBitmap(ink: readonly number[]): number[] {
  const wide = (row: number) => row | (row << 1) | (row >> 1), rows = [0, ...ink.map(wide), 0];
  return ink.map((row, y) => (rows[y]! | rows[y + 1]! | rows[y + 2]!) & ~row & (2 * FIRST - 1));
}
