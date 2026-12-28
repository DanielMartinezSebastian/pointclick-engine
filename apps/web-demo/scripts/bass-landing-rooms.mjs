// Datos reales de las salas que la página del proyecto desmonta (suelo, primeros planos y zonas), y sus primeros planos a la resolución del juego.
// Uso, desde apps/web-demo: node scripts/bass-landing-rooms.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";
const A = "public/assets/demos", OUT = "public/assets/landing/bass", APP = "app/beneath-a-steel-sky", SKY = "demo-content/bass-full/sky/";
const WANTED = { 31: "Un club de Hyde Park", 28: "Belle Vue", 10: "Sala de control", 27: "La consulta de Burke" };
const worlds = readdirSync(SKY).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(SKY + f, "utf8")));
const out = {};
const save = (image, name) => sharp(image).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${name}.webp`);
const native = async (file, w, h) => sharp(`${A}/${file}`).ensureAlpha().resize(w, h, { kernel: "nearest" }).png().toBuffer();
/** Los personajes que están quietos en una sala: su primer dibujo y dónde ponen los pies. */
const STILL = { 31: [["danielle", "st_down", 224, 120], ["spunky", "st_left", 184, 116]] };
for (const [id, name] of Object.entries(WANTED)) {
  const world = worlds.find((w) => w.rooms?.[id] && w.scenes?.[id]);
  const room = world.rooms[id], scene = world.scenes[id];
  for (const mask of room.masks) {
    const [x0, y0, x1, y1] = mask.box;
    await sharp(`${A}/${mask.file.replace("/assets/demos/", "")}`).ensureAlpha().resize(x1 - x0, y1 - y0, { kernel: "nearest" }).webp({ lossless: true, effort: 6 }).toFile(`${OUT}/${mask.id}.webp`);
  }
  const hotspots = scene.hotspots.filter((h) => h.box[2] > 0 && h.name && world.texts[h.name]).map((h) => ({ id: h.id, name: world.texts[h.name], box: h.box }));
  const actors = [];
  for (const [who, clip, x, y] of STILL[id] ?? []) {
    const file = `bass-full/${world.characters[who].clips[clip][0]}`, { width, height } = await sharp(`${A}/${file}`).metadata(), w = Math.round(width / 5), h = Math.round(height / 6);
    await save(await native(file, w, h), who);
    actors.push({ id: who, x: x - w / 2, y: y - h, w, h });
  }
  out[id] = { name, actors, outline: room.outline, masks: room.masks.map(({ id, box, baseY }) => ({ id, box, baseY })), hotspots };
  console.log(id, name, room.masks.length, "primeros planos,", hotspots.length, "zonas");
}
writeFileSync(`${APP}/rooms.json`, JSON.stringify(out) + "\n");
