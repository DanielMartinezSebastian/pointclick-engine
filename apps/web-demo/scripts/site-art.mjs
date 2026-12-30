// From the paintings of `assets-src/generated/raw/site` (prompts in `prompts/site-backgrounds.md`) to what the small demos load. Use, from the root: node apps/web-demo/scripts/site-art.mjs
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const RAW = "apps/web-demo/assets-src/generated/raw/site", OUT = "apps/web-demo/public/assets"; mkdirSync(`${OUT}/site`, { recursive: true });
for (const name of ["village", "dungeon", "volcano", "lava-cave", "observatory"]) await sharp(`${RAW}/${name}/v1.png`).resize(1920, 1080, { fit: "cover" }).jpeg({ quality: 86, mozjpeg: true }).toFile(`${OUT}/site/${name}.jpg`);

/** Without its magenta, and without the pixels where it mixes with the drawing. */
async function cutOut(file) {
  const { data: p, info: { width: w, height: h } } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (Math.min(p[i * 4], p[i * 4 + 2]) - p[i * 4 + 1] > 40) out[i] = 1;
  for (let i = 0; i < w * h; i++) if (out[i] || out[i - 1] === 1 || out[i + 1] === 1 || out[i - w] === 1 || out[i + w] === 1) p[i * 4 + 3] = 0;
  return sharp(await sharp(p, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()).trim({ background: "#0000", threshold: 1 }).png().toBuffer();
}
for (const [name, to, width, height] of [["trophy", "trophy/trophy", 128, 128], ["key", "key/gold-key", 256, 256], ["handheld", "gameboy/gameboy", 128, 192]]) await sharp(await cutOut(`${RAW}/${name}/v1.png`)).resize(width, height, { fit: "contain", background: "#0000" }).png({ palette: true }).toFile(`${OUT}/${to}.png`);

/** The hole of the door in the wall, in parts of the picture. */
const DOOR = { x0: .238, x1: .768, y0: .437 }, W = 500, H = 667, wall = await sharp(`${RAW}/walldoor/v1.png`).resize(W, H, { fit: "fill" }).png().toBuffer(), hole = { left: Math.round(W * DOOR.x0), top: Math.round(H * DOOR.y0), width: Math.round(W * (DOOR.x1 - DOOR.x0)), height: H - Math.round(H * DOOR.y0) };
await sharp(wall).png({ palette: true }).toFile(`${OUT}/walldoor/dungeon_wall_door.png`);
await sharp(wall).ensureAlpha().composite([{ input: { create: { width: hole.width, height: hole.height, channels: 4, background: "#000" } }, left: hole.left, top: hole.top, blend: "dest-out" }]).png({ palette: true }).toFile(`${OUT}/walldoor/dungeon_wall_door_open.png`);
await sharp(wall).extract(hole).png({ palette: true }).toFile(`${OUT}/walldoor/dungeon_wall_door_sprite.png`);
