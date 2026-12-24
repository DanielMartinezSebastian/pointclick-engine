// Atlas del coche de la cinemática urbana (fase 23), del paquete 2D de Codex (raw/city-car-2d-pack/v2: el rig
// renderizado con la cámara del motor, 14° hacia abajo): fila 1, las dieciséis direcciones cada 22,5° (N, NNE, NE…
// = de espaldas, girando a la derecha); fila 2, los siete pasos del giro de perfil derecho a trasera (0°, 15°… 90°).
// Todas las celdas comparten tamaño, escala (72 px/m) y ancla: se copian tal cual.
// Las lentes salen de la máscara de luces del paquete (blanco = faro, rojo = piloto), ya tapada por la carrocería.
// Escribe public/assets/demos/city-cinematic/car.png y demo-content/city-cinematic/car.json.
// Uso (desde la raíz): node apps/web-demo/assets-src/generated/city-cinematic-car.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pack = path.join(root, "apps/web-demo/assets-src/generated/raw/city-car-2d-pack/v2");
const out = path.join(root, "apps/web-demo/public/assets/demos/city-cinematic/car.png");
const dataFile = path.join(root, "apps/web-demo/demo-content/city-cinematic/car.json");

const meta = JSON.parse(await readFile(path.join(pack, "car-2d.json"), "utf8"));
const dirs = meta.directions, turn = meta.turn;
const [cellW, cellH] = dirs.cell;
const [anchorX, anchorY] = dirs.frames[0].anchor;
const columns = dirs.frames.length;
for (const f of [...dirs.frames, ...turn.frames]) {
  if (f.atlasRect[2] !== cellW || f.atlasRect[3] !== cellH || f.anchor[0] !== anchorX || f.anchor[1] !== anchorY) throw new Error(`celda distinta: ${f.id}`);
}

await mkdir(path.dirname(out), { recursive: true });
const atlas = (name) => sharp({ create: { width: cellW * columns, height: cellH * 2, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: path.join(pack, `directions-${name}.png`), left: 0, top: 0 }, { input: path.join(pack, `turn-${name}.png`), left: 0, top: cellH }]);
await atlas("full").png().toFile(out);

/**
 * Las lentes que se ven en cada celda, de la máscara de luces: cada una es una mancha conexa blanca (faro) o roja
 * (piloto); las de menos de 8 px se ignoran. Se guarda su centro y su radio equivalente, en píxeles de la celda.
 */
const { data: mask, info } = await atlas("lights").raw().toBuffer({ resolveWithObject: true });
const lensKind = (o) => {
  const [r, g, b] = [mask[o], mask[o + 1], mask[o + 2]];
  if (r > 200 && g > 200 && b > 200) return 1; // faro
  if (r > 200 && g < 90 && b < 90) return 2; // piloto
  return 0;
};
const lamps = [];
for (let row = 0; row < 2; row++) for (let column = 0; column < columns; column++) {
  const kinds = new Uint8Array(cellW * cellH), seen = new Uint8Array(cellW * cellH), found = [];
  for (let y = 0; y < cellH; y++) for (let x = 0; x < cellW; x++) {
    kinds[y * cellW + x] = lensKind(((row * cellH + y) * info.width + column * cellW + x) * info.channels);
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

const metresPerPixel = 1 / meta.camera.pixelsPerMetre;
await mkdir(path.dirname(dataFile), { recursive: true });
await writeFile(dataFile, JSON.stringify({
  image: "/assets/demos/city-cinematic/car.png",
  source: "assets-src/generated/raw/city-car-2d-pack/v2 (Codex, render del rig con la cámara del motor)",
  columns,
  rows: 2,
  /** Celda en píxeles y su ancla (el punto de apoyo en el suelo, desde arriba a la izquierda). */
  cell: [cellW, cellH],
  anchor: [anchorX, anchorY],
  /** Tamaño de la celda en metros (ancho, alto). */
  size: [Math.round(cellW * metresPerPixel * 1000) / 1000, Math.round(cellH * metresPerPixel * 1000) / 1000],
  /** Fila 1: una dirección cada `360 / columns` grados, empezando de espaldas y girando a la derecha. */
  /** Fila 2: pasos del giro de perfil derecho (0°) a trasera (90°), cada `turnStep` grados. */
  turnFrames: turn.frames.length,
  turnStep: 90 / (turn.frames.length - 1),
  /** Por celda (fila · columns + columna): lentes visibles, con su centro y radio en píxeles de la celda. */
  lamps,
}) + "\n");
console.log(`atlas ${cellW * columns}×${cellH * 2}; ${columns} direcciones + ${turn.frames.length} del giro; lentes ${lamps.map((l) => l.length).join(" ")}`);
