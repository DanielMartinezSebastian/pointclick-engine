// Recursos de la página del proyecto (/beneath-a-steel-sky), a la resolución del juego: el navegador los amplía sin suavizar.
// Uso, desde apps/web-demo: node scripts/bass-landing-assets.mjs
import { mkdirSync, statSync, readdirSync } from "node:fs";
import sharp from "sharp";
const A = "public/assets/demos", OUT = "public/assets/landing/bass";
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
console.log(readdirSync(OUT).map((f) => `${f} ${Math.round(statSync(`${OUT}/${f}`).size / 1024)} KB`).join("\n"));
