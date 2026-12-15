// Preparación offline: manos reales de los frames originales, sin alterar los PNG de David.
import fs from "node:fs";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
const root = new URL("../../public/assets/sprites/david/", import.meta.url);
const names = fs.readdirSync(root).filter((n) => n === "david_idle.png" || /^david-walk-(north|west)_\d+\.png$/.test(n) || /^david-walk-south_\d+\.png$/.test(n));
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
// En estos frames la mano derecha está detrás del cuerpo. Interpolamos su anclaje,
// pero no inventamos dedos visibles para pintar por encima del sprite.
for (let i = 1; i <= 9; i++) {
  const frame = frames[`david-walk-north_${String(i).padStart(4, "0")}.png`];
  if (frame.right) continue;
  const before = frames["david-walk-north_0003.png"].right.box, after = frames["david-walk-north_0007.png"].right.box;
  const t = (i - 3) / 4;
  frame.right = { box: before.map((n, k) => Math.round(n + (after[k] - n) * t)), count: 0, visible: false };
}
fs.writeFileSync(new URL("hand-anchors.json", import.meta.url), JSON.stringify(frames, null, 2) + "\n");
console.log(`Anclajes de ${names.length} frames guardados`);
