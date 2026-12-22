// Mapas de datos de calibración, no arte final. No se altera el color de David.
// Reproducir desde la raíz: node apps/web-demo/assets-src/generated/sprite-volume.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("../../public/assets/lab/volume/", import.meta.url));
await mkdir(out, { recursive: true });
const encode = (n) => Math.round((n * 0.5 + 0.5) * 255);
async function normalMap(name, width, height, shapes, sphere = false) {
  const normal = Buffer.alloc(width * height * 3);
  const color = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let nx = 0, ny = 0, nz = 1, inside = false;
    for (const [cx, cy, rx, ry, depth] of shapes) {
      const u = (x + 0.5 - cx) / rx, v = (cy - y - 0.5) / ry;
      if (u * u + v * v <= 1) {
        nx = u * depth; ny = v * depth;
        nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
        const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
        inside = true;
      }
    }
    const i = (y * width + x) * 3;
    normal[i] = encode(nx); normal[i + 1] = encode(ny); normal[i + 2] = encode(nz);
    const c = (y * width + x) * 4;
    color[c] = color[c + 1] = color[c + 2] = 190; color[c + 3] = inside ? 255 : 0;
  }
  await sharp(normal, { raw: { width, height, channels: 3 } }).png().toFile(`${out}/${name}-normal.png`);
  if (sphere) await sharp(color, { raw: { width, height, channels: 4 } }).png().toFile(`${out}/${name}.png`);
}
// Elipsoides amplios para gorra/cara, torso, brazos, piernas y calzado, en el lienzo 93×255.
// No se usa la luminancia del dibujo como altura: las sombras pintadas no son relieve.
await normalMap("david-idle", 93, 255, [
  [46, 139, 34, 60, 0.75], [46, 78, 26, 19, 0.85],
  [46, 41, 31, 31, 0.85], [18, 123, 10, 43, 0.8], [77, 123, 10, 43, 0.8],
  [30, 197, 15, 40, 0.8], [63, 197, 15, 40, 0.8],
  [28, 242, 18, 10, 0.8], [64, 242, 18, 10, 0.8],
]);
await normalMap("sphere", 128, 128, [[64, 64, 59, 59, 1]], true);
console.log(`Mapas de calibración escritos en ${out}`);
