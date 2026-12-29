// Text in the game's font, as Text::displayText / makeGameCharacter paint it: glyphs of 12 rows with data and mask (the outline goes in black), lines
// broken at the last space, and centred or on the left. The extractor makes the font (widths, glyphs and colours) in `font.json`, next to the other
// assets.

import { type BitmapFont, type BitmapGlyph } from "@pointclick-engine/engine-core";
import { renderBitmapText } from "@pointclick-engine/engine-renderer-r3f/advanced";

export interface BassFont extends BitmapFont {
  colors: { foster: string; pointer: string; edge: string };
}
/** As the extractor writes it. */
interface StoredFont {
  height: number;
  widths: number[];
  /** For each glyph, 12 rows of 16-bit [data, mask] (bit 15 = column 0). */
  glyphs: [number, number][][];
  colors: { foster: string; pointer: string; edge: string };
}

let fontPromise: Promise<BassFont> | null = null;
export function loadBassFont(url = "/assets/demos/bass-ref/font.json"): Promise<BassFont> {
  fontPromise ??= fetch(url).then(async (r) => fontOf((await r.json()) as StoredFont));
  return fontPromise;
}

/**
 * The game's own character set: the index is `code - 0x20` of its table, with accented letters in the place of some ASCII signs. Whatever is missing
 * falls back to its letter without the accent.
 */
const SPECIAL: Record<string, number> = {
  "ü": 3, "’": 7, "'": 7, "ß": 8, "ö": 9, "ä": 10, "é": 11, "ç": 15, "á": 28, "ê": 29, "û": 30, "ô": 32, "â": 59,
  "ú": 60, "è": 61, "Ç": 62, "î": 63, "ï": 91, "Ü": 93, "Ö": 95, "<": 96, ">": 97, "/": 98, "Ä": 100, "É": 102,
  "í": 103, "ó": 104, "ë": 105, "¿": 106, "¡": 107, "Ñ": 108, "ñ": 109, "ì": 110, "ò": 111, "Á": 112, "à": 113,
  "ù": 114, "Ó": 115, "Ú": 122, "Å": 99, "å": 101, "ã": 117, "Õ": 118, "õ": 119, "Ã": 120, "Ê": 121, "Â": 124, "«": 2, "»": 2, "“": 2, "”": 2, "—": 13, "–": 13, "…": 14, "Í": 41,
};
/** ASCII signs whose place is taken by a letter: they do not exist in this font. */
const MISSING = new Set(["#", "(", ")", "*", "+", "/", "<", "=", ">", "@", "[", "\\", "]", "^", "_", "{", "|", "}", "~"]);

function glyphIndex(ch: string): number {
  if (ch in SPECIAL) return SPECIAL[ch]!;
  const code = ch.charCodeAt(0);
  if (code >= 0x20 && code < 0x80 && !MISSING.has(ch)) return code - 0x20;
  const plain = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return plain !== ch && plain.length === 1 ? glyphIndex(plain) : 0;
}

/** The game's lettering for the engine. makeGameCharacter paints one column more than it advances: the outline treads on the next letter. */
function fontOf({ height, widths, glyphs, colors }: StoredFont): BassFont {
  const all = glyphs.map((rows, i): BitmapGlyph => {
    const seen = ~(0xffff >> (widths[i]! + 1));
    return { advance: widths[i]!, ink: rows.map(([data, mask]) => data & mask & seen), edge: rows.map(([data, mask]) => ~data & mask & seen) };
  });
  return { lineHeight: height, colors, glyph: (character) => all[glyphIndex(character)]! };
}

export interface BassTextBlock {
  canvas: HTMLCanvasElement;
  /** Width of the block (the game's `pixelWidth`) and height (12 per line), in native pixels. */
  width: number;
  height: number;
  /** Real width of the longest line (what the game uses for the text under the cursor). */
  textWidth: number;
}

/**
 * An option of the dialogue chooser (Logic::fnChooser): the text at full width over a checkerboard (every other empty pixel takes colour 1 of the
 * palette, almost black). `width` is that of the screen (320) or, in a narrow window, that of what is seen: the text breaks into more lines.
 */
export function renderChooserLine(font: BassFont, text: string, color: string, stipple = "#1c1c18", width = 320): BassTextBlock {
  const block = renderBassText(font, text, width, color, "left");
  const ctx = block.canvas.getContext("2d")!;
  const data = ctx.getImageData(0, 0, block.width, block.height);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(stipple.slice(i, i + 2), 16));
  for (let y = 0; y < block.height; y++) for (let x = (y & 1); x < block.width; x += 2) {
    const i = (y * block.width + x) * 4;
    if (data.data[i + 3] === 0) data.data.set([r!, g!, b!, 255], i);
  }
  ctx.putImageData(data, 0, 0);
  return block;
}

/**
 * Paints `text` at native resolution, in a block of `pixelWidth` (Text::displayText cuts on reaching the width: the line stays one pixel below it).
 */
export function renderBassText(font: BassFont, text: string, pixelWidth: number, color: string, align: "center" | "left"): BassTextBlock {
  // Whatever has no letter is a space, and lines break there too.
  return renderBitmapText(font, [...text].map((character) => (glyphIndex(character) === 0 ? " " : character)).join(""), { max: pixelWidth - 1, width: pixelWidth, color, edge: font.colors.edge, align });
}
