// Preparación offline (20.21): manos de los fotogramas de hablar y de enfado, a partir del detector de
// lab-content/flashlight/prepare-anchors.mjs. Uso: node adventure-content/prepare-flashlight-anchors.mjs
import fs from "node:fs";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const root = new URL("../public/assets/sprites/david/", import.meta.url);
const names = fs.readdirSync(root).filter((n) => /^(david_speaking_\d+|david_angry_\d+|david-walk-south-speaking_\d+)\.png$/.test(n));
const frames = {};
for (const name of names) {
  const { data, info } = await sharp(fileURLToPath(new URL(name, root))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const hands = {};
  for (const side of ["left", "right"]) {
    const remaining = new Set();
    for (let y = Math.floor(info.height * .5); y < info.height * .74; y++) {
      for (let x = side === "left" ? 0 : Math.floor(info.width * .5); x < (side === "left" ? info.width * .5 : info.width); x++) {
        const i = (y * info.width + x) * 4, [r, g, b, a] = data.subarray(i, i + 4);
        if (a > 200 && r > 125 && g > 70 && b > 68 && r - g > 22 && g - b > 12 && r > g * 1.12) remaining.add(y * info.width + x);
      }
    }
    const groups = [];
    while (remaining.size) {
      const start = remaining.values().next().value, queue = [start], group = []; remaining.delete(start);
      for (let q = 0; q < queue.length; q++) {
        const p = queue[q]; group.push([p % info.width, Math.floor(p / info.width)]);
        for (const n of [p - 1, p + 1, p - info.width, p + info.width]) if (remaining.delete(n)) queue.push(n);
      }
      groups.push(group);
    }
    groups.sort((a, b) => b.length - a.length);
    const group = groups[0];
    if (group?.length >= 6) {
      const xs = group.map(([x]) => x), ys = group.map(([, y]) => y);
      hands[side] = { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1], count: group.length, visible: true };
    } else hands[side] = null;
  }
  frames[name] = { width: info.width, height: info.height, ...hands };
}
// Se añaden a los anclajes del lab (flashlight-anchors.json): al hablar o enfadarse el personaje
// usa otros fotogramas y el objeto en la mano debe seguir a su mano en ellos (20.21).
const target = new URL("flashlight-anchors.json", import.meta.url);
const merged = { ...JSON.parse(fs.readFileSync(target, "utf8")), ...frames };
fs.writeFileSync(target, JSON.stringify(merged, null, 2) + "\n");
console.log(`Anclajes de ${names.length} frames añadidos`);
