// Mapa de profundidad del pasillo de la habitación (20.15): bg-room-hallway-depth.png.
// Uso: node hallway-depth.mjs [salida.png]   (por defecto, en public/assets/adventure/background)
//
// El pasillo es una caja en perspectiva de un punto: su sección es la pared del fondo, el
// rectángulo (730, 240)-(1165, 630) de bg-room-hallway.png (1920x1080). Un píxel a escala k de esa
// sección (k = 1 en la pared del fondo, mayor hacia la cámara) está a una distancia proporcional a
// 1/k, y su parallax respecto al umbral de la puerta (escala K0, la fila 963 del suelo, donde la
// puerta de la habitación corta el pasillo) es (K0 - k) / (K0 - 1): 0 en el umbral, que se queda
// con el fondo, y 1 en la pared del fondo, que se mueve todo el `depth` del plano. En el suelo es un
// degradado lineal por filas. Se suaviza para que los bordes entre paredes no se rasguen.
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] ?? path.join(HERE, "../../public/assets/adventure/background/bg-room-hallway-depth.png");

const IMAGE = [1920, 1080];
const SCALE = 2; // el mapa a mitad de resolución: es suave y se filtra al leerlo
const BACK = { x0: 730, y0: 240, x1: 1165, y1: 630 };
const THRESHOLD_ROW = 963;
const BLUR = 4; // px del mapa

const vx = (BACK.x0 + BACK.x1) / 2;
const vy = (BACK.y0 + BACK.y1) / 2;
const hx = (BACK.x1 - BACK.x0) / 2;
const hy = (BACK.y1 - BACK.y0) / 2;
const K0 = (THRESHOLD_ROW - vy) / hy;

/** Parallax relativo (0 = con el fondo, 1 = el del plano) del píxel (x, y) de la imagen. Puro. */
export function hallwayDepth(x, y) {
  const k = Math.max(Math.abs(x - vx) / hx, Math.abs(y - vy) / hy, 1);
  return Math.min(1, Math.max(0, (K0 - k) / (K0 - 1)));
}

const [w, h] = [IMAGE[0] / SCALE, IMAGE[1] / SCALE];
const data = Buffer.alloc(w * h);
for (let j = 0; j < h; j++) {
  for (let i = 0; i < w; i++) data[j * w + i] = Math.round(255 * hallwayDepth((i + 0.5) * SCALE, (j + 0.5) * SCALE));
}
await sharp(data, { raw: { width: w, height: h, channels: 1 } }).blur(BLUR).png({ compressionLevel: 9 }).toFile(OUT);
console.log(`${OUT} (${w}x${h}, K0 ${K0.toFixed(2)})`);
