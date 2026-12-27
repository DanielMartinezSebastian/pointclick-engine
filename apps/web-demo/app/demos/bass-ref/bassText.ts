// Texto con la fuente del juego, como lo pinta Text::displayText / makeGameCharacter: glifos de 12 filas con dato
// y máscara (el borde va en negro), partido de líneas por el último espacio y líneas centradas o a la izquierda.
// La fuente (anchos, glifos y colores) la genera el extractor en `font.json`, junto a los demás assets.

export interface BassFont {
  height: number;
  widths: number[];
  /** Por glifo, 12 filas de [dato, máscara] de 16 bits (bit 15 = columna 0). */
  glyphs: [number, number][][];
  colors: { foster: string; pointer: string; edge: string };
}

let fontPromise: Promise<BassFont> | null = null;
export function loadBassFont(url = "/assets/demos/bass-ref/font.json"): Promise<BassFont> {
  fontPromise ??= fetch(url).then((r) => r.json() as Promise<BassFont>);
  return fontPromise;
}

/**
 * Juego de caracteres propio del juego: el índice es `código - 0x20` de su tabla, con letras acentuadas en el
 * sitio de algunos signos ASCII. Lo que no está, se cae a su letra sin tilde.
 */
const SPECIAL: Record<string, number> = {
  "ü": 3, "’": 7, "'": 7, "ß": 8, "ö": 9, "ä": 10, "é": 11, "ç": 15, "á": 28, "ê": 29, "û": 30, "ô": 32, "â": 59,
  "ú": 60, "è": 61, "Ç": 62, "î": 63, "ï": 91, "Ü": 93, "Ö": 95, "<": 96, ">": 97, "/": 98, "Ä": 100, "É": 102,
  "í": 103, "ó": 104, "ë": 105, "¿": 106, "¡": 107, "Ñ": 108, "ñ": 109, "ì": 110, "ò": 111, "Á": 112, "à": 113,
  "ù": 114, "Ó": 115, "Ú": 122, "Å": 99, "å": 101, "ã": 117, "Õ": 118, "õ": 119, "Ã": 120, "Ê": 121, "Â": 124, "«": 2, "»": 2, "“": 2, "”": 2, "—": 13, "–": 13, "…": 14, "Í": 41,
};
/** Signos ASCII cuyo hueco ocupa una letra: no existen en esta fuente. */
const MISSING = new Set(["#", "(", ")", "*", "+", "/", "<", "=", ">", "@", "[", "\\", "]", "^", "_", "{", "|", "}", "~"]);

function glyphIndex(ch: string): number {
  if (ch in SPECIAL) return SPECIAL[ch]!;
  const code = ch.charCodeAt(0);
  if (code >= 0x20 && code < 0x80 && !MISSING.has(ch)) return code - 0x20;
  const plain = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return plain !== ch && plain.length === 1 ? glyphIndex(plain) : 0;
}

export interface BassTextBlock {
  canvas: HTMLCanvasElement;
  /** Ancho del bloque (el `pixelWidth` del juego) y alto (12 por línea), en píxeles nativos. */
  width: number;
  height: number;
  /** Ancho real de la línea más larga (lo que usa el juego para el texto bajo el cursor). */
  textWidth: number;
}

/**
 * Parte `text` en líneas de `pixelWidth` como el juego: suma `ancho` por letra y, al llegar al límite, corta en
 * el último espacio. Devuelve las líneas (índices de glifo) y el ancho de cada una sin el espacio final.
 */
function wrap(font: BassFont, text: string, pixelWidth: number): { line: number[]; width: number }[] {
  const glyphs = [...text].map(glyphIndex);
  const lines: { line: number[]; width: number }[] = [];
  let start = 0;
  while (start < glyphs.length) {
    let width = 0, lastSpace = -1, widthAtSpace = 0, end = start;
    for (; end < glyphs.length; end++) {
      const g = glyphs[end]!;
      if (g === 0) { lastSpace = end; widthAtSpace = width; }
      width += font.widths[g] ?? 0;
      if (width >= pixelWidth && lastSpace > start) break;
    }
    if (end >= glyphs.length) {
      lines.push({ line: glyphs.slice(start), width });
      break;
    }
    lines.push({ line: glyphs.slice(start, lastSpace), width: widthAtSpace });
    start = lastSpace + 1;
  }
  return lines;
}

/**
 * Una opción del selector de diálogo (Logic::fnChooser): el texto a todo el ancho sobre un tramado en damero (los
 * píxeles vacíos alternos pasan al color 1 de la paleta, casi negro). `width` es el de la pantalla (320) o, en una
 * ventana estrecha, el de lo que se ve: el texto se parte en más líneas.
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

/** Pinta `text` a resolución nativa (1 píxel = 1 píxel del juego), con transparencia fuera de las letras. */
export function renderBassText(font: BassFont, text: string, pixelWidth: number, color: string, align: "center" | "left"): BassTextBlock {
  const lines = wrap(font, text, pixelWidth);
  const height = font.height * lines.length;
  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext("2d")!;
  lines.forEach(({ line, width }, row) => {
    let x = align === "center" ? (pixelWidth - width) >> 1 : 0;
    for (const g of line) {
      const charWidth = (font.widths[g] ?? 0) + 1;
      const rows = font.glyphs[g] ?? [];
      for (let y = 0; y < font.height; y++) {
        const [data, mask] = rows[y] ?? [0, 0];
        for (let i = 0; i < charWidth; i++) {
          if (!((mask << i) & 0x8000)) continue;
          ctx.fillStyle = (data << i) & 0x8000 ? color : font.colors.edge;
          ctx.fillRect(x + i, row * font.height + y, 1, 1);
        }
      }
      // makeGameCharacter avanza ancho + 1 - 1: el borde de una letra pisa el de la siguiente.
      x += charWidth - 1;
    }
  });
  return { canvas, width: pixelWidth, height, textWidth: Math.max(0, ...lines.map((l) => l.width)) };
}
