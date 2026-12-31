// Everything that can be set, its starting values, and the ready-made styles.

export const PALETTES = {
  render: [],
  expedition: ["#172038", "#253a50", "#3e5b68", "#63898a", "#a4b9ad", "#e6e2cf", "#fff4dc", "#633c38", "#a56148", "#d79366", "#efc797", "#753c4d", "#b85c58", "#df8b62", "#47726b", "#7ca37b"],
  sweetie: ["#1a1c2c", "#5d275d", "#b13e53", "#ef7d57", "#ffcd75", "#a7f070", "#38b764", "#257179", "#29366f", "#3b5dc9", "#41a6f6", "#73eff7", "#f4f4f4", "#94b0c2", "#566c86", "#333c57"],
  pico8: ["#000000", "#1d2b53", "#7e2553", "#008751", "#ab5236", "#5f574f", "#c2c3c7", "#fff1e8", "#ff004d", "#ffa300", "#ffec27", "#00e436", "#29adff", "#83769c", "#ff77a8", "#ffccaa"],
  gameboy: ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"],
  c64: ["#000000", "#626262", "#898989", "#adadad", "#ffffff", "#9f4e44", "#cb7e75", "#6d5412", "#a1683c", "#c9d487", "#9ae29b", "#5cab5e", "#6abfc6", "#887ecb", "#50459b", "#a057a3"],
  ega: ["#000000", "#0000aa", "#00aa00", "#00aaaa", "#aa0000", "#aa00aa", "#aa5500", "#aaaaaa", "#555555", "#5555ff", "#55ff55", "#55ffff", "#ff5555", "#ff55ff", "#ffff55", "#ffffff"],
  cga: ["#000000", "#55ffff", "#ff55ff", "#ffffff"],
  ink: ["#182637", "#f1eddb"],
  graphite: ["#202735", "#576374", "#9ba6af", "#e9edf0"],
  phosphor: ["#12352b", "#326448", "#83a65b", "#d8e6a3"],
  amber: ["#301c20", "#80502d", "#cc914d", "#ffe1a0"],
  copper: ["#241e30", "#493247", "#70404b", "#a65c4d", "#ca8055", "#e9ad75", "#f3d09b", "#fff0cc"],
  ocean: ["#142335", "#243b5e", "#315d7a", "#39838e", "#5fa7a3", "#9fc9bd", "#d3e2d5", "#f3f5e5"],
  pastel: ["#343747", "#69617b", "#a4809c", "#d8a3b2", "#f1c8b9", "#f8e7c6", "#c2d0a6", "#86b7ad", "#7398b6", "#a9b5d3", "#dbd6e5", "#fcf5e9"],
  neon: ["#161527", "#34234d", "#66305f", "#b93c80", "#fa6393", "#ffb48e", "#ffe6ad", "#9cdb6f", "#35ac8c", "#337bb0", "#7586d2", "#d3d5ec"],
} as const;

export const PALETTE_NAMES = {
  render: "Colores del render", custom: "Mi paleta", expedition: "Expedición · 16", sweetie: "Sweetie-16 · 16", pico8: "PICO-8 · 16", c64: "Commodore 64 · 16", ega: "EGA · 16",
  neon: "Neón · 12", pastel: "Pastel · 12", copper: "Cobre · 8", ocean: "Océano · 8", gameboy: "Game Boy · 4", cga: "CGA · 4", graphite: "Grafito · 4", phosphor: "Fósforo · 4",
  amber: "Ámbar · 4", ink: "Tinta · 2",
} as const;

export const PATTERNS = {
  bayer2: "Bayer 2 × 2", bayer4: "Bayer 4 × 4", bayer8: "Bayer 8 × 8", checker: "Damero", lines: "Líneas", diagonal: "Rayado diagonal", dots: "Puntos agrupados",
  noise: "Grano fijo", floyd: "Difusión Floyd–Steinberg", custom: "Mi trama 4 × 4",
} as const;

export const SHEETS = { none: "No: es un solo dibujo", grid: "En cuadrícula", pieces: "Dibujos sueltos" } as const;
export const SIZES = [16, 24, 32, 48, 64, 96, 128, 160, 192, 256, 320, 352, 384, 448];

export const MOTIONS = {
  none: "Ninguno", spin: "Girar sobre sí mismo", sway: "Mecerse", bounce: "Botar", float: "Flotar", shake: "Temblar",
} as const;

export const LAYERS = {
  final: "Resultado", albedo: "Color sin luz", normal: "Normales", emissive: "Emisivo", depth: "Profundidad", material: "Material",
} as const;
export type Layer = keyof typeof LAYERS;

export type Settings = {
  // Grid
  /** Width of the canvas, and its height; with 0, as high as it is wide. */
  size: number; height: number; samples: number; coverage: number; reduce: "sample" | "average";
  // Camera
  angle: number; elevation: number; span: number; targetY: number;
  /** Where it looks, from the middle of the model. */
  targetX: number; targetZ: number;
  /** How much of the model is taken away, from the front and from the back (0 to 100): a wall, or a roof seen from above. */
  cutNear: number; cutFar: number;
  /** How big a model is: as the view (every one the same), as its file says, or `tallUnits` high. */
  sizing: "fit" | "real" | "own"; tallUnits: number;
  /** How it is laid down, in degrees: some come lying on their back. */
  leanX: number; leanZ: number;
  /** The place of the model that is its origin, where its feet are: from the middle of its base. */
  originX: number; originY: number; originZ: number;
  // Only for flat pictures: their background, and how much they stand out
  cutout: boolean; cutoutTolerance: number; cutoutInside: boolean; relief: number;
  // How a sprite sheet is cut
  sheet: "none" | "grid" | "pieces"; columns: number; rows: number;
  // Movement
  clip: string; frames: number; fps: number; inPlace: boolean; motion: keyof typeof MOTIONS; motionAmount: number;
  // Shape
  stretch: number; twist: number; grid: number; facets: boolean;
  // Light
  shading: "toon" | "pbr" | "clay" | "flat"; shadeBands: number; light: number; lightHeight: number; keyLight: number; keyColor: string; fillLight: number; fillColor: string;
  rimLight: number; rimColor: string; castShadows: boolean;
  // Colour
  brightness: number; contrast: number; saturation: number; hue: number;
  /** What the light where it stands multiplies red, green and blue by. */
  tint: number[];
  palette: keyof typeof PALETTE_NAMES; customPalette: string[]; colorMode: "perceptual" | "color" | "luminance";
  // Pattern
  dither: boolean; ditherMode: "color" | "lighting"; patternSpace: "surface" | "screen"; surfaceDensity: number; pattern: keyof typeof PATTERNS; ditherStrength: number;
  patternScale: number; patternRotation: number; ditherZone: "all" | "shadows" | "midtones" | "highlights"; customPattern: number[];
  // Line and clean-up
  outline: "none" | "outside" | "inside"; outlineInk: "palette" | "shade" | "custom"; outlineHex: string; corners: boolean; innerLines: number;
  islands: number; orphans: boolean; stability: number;
};

export const DEFAULTS: Settings = {
  size: 96, height: 0, samples: 4, coverage: .5, reduce: "sample",
  angle: 0, elevation: 10, span: 3.4, targetY: 1.3, targetX: 0, targetZ: 0, cutNear: 0, cutFar: 0,
  sizing: "fit", tallUnits: 2, leanX: 0, leanZ: 0, originX: 0, originY: 0, originZ: 0,
  cutout: false, cutoutTolerance: 12, cutoutInside: false, relief: 35, sheet: "none", columns: 1, rows: 1,
  clip: "walk", frames: 12, fps: 12, inPlace: true, motion: "none", motionAmount: 50,
  stretch: 100, twist: 0, grid: 0, facets: false,
  shading: "toon", shadeBands: 4, light: -45, lightHeight: 45, keyLight: 80, keyColor: "#ffefd7", fillLight: 38, fillColor: "#d9e9ff", rimLight: 0, rimColor: "#9fd8ff", castShadows: true,
  brightness: 0, contrast: 0, saturation: 0, hue: 0, tint: [1, 1, 1],
  palette: "expedition", customPalette: [...PALETTES.expedition], colorMode: "perceptual",
  dither: false, ditherMode: "color", patternSpace: "surface", surfaceDensity: 24, pattern: "bayer4", ditherStrength: 35, patternScale: 1, patternRotation: 0, ditherZone: "all",
  customPattern: [0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0],
  outline: "outside", outlineInk: "palette", outlineHex: "#172038", corners: false, innerLines: 0, islands: 3, orphans: true, stability: 0,
};

/** A style changes how it is drawn, never the model, its movement or the camera. */
/** `own`: takes that many colours out of the model instead of a ready-made palette. */
export const STYLES: { id: string; name: string; hint: string; own?: number; settings: Partial<Settings> }[] = [
  { id: "adventure", name: "Aventura", hint: "96 px, dieciséis colores propios y contorno", own: 16, settings: { size: 96 } },
  { id: "tiny", name: "Compacto", hint: "48 px, para verse pequeño", settings: { size: 48, palette: "sweetie", shadeBands: 3, coverage: .4 } },
  { id: "vga", name: "VGA de los noventa", hint: "Render con 32 colores propios y sin contorno", own: 32, settings: { size: 128, shading: "pbr", outline: "none", saturation: 10, contrast: 10, orphans: false } },
  { id: "selout", name: "Línea suave", hint: "Contorno teñido y líneas interiores", own: 16, settings: { size: 96, outlineInk: "shade", innerLines: 45, rimLight: 60 } },
  { id: "pico", name: "PICO-8", hint: "32 px y su paleta", settings: { size: 32, palette: "pico8", shadeBands: 2, coverage: .4, contrast: 15, saturation: 20 } },
  { id: "gameboy", name: "Game Boy", hint: "Cuatro verdes con trama", settings: { size: 64, palette: "gameboy", colorMode: "luminance", dither: true, pattern: "bayer2", ditherStrength: 60, contrast: 25 } },
  { id: "c64", name: "Commodore 64", hint: "Damero entre sus colores", settings: { size: 64, palette: "c64", dither: true, pattern: "checker", ditherStrength: 45, outline: "none", saturation: 15 } },
  { id: "ink", name: "Tinta y puntos", hint: "Dos colores, trama pegada a la forma", settings: { size: 128, palette: "ink", colorMode: "luminance", dither: true, ditherMode: "lighting", shadeBands: 2, contrast: 25, pattern: "dots", ditherStrength: 100, surfaceDensity: 34, innerLines: 40, orphans: false } },
  { id: "engraving", name: "Ámbar grabado", hint: "Rayado sobre las sombras", settings: { size: 128, palette: "amber", colorMode: "luminance", dither: true, pattern: "diagonal", ditherStrength: 70, ditherZone: "shadows", orphans: false } },
  { id: "lowpoly", name: "Piedra tallada", hint: "Facetas y formas a bloques", own: 8, settings: { size: 96, facets: true, grid: 12, shadeBands: 5, innerLines: 25 } },
];

/** What a style may leave behind when another one is chosen. */
const DRAWING = ["size", "coverage", "shading", "shadeBands", "rimLight", "brightness", "contrast", "saturation", "hue", "palette", "colorMode", "dither", "ditherMode", "pattern", "ditherStrength",
  "patternScale", "patternRotation", "ditherZone", "surfaceDensity", "outline", "outlineInk", "innerLines", "orphans", "facets", "grid"] as const satisfies readonly (keyof Settings)[];
export function withStyle(settings: Settings, style: Partial<Settings>): Settings {
  return { ...settings, ...Object.fromEntries(DRAWING.map((key) => [key, DEFAULTS[key]])), ...style };
}

/**
 * A flat picture already has its light painted: it is not lit again, and there are no parts to draw lines between. If it fills its rectangle it has no silhouette
 * either.
 */
export function forPicture(settings: Settings, opaque: boolean): Settings {
  return { ...settings, shading: "flat", ditherMode: "color", innerLines: 0, facets: false, grid: 0, ...(opaque ? { outline: "none", rimLight: 0 } : {}) };
}
/** Back from a picture to a model. */
export const forModel = (settings: Settings): Settings => ({ ...settings, shading: DEFAULTS.shading, outline: DEFAULTS.outline, elevation: DEFAULTS.elevation });

export const paletteColors = (settings: Pick<Settings, "palette" | "customPalette">): readonly string[] => settings.palette === "custom" ? settings.customPalette : PALETTES[settings.palette];

export function parsePalette(text: string): string[] {
  const tokens = text.trim().split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length || tokens.some((token) => !/^#?(?:[\da-f]{3}|[\da-f]{6})$/i.test(token))) throw new Error("Usa colores HEX como #172038 o #fff, separados por espacios, comas o saltos de línea.");
  const colors = [...new Set(tokens.map((token) => {
    const hex = token.replace(/^#/, "").toLowerCase();
    return `#${hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex}`;
  }))];
  if (colors.length < 2 || colors.length > 64) throw new Error("La paleta debe tener entre 2 y 64 colores distintos.");
  return colors;
}
