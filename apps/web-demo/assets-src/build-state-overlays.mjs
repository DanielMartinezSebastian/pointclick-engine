// Exports regions of the edits that can be approved without replacing their backgrounds. The frames of the drip cut the original pixels: they do not
// redraw the stage.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = path.join(here, "generated/raw");
const out = path.join(here, "../public/assets/adventure/background/states");
await fs.mkdir(out, { recursive: true });
const W = 1920, H = 1080;
const rects = {
  "bed-empty": [1420, 440, 400, 200],
  "mine-open": [135, 250, 300, 240],
  "gate-open": [1630, 260, 290, 300],
  "leak-dry": [1250, 390, 430, 370],
  "leak-flow": [1480, 415, 105, 240],
  "monitor-dim": [805, 375, 305, 110],
};
async function exportRegion(name, source) {
  const [left, top, width, height] = rects[name];
  const { data, info } = await sharp(path.join(raw, source)).resize(W, H, { fit: "cover" })
    .extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // A short blurred edge over areas of background; the opaque inside covers the previous state.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
    data[(y * width + x) * 4 + 3] = Math.round(255 * Math.min(1, edge / 8));
  }
  await sharp(data, { raw: info }).png().toFile(path.join(out, name + ".png"));
}
await exportRegion("bed-empty", "room-bed-empty/v1.png");
await exportRegion("mine-open", "town-mine-open/v1.png");
await exportRegion("gate-open", "town-gate-open/v1.png");
await exportRegion("leak-dry", "heap-leak-stopped/v1.png");
const [left, top, width, height] = rects["leak-flow"];
const original = await sharp(path.join(raw, "bg-heap/v1.png")).resize(W, H, { fit: "cover" })
  .extract({ left, top, width, height }).ensureAlpha().raw().toBuffer();
for (let frame = 0; frame < 4; frame++) {
  const data = Buffer.from(original);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    // Only bright lava; time windows part drops that fall 12 px/frame.
    const lava = data[i] > 220 && data[i + 1] > 95 && data[i + 2] < 145;
    const phase = ((y - frame * 12) % 48 + 48) % 48;
    data[i + 3] = lava && (y < 12 || y > height - 30 || phase < 24) ? 255 : 0;
  }
  await sharp(data, { raw: { width, height, channels: 4 } }).png()
    .toFile(path.join(out, "leak-flow-" + frame + ".png"));
}
// A local black mask: the pulse only darkens the inside of the CRT, not the signs or the frame.
const [, , mw, mh] = rects["monitor-dim"];
await sharp({ create: { width: mw, height: mh, channels: 4, background: "#000000" } }).png()
  .toFile(path.join(out, "monitor-dim.png"));
const manifest = Object.fromEntries(Object.entries(rects).map(([id, [x, y, w, h]]) =>
  [id, [x / W, y / H, w / W, h / H]]));
await fs.writeFile(path.join(out, "regions.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Exportadas 4 capas, 4 frames de goteo y mascara de monitor en", out);
