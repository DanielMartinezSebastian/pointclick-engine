// Las frases de Joey de la página del proyecto: la voz original de cada una (inglés) y su texto en los siete idiomas del juego.
// Uso, desde apps/web-demo: node scripts/bass-landing-voices.mjs
import { readFileSync, writeFileSync } from "node:fs";
const BASS = "public/assets/demos/bass", OUT = "public/assets/landing/bass", APP = "app/beneath-a-steel-sky";
const IDS = [4336, 4359, 4376, 4438, 4414];
const LANGS = ["es", "en", "fr", "de", "it", "pt", "sv"];
const index = JSON.parse(readFileSync(`${BASS}/voices/index.json`, "utf8")), text = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(`${BASS}/lang/${l}.json`, "utf8"))]));
const where = new Map();
for (const bank of Object.values(index)) { let at = 0; for (const [id, bytes] of bank[1]) { where.set(id, [bank[0], at, bytes]); at += bytes; } }
const lines = [];
for (const id of IDS) {
  const [file, at, bytes] = where.get(id);
  writeFileSync(`${OUT}/joey-${id}.mp3`, readFileSync(`${BASS}/voices/${file}`).subarray(at, at + bytes));
  lines.push({ id, text: Object.fromEntries(LANGS.map((l) => [l, text[l][id]])) });
  console.log(id, bytes, text.en[id]);
}
writeFileSync(`${APP}/joey-lines.json`, JSON.stringify(lines, null, 1) + "\n");
