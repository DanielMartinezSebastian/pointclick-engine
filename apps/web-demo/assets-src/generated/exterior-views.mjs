// Capas cercanas de las vistas al exterior (20.18, ADR-0016). Uso: node exterior-views.mjs
//
// Las placas aprobadas (engine-door-plate, Q-036; town-sky-plate, Q-037) traen en magenta lo que
// es exterior. Como no son idénticas píxel a píxel al fondo, de ellas solo se toma el alfa
// (`postprocess.mjs chroma` y `apply-alpha`): los píxeles siguen siendo los del fondo de la
// escena, así que no hay costuras con lo que ya está alineado con él (vallas, cajas, estados).
// - bg-engine-door-near.png: la caja de la puerta de bg-engine, con el hueco transparente.
// - bg-town-near.png: la franja de arriba de bg-town, con el cielo transparente.
// - bg-town-view.png: el pueblo que se ve por la puerta de la sala de máquinas (un recorte de la
//   anterior: casas y empedrado, con el cielo transparente).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");
const BG = path.join(HERE, "../../public/assets/adventure/background");
const TMP = mkdtempSync(path.join(os.tmpdir(), "exterior-views-"));
const FRAME = [1920, 1080];

/** Caja de la puerta de la sala de máquinas (px de bg-engine): marco y hueco. */
export const ENGINE_DOOR_BOX = { x0: 0, y0: 230, x1: 260, y1: 860 };
/** Donde la placa trae el hueco de la puerta (solo ahí se quita el magenta). */
const ENGINE_DOOR_GLASS = { x0: 30, y0: 270, x1: 190, y1: 800 };
/** Franja de bg-town donde está el cielo (y el borde de casas, árboles y humo). */
export const TOWN_BAND = { x0: 0, y0: 0, x1: 1920, y1: 600 };
const TOWN_SKY = { x0: 0, y0: 0, x1: 1920, y1: 470 };
/** El árbol de damero (textura que falta, a propósito): su magenta no es cielo. */
const TOWN_CHECKER_TREE = { x0: 1440, y0: 40, x1: 1770, y1: 300 };
/** El pueblo visto por la puerta de la sala de máquinas: casas, portón y empedrado. */
export const TOWN_VIEW = { x0: 520, y0: 60, x1: 1160, y1: 820 };

const rectArg = (r) => [r.x0 / FRAME[0], r.y0 / FRAME[1], (r.x1 - r.x0) / FRAME[0], (r.y1 - r.y0) / FRAME[1]].join(",");
const post = (...args) => execFileSync(process.execPath, [path.join(HERE, "postprocess.mjs"), ...args], { stdio: "inherit" });
const crop = (r) => ({ left: r.x0, top: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0 });

/** El fondo `bg` con el alfa del magenta de `plate` dentro de `rect` (px del encuadre). */
async function backgroundWithPlateAlpha(plate, bg, rect, name) {
  const plateFull = path.join(TMP, `${name}-plate.png`);
  await sharp(path.join(RAW, plate)).resize(...FRAME, { fit: "fill" }).png().toFile(plateFull);
  const cut = path.join(TMP, `${name}-cut.png`);
  post("chroma", plateFull, cut, "--tolerance", "90", "--rect", rectArg(rect));
  const out = path.join(TMP, `${name}-alpha.png`);
  post("apply-alpha", cut, path.join(BG, bg), out);
  return out;
}

/** Vuelve opaco el damero del árbol (magenta o negro en el fondo) que el recorte del cielo quitó. */
async function keepChecker(file) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const t = TOWN_CHECKER_TREE;
  for (let y = t.y0; y < t.y1; y++) {
    for (let x = t.x0; x < t.x1; x++) {
      const i = (y * info.width + x) * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const magenta = r > 170 && b > 150 && g < 110;
      const black = r < 50 && g < 50 && b < 60;
      if (magenta || black) data[i + 3] = 255;
    }
  }
  const out = file.replace(/\.png$/, "-tree.png");
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(out);
  return out;
}

async function main() {
  const engine = await backgroundWithPlateAlpha("engine-door-plate/v1.png", "bg-engine.jpg", ENGINE_DOOR_GLASS, "engine");
  await sharp(engine).extract(crop(ENGINE_DOOR_BOX)).png({ compressionLevel: 9 }).toFile(path.join(BG, "bg-engine-door-near.png"));
  const town = await keepChecker(await backgroundWithPlateAlpha("town-sky-plate/v1.png", "bg-town.jpg", TOWN_SKY, "town"));
  await sharp(town).extract(crop(TOWN_BAND)).png({ palette: true, colors: 256, dither: 0.5, compressionLevel: 9 })
    .toFile(path.join(BG, "bg-town-near.png"));
  await sharp(town).extract(crop(TOWN_VIEW)).png({ compressionLevel: 9 }).toFile(path.join(BG, "bg-town-view.png"));
  console.log(`listo: ${BG}`);
}

try {
  await main();
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
