// Capas de las ventanas de la habitación (20.16, ADR-0016). Uso: node window-layers.mjs
//
// - bg-room-window-frame.png: la caja de la ventana del escritorio de room-window-plate (Q-032),
//   con los cristales (magenta) transparentes. Va encima del exterior, alineada con bg-room.
// - bg-room-hallway.png: hallway-window-plate (Q-033) entero, con el cristal de su ventana
//   transparente. Es la imagen del plano del pasillo (el mapa de profundidad sigue valiendo).
// - bg-window-sky.jpg (Q-034), bg-window-mountains.png (Q-038) y bg-window-skyline.png (Q-035):
//   el exterior por capas, las dos últimas sin el magenta y sin halo.
// - bg-window-lit.png: emisiva blanca (4x4) del exterior hasta que llegue la suya (Q-040): con ella
//   el exterior conserva su brillo pintado, sin la luz ni el ambiente de la habitación.
// Los recortes de magenta los hace `postprocess.mjs chroma --rect`; el resto, sharp.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");
const OUT = path.join(HERE, "../../public/assets/adventure/background");
const TMP = mkdtempSync(path.join(os.tmpdir(), "window-layers-"));
const FRAME = [1920, 1080];

/** Caja de la ventana del escritorio en px de bg-room: marco, cortinas y planta. */
export const ROOM_WINDOW_BOX = { x0: 0, y0: 40, x1: 330, y1: 500 };
/** Cristales de cada placa, en px del encuadre (1920x1080): solo ahí se quita el magenta. */
const ROOM_GLASS = { x0: 40, y0: 100, x1: 240, y1: 440 };
const HALL_GLASS = { x0: 850, y0: 315, x1: 1065, y1: 550 };
/** Ancho de las capas del exterior (su encuadre en la escena es mucho menor). */
const SKY_WIDTH = 1200;

const rectArg = (r) => [r.x0 / FRAME[0], r.y0 / FRAME[1], (r.x1 - r.x0) / FRAME[0], (r.y1 - r.y0) / FRAME[1]].join(",");
const chroma = (input, output, rect, tolerance = 90) => execFileSync(process.execPath, [
  path.join(HERE, "postprocess.mjs"), "chroma", input, output, "--tolerance", String(tolerance), ...(rect ? ["--rect", rect] : []),
], { stdio: "inherit" });

/** Quita el halo magenta del borde: en los píxeles semitransparentes, el rojo y el azul bajan al verde. */
async function despill(file, out, size) {
  const { data, info } = await sharp(file).resize(...size, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const spill = Math.min(data[i], data[i + 2]) - data[i + 1];
    if (data[i + 3] < 255 && spill > 0) {
      data[i] -= spill * 0.8;
      data[i + 2] -= spill * 0.8;
    }
    // Lo casi transparente fuera: no deja bruma rosa.
    if (data[i + 3] < 40) data[i + 3] = 0;
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(out);
}

async function main() {
  // Las placas, al tamaño del encuadre antes de quitar el magenta.
  const roomFull = path.join(TMP, "room.png");
  const hallFull = path.join(TMP, "hall.png");
  await sharp(path.join(RAW, "room-window-plate/v1.png")).resize(...FRAME, { fit: "fill" }).png().toFile(roomFull);
  await sharp(path.join(RAW, "hallway-window-plate/v1.png")).resize(...FRAME, { fit: "fill" }).png().toFile(hallFull);
  const roomCut = path.join(TMP, "room-cut.png");
  const hallCut = path.join(TMP, "hall-cut.png");
  chroma(roomFull, roomCut, rectArg(ROOM_GLASS));
  chroma(hallFull, hallCut, rectArg(HALL_GLASS));
  const b = ROOM_WINDOW_BOX;
  await sharp(roomCut).extract({ left: b.x0, top: b.y0, width: b.x1 - b.x0, height: b.y1 - b.y0 })
    .png({ compressionLevel: 9 }).toFile(path.join(OUT, "bg-room-window-frame.png"));
  // Con paleta: 3.4 MB -> ~0.6 MB, y una diferencia media de ~3.6/255 en un plano que se ve por la puerta.
  await sharp(hallCut).png({ palette: true, colors: 256, dither: 0.5, compressionLevel: 9 }).toFile(path.join(OUT, "bg-room-hallway.png"));

  // El exterior.
  const height = Math.round((SKY_WIDTH * 822) / 1914);
  await sharp(path.join(RAW, "window-sky/v1.png")).resize(SKY_WIDTH, height, { fit: "fill" }).jpeg({ quality: 88 })
    .toFile(path.join(OUT, "bg-window-sky.jpg"));
  for (const [raw, out] of [["window-skyline/v2.png", "bg-window-skyline.png"], ["window-mountains/v2.png", "bg-window-mountains.png"]]) {
    const cut = path.join(TMP, out);
    chroma(path.join(RAW, raw), cut);
    await despill(cut, path.join(OUT, out), [SKY_WIDTH, height]);
  }
  await sharp({ create: { width: 4, height: 4, channels: 3, background: "#ffffff" } }).png().toFile(path.join(OUT, "bg-window-lit.png"));
  console.log(`listo: ${OUT}`);
}

try {
  await main();
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
