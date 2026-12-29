// Repeatable packing of the image_gen atlas. It neither makes nor redraws pixels.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
const root = new URL("../../public/assets/lab/flashlight/", import.meta.url);
const atlas = fileURLToPath(new URL("flashlight-atlas-v1.png", root));
const info = await sharp(atlas).metadata();
for (const [direction, column, row, gripX, gripY] of [["east", 0, 0, 120, 122], ["west", 1, 0, 316, 122], ["south", 0, 1, 84, 89], ["north", 1, 1, 91, 220]]) {
  const { data, info: cell } = await sharp(atlas).extract({ left: column * info.width / 2, top: row * info.height / 2, width: info.width / 2, height: info.height / 2 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let x0 = cell.width, y0 = cell.height, x1 = 0, y1 = 0;
  for (let y = 0; y < cell.height; y++) for (let x = 0; x < cell.width; x++) if (data[(y * cell.width + x) * 4 + 3] > 16) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cropped = fileURLToPath(new URL(`flashlight-${direction}-v1.png`, root));
  await sharp(data, { raw: cell }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toFile(cropped);
  await sharp({ create: { width: 768, height: 768, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: cropped, left: 384 - gripX, top: 384 - gripY }]).png().toFile(fileURLToPath(new URL(`flashlight-${direction}-v2.png`, root)));
}
const files = fs.readdirSync(root).filter((n) => /^flashlight-.*-v2.png$/.test(n));
console.log(`Vistas alineadas: ${files.join(", ")}`);
