// Atlas del coche de la cinemática urbana (fase 23), del paquete 2D de Codex (raw/city-car-2d-pack/v1):
// fila 1, las ocho direcciones en el orden de `CinematicActorPose.view` del core (N, NE, E, SE, S, SW, W, NW =
// de espaldas, de espaldas a la derecha, perfil derecho…); fila 2, los siete pasos del giro de perfil derecho a
// trasera (0°, 15°… 90°). La fila del giro se escala para que el perfil mida lo mismo que el de la fila 1 y su
// línea de apoyo coincide: todas las celdas comparten tamaño y ancla.
// Escribe public/assets/demos/city-cinematic/car.png y demo-content/city-cinematic/car.json.
// Uso (desde la raíz): node apps/web-demo/assets-src/generated/city-cinematic-car.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pack = path.join(root, "apps/web-demo/assets-src/generated/raw/city-car-2d-pack/v1");
const out = path.join(root, "apps/web-demo/public/assets/demos/city-cinematic/car.png");
const dataFile = path.join(root, "apps/web-demo/demo-content/city-cinematic/car.json");
/** Largo del coche (metros) en el perfil: fija la escala de todas las celdas. */
const SIDE_LENGTH = 4.2;

const meta = JSON.parse(await readFile(path.join(pack, "car-2d.json"), "utf8"));
const dirs = meta.directions, turn = meta.turn;
const [cellW, cellH] = dirs.cell;
const [anchorX, anchorY] = dirs.frames[0].anchor;

/** Ancho opaco (alfa) de una celda de un atlas. */
async function opaqueWidth(file, [x, y, w, h]) {
  const { data, info } = await sharp(file).extract({ left: x, top: y, width: w, height: h }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = Infinity, x1 = -1;
  for (let j = 0; j < info.height; j++) for (let i = 0; i < info.width; i++) {
    if (data[(j * info.width + i) * 4 + 3] > 24) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); }
  }
  return x1 - x0 + 1;
}
const dirsFile = path.join(pack, "directions-full.png"), turnFile = path.join(pack, "turn-full.png");
const sideDirs = await opaqueWidth(dirsFile, dirs.frames.find((f) => f.id === "E").atlasRect);
const sideTurn = await opaqueWidth(turnFile, turn.frames[0].atlasRect);
const k = sideDirs / sideTurn;

// Cada paso del giro, escalado por k alrededor de su ancla y llevado a una celda de la fila 1 con la misma ancla.
const turnCells = await Promise.all(turn.frames.map(async (frame, i) => {
  const [x, y, w, h] = frame.atlasRect;
  const scaled = await sharp(turnFile).extract({ left: x, top: y, width: w, height: h })
    .resize(Math.round(w * k), Math.round(h * k), { kernel: "nearest" }).png().toBuffer();
  const left = Math.round(anchorX - frame.anchor[0] * k), top = Math.round(anchorY - frame.anchor[1] * k);
  // Recorte a la celda (el escalado puede salirse unos píxeles por los bordes transparentes).
  const sx = Math.max(0, -left), sy = Math.max(0, -top);
  const piece = await sharp(scaled).extract({ left: sx, top: sy, width: Math.min(cellW, Math.round(w * k) - sx), height: Math.min(cellH, Math.round(h * k) - sy) }).png().toBuffer();
  return { input: piece, left: i * cellW + Math.max(0, left), top: cellH + Math.max(0, top) };
}));
await mkdir(path.dirname(out), { recursive: true });
await sharp({ create: { width: cellW * 8, height: cellH * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: dirsFile, left: 0, top: 0 }, ...turnCells]).png().toFile(out);

const metresPerPixel = SIDE_LENGTH / sideDirs;
await mkdir(path.dirname(dataFile), { recursive: true });
await writeFile(dataFile, JSON.stringify({
  image: "/assets/demos/city-cinematic/car.png",
  source: "assets-src/generated/raw/city-car-2d-pack/v1 (Codex)",
  columns: 8,
  rows: 2,
  /** Celda en píxeles y su ancla (el punto de apoyo en el suelo, desde arriba a la izquierda). */
  cell: [cellW, cellH],
  anchor: [anchorX, anchorY],
  /** Tamaño de la celda en metros (ancho, alto). */
  size: [Math.round(cellW * metresPerPixel * 1000) / 1000, Math.round(cellH * metresPerPixel * 1000) / 1000],
  /** Fila 2: pasos del giro de perfil derecho (0°) a trasera (90°), cada `turnStep` grados. */
  turnFrames: turn.frames.length,
  turnStep: 90 / (turn.frames.length - 1),
}, null, 2) + "\n");
console.log(`atlas ${cellW * 8}×${cellH * 2}; giro escalado ×${k.toFixed(3)}; ${metresPerPixel.toFixed(4)} m/px`);
