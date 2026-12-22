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

/**
 * Las lentes que se ven en cada celda, por color: faros crema y pilotos rojos. Cada una es una mancha conexa de
 * esos píxeles (las de menos de 8 px se ignoran); se guarda su centro y su radio equivalente, en píxeles de la celda.
 * El brillo del coche se pinta encima de cada lente: lo que el dibujo no enseña (los faros de espaldas) no brilla.
 */
const lensKind = (r, g, b, a) => {
  if (a < 200) return 0;
  if (r > 110 && g < 70 && b < 70 && r > 2.2 * g) return 2; // piloto
  if (r > 180 && g > 160 && b > 125 && r - b > 18 && r - b < 90) return 1; // faro
  return 0;
};
const { data: atlas, info: atlasInfo } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
const lamps = [];
for (let row = 0; row < 2; row++) for (let column = 0; column < 8; column++) {
  const kinds = new Uint8Array(cellW * cellH), seen = new Uint8Array(cellW * cellH), found = [];
  for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
    const o = ((row * cellH + y) * atlasInfo.width + column * cellW + x) * 4;
    kinds[y * cellW + x] = lensKind(atlas[o], atlas[o + 1], atlas[o + 2], atlas[o + 3]);
  }
  for (let start = 0; start < kinds.length; start++) {
    if (!kinds[start] || seen[start]) continue;
    const kind = kinds[start], stack = [start];
    let n = 0, sx = 0, sy = 0;
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % cellW, y = (i - x) / cellW;
      n++; sx += x; sy += y;
      for (const j of [x > 0 ? i - 1 : -1, x < cellW - 1 ? i + 1 : -1, y > 0 ? i - cellW : -1, y < cellH - 1 ? i + cellW : -1]) {
        if (j >= 0 && !seen[j] && kinds[j] === kind) { seen[j] = 1; stack.push(j); }
      }
    }
    if (n >= 8) found.push({ kind: kind === 1 ? "head" : "tail", at: [Math.round(sx / n), Math.round(sy / n)], size: Math.round(Math.sqrt(n / Math.PI) * 10) / 10 });
  }
  lamps.push(found);
}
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
  /** Por celda (fila · 8 + columna): lentes visibles, con su centro y radio en píxeles de la celda. */
  lamps,
}) + "\n");
console.log(`atlas ${cellW * 8}×${cellH * 2}; giro escalado ×${k.toFixed(3)}; ${metresPerPixel.toFixed(4)} m/px`);
