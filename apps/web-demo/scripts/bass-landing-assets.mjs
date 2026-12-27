// Recursos de la página del proyecto (/beneath-a-steel-sky), a la resolución del juego: el navegador los amplía sin suavizar.
// Uso, desde apps/web-demo: node scripts/bass-landing-assets.mjs
import { mkdirSync, readFileSync, statSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const A = "public/assets/demos", OUT = "public/assets/landing/bass", APP = "app/beneath-a-steel-sky";
mkdirSync(OUT, { recursive: true });
const native = async (file, w, h) => sharp(`${A}/${file}`).ensureAlpha().resize(w, h, { kernel: "nearest" }).png().toBuffer();
const save = (image, name) => sharp(image).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${name}.webp`);
/** Fotogramas en fila, cada uno con su tamaño del juego. */
const strip = async (files, w, h, name) => {
  const frames = await Promise.all(files.map((file) => native(file, w, h)));
  await save(await sharp({ create: { width: w * files.length, height: h, channels: 4, background: "#0000" } }).composite(frames.map((input, i) => ({ input, left: i * w, top: 0 }))).png().toBuffer(), name);
};
const n = (i) => String(i).padStart(3, "0"), range = (from, count) => Array.from({ length: count }, (_, i) => from + i);
await save(await native("bass-opening/rooms/s0.png", 320, 192), "walkway");
for (const id of [31, 36, 28, 10, 27, 76, 69, 90]) await save(await native(`bass-full/s${id}.png`, 320, 192), `room-${id}`);
// Foster: andar al oeste (10), al este (10), y quieto de frente, a cada lado.
await strip([...range(21, 10), ...range(31, 10), 41, 47, 43].map((i) => `bass-ref/actors/foster/walk_${n(i)}.png`), 64, 56, "foster");
await strip([...range(1, 8).map((i) => `bass-ref/actors/joey/left_${n(i)}.png`), ...range(1, 8).map((i) => `bass-ref/actors/joey/right_${n(i)}.png`), "bass-ref/actors/joey/down_001.png"], 32, 28, "joey");
// La sala que se separa en capas, con los datos del juego.
const park = JSON.parse(readFileSync("demo-content/bass-full/sky/park.json", "utf8")), room = park.rooms[31], scene = park.scenes[31];
for (const mask of room.masks) { const [x0, y0, x1, y1] = mask.box; await save(await native(mask.file.replace("/assets/demos/", ""), x1 - x0, y1 - y0), mask.id); }
const actors = [];
for (const [id, clip, x, y] of [["danielle", "st_down", 224, 120], ["spunky", "st_left", 184, 116]]) {
  const file = `bass-full/${park.characters[id].clips[clip][0]}`, { width, height } = await sharp(`${A}/${file}`).metadata(), w = Math.round(width / 5), h = Math.round(height / 6);
  await save(await native(file, w, h), id);
  actors.push({ id, x: x - w / 2, y: y - h, w, h });
}
const names = { 28673: null };
const hotspots = scene.hotspots.filter((h) => h.box[2] > 0 && h.name).map((h) => ({ id: h.id, name: park.texts[h.name] ?? names[h.name] ?? "", box: h.box }));
writeFileSync(`${APP}/room.json`, JSON.stringify({ outline: room.outline, masks: room.masks.map(({ id, box }) => ({ id, box })), hotspots, actors }, null, 1) + "\n");
console.log(readdirSync(OUT).map((f) => `${f} ${Math.round(statSync(`${OUT}/${f}`).size / 1024)} KB`).join("\n"));
