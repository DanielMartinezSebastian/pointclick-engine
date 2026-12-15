import assert from "node:assert/strict";
import sharp from "sharp";

/** Proyecta el alfa del asset sobre el canvas y comprueba huecos y estructura por separado. */
export async function assertLayerVisibility(withPlayer, empty, inFront, rect, asset) {
  const [a, b, c] = await Promise.all([withPlayer, empty, inFront].map((image) => sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const { width, height, channels } = a.info;
  let visibleThrough = 0, occluded = 0, gapMismatch = 0;
  const difference = (first, second, i) => Math.max(...[0, 1, 2].map((channel) => Math.abs(first[i + channel] - second[i + channel])));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = (x / width - rect[0]) / rect[2], v = (y / height - rect[1]) / rect[3];
    if (u < .2 || u > .75 || v < .12 || v > .87) continue;
    const ax = Math.floor(u * asset.info.width), ay = Math.floor(v * asset.info.height);
    const alphas = [[0, 0], [-8, 0], [8, 0], [0, -8], [0, 8]].map(([dx, dy]) => asset.data[((ay + dy) * asset.info.width + ax + dx) * 4 + 3]);
    const i = (y * width + x) * channels;
    if (alphas.every((alpha) => alpha === 0)) {
      if (difference(a.data, b.data, i) > 20) visibleThrough++;
      if (difference(a.data, c.data, i) > 20) gapMismatch++;
    } else if (alphas.every((alpha) => alpha >= 250) && difference(a.data, c.data, i) > 20) occluded++;
  }
  assert(visibleThrough > 100, `David debe verse a través de los huecos (${visibleThrough})`);
  assert(occluded > 100, `la estructura y los objetos deben ocultar a David (${occluded})`);
  assert(gapMismatch < 20, `el orden de oclusión no debe cambiar los píxeles de los huecos (${gapMismatch})`);
  console.log(`PASS huecos: David visible en ${visibleThrough} píxeles; estructura/objetos lo ocultan en ${occluded}; ${gapMismatch} diferencias en aire transparente`);
}
