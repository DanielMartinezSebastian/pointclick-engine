// Every control of the pixel engine, once: the window draws them from here, and an agent is told what there is and what is wrong. Pure.
import { MOTIONS, PALETTE_NAMES, PATTERNS, SHEETS, type Settings } from "../pixel/settings";
import type { Piece } from "../stage/stage";
import { failed, type Result } from "../result";

type Key<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];
interface Common { label: string; /** Only when it does something. */ when?: (piece: Piece) => boolean }
export type Field = Common & (
  | { kind: "range"; key: Key<number>; min: number; max: number; step: number; unit?: string }
  | { kind: "check"; key: Key<boolean> }
  | { kind: "colour"; key: Key<string> }
  | { kind: "pick"; key: Key<string | number>; options: Readonly<Record<string, string>> });
export interface Section { id: string; label: string; open?: boolean; when?: (piece: Piece) => boolean; fields: readonly Field[] }

const range = (key: Key<number>, label: string, min: number, max: number, step = 1, unit = "", when?: Common["when"]): Field => ({ kind: "range", key, label, min, max, step, unit, ...(when ? { when } : {}) });
const check = (key: Key<boolean>, label: string, when?: Common["when"]): Field => ({ kind: "check", key, label, ...(when ? { when } : {}) }), pick = (key: Key<string | number>, label: string, options: Readonly<Record<string, string>>, when?: Common["when"]): Field => ({ kind: "pick", key, label, options, ...(when ? { when } : {}) });
const colour = (key: Key<string>, label: string, when?: Common["when"]): Field => ({ kind: "colour", key, label, ...(when ? { when } : {}) });
const model = ({ kind }: Piece) => kind === "model", picture = ({ kind }: Piece) => kind === "picture", own = (piece: Piece) => model(piece) && !piece.lit, dithered = ({ settings }: Piece) => settings.dither;

export const SECTIONS: readonly Section[] = [
  { id: "picture", label: "Imagen", when: picture, fields: [
    check("cutout", "Quitar el fondo"), range("cutoutTolerance", "Cuánto fondo quitar", 0, 60, 1, "", ({ settings }) => settings.cutout), check("cutoutInside", "También lo de dentro", ({ settings }) => settings.cutout),
    pick("sheet", "Hoja de sprites", SHEETS), range("columns", "Columnas", 1, 32, 1, "", ({ settings }) => settings.sheet === "grid"), range("rows", "Filas", 1, 32, 1, "", ({ settings }) => settings.sheet === "grid"), range("relief", "Relieve para la luz", 0, 100, 5, " %"),
  ] },
  { id: "grid", label: "Píxeles", fields: [
    pick("samples", "Muestras", { 1: "1 · tosco", 2: "4 por píxel", 4: "16 por píxel", 6: "36 por píxel" }), pick("reduce", "Color de cada píxel", { sample: "El más representativo", average: "La media, suave" }),
    range("coverage", "Lo que hay que cubrir para pintar", 0.1, 0.9, 0.05), range("islands", "Borrar motas de menos de", 0, 16, 1, " px"), check("orphans", "Quitar píxeles sueltos"), range("stability", "Estabilidad entre fotogramas", 0, 100, 5, " %"),
  ] },
  { id: "view", label: "Cámara y corte", when: model, fields: [
    range("elevation", "Vista desde arriba", -85, 85, 1, "°"), range("cutNear", "Quitar por delante", 0, 95, 1, " %"), range("cutFar", "Quitar por detrás", 0, 95, 1, " %"), range("leanX", "Tumbar hacia delante", -180, 180, 5, "°"), range("leanZ", "Tumbar de lado", -180, 180, 5, "°"),
  ] },
  { id: "light", label: "Luz y contraluz", when: model, fields: [
    pick("shading", "Sombreado", { toon: "Por bandas", pbr: "El del modelo", clay: "Arcilla", flat: "Sin luz" }, own), range("shadeBands", "Tonos de luz", 2, 8, 1, "", (piece) => own(piece) && piece.settings.shading === "toon"), range("light", "De dónde viene la luz", -180, 180, 5, "°", own), range("lightHeight", "A qué altura", 0, 85, 5, "°", own),
    range("keyLight", "Luz principal", 0, 200, 5, " %", own), colour("keyColor", "Color de la luz", own), range("fillLight", "Relleno", 0, 200, 5, " %", own), colour("fillColor", "Color del relleno", own), check("castShadows", "Se hace sombra a sí mismo", own),
    range("rimLight", "Contraluz", 0, 100, 5, " %"), colour("rimColor", "Color del contraluz", own),
  ] },
  { id: "shape", label: "Forma", when: model, fields: [check("facets", "Caras planas, como tallado"), range("grid", "Encajar en bloques", 0, 32), range("stretch", "Alto y delgado, o bajo y ancho", 50, 150, 5, " %"), range("twist", "Retorcer", -180, 180, 5, "°")] },
  { id: "colour", label: "Color", open: true, fields: [
    pick("palette", "Paleta", PALETTE_NAMES), pick("colorMode", "Elegir el color", { perceptual: "Como lo ve el ojo", color: "Por cercanía RGB", luminance: "Solo por su luz" }, ({ settings }) => settings.palette !== "render"),
    range("brightness", "Brillo", -50, 50), range("contrast", "Contraste", -50, 50), range("saturation", "Saturación", -100, 100, 5), range("hue", "Tono", -180, 180, 5, "°"),
  ] },
  { id: "dither", label: "Trama", fields: [
    check("dither", "Mezclar colores con una trama"), pick("pattern", "Patrón", PATTERNS, dithered), pick("ditherMode", "Se aplica", { color: "Al elegir el color", lighting: "A la luz, sobre la superficie" }, (piece) => dithered(piece) && own(piece)), range("ditherStrength", "Intensidad", 0, 100, 5, " %", dithered),
    range("surfaceDensity", "Densidad sobre la superficie", 6, 80, 2, "", (piece) => dithered(piece) && piece.settings.ditherMode === "lighting"), pick("patternScale", "Escala", { 1: "1 px", 2: "2 px", 3: "3 px", 4: "4 px" }, dithered), pick("patternRotation", "Giro del patrón", { 0: "0°", 90: "90°", 180: "180°", 270: "270°" }, dithered),
    pick("ditherZone", "Dónde", { all: "En todo", shadows: "En las sombras", midtones: "En los medios tonos", highlights: "En las luces" }, dithered),
  ] },
  { id: "line", label: "Línea", fields: [
    pick("outline", "Contorno", { none: "Sin contorno", outside: "Por fuera", inside: "Por dentro" }), pick("outlineInk", "Tinta", { palette: "El más oscuro", shade: "Cada color, en sombra", custom: "Otro color" }, ({ settings }) => settings.outline !== "none"),
    colour("outlineHex", "Color de la línea", ({ settings }) => settings.outline !== "none" && settings.outlineInk === "custom"), check("corners", "Cerrar las esquinas", ({ settings }) => settings.outline !== "none"), range("innerLines", "Líneas interiores", 0, 100, 5, " %", model),
  ] },
  { id: "motion", label: "Movimiento añadido", fields: [pick("motion", "Movimiento añadido", MOTIONS), range("motionAmount", "Cantidad", 5, 100, 5, " %", ({ settings }) => !["none", "spin"].includes(settings.motion)), check("inPlace", "Anda en el sitio", model)] },
];
export const FIELDS: readonly Field[] = SECTIONS.flatMap(({ fields }) => fields);

/** What is wrong with some settings, before drawing with them; `null`, nothing. Those that no control changes (the palette of one's own, the clip…) are looked at by whoever takes them. */
export function wrongSettings(settings: Record<string, unknown>, known: Readonly<Settings>): Result<never> | null {
  for (const [key, value] of Object.entries(settings)) {
    if (!(key in known)) return failed("no-such-setting", `There is no setting "${key}".`, `There are: ${Object.keys(known).join(", ")}.`);
    const field = FIELDS.find((one) => one.key === key); if (!field) continue;
    if (field.kind === "range" && (typeof value !== "number" || !Number.isFinite(value) || value < field.min || value > field.max)) return failed("bad-value", `\`${key}\` goes from ${field.min} to ${field.max}, and it is ${JSON.stringify(value)}.`);
    if (field.kind === "check" && typeof value !== "boolean") return failed("bad-value", `\`${key}\` is true or false, and it is ${JSON.stringify(value)}.`);
    if (field.kind === "pick" && !Object.keys(field.options).includes(String(value))) return failed("bad-value", `\`${key}\` cannot be ${JSON.stringify(value)}.`, `It can be: ${Object.keys(field.options).join(", ")}.`);
    if (field.kind === "colour" && !(typeof value === "string" && /^#[\da-f]{6}$/i.test(value))) return failed("bad-value", `\`${key}\` is a colour such as #ffc857, and it is ${JSON.stringify(value)}.`);
  }
  return null;
}
