// Preparación reproducible de la nueva plaza. No regenera ni modifica los cielos compartidos.
// Uso desde la raíz: node apps/web-demo/assets-src/generated/town-v6.mjs
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = path.join(here, "raw/town-v6-layers");
const out = path.join(here, "../../public/assets/adventure/background/town-v6");
await mkdir(out, { recursive: true });
const W = 1672, H = 941;
const original = await sharp(path.join(here, "raw/bg-town/v6.png")).ensureAlpha().raw().toBuffer();
const pixels = async (name) => sharp(path.join(raw, `${name}.png`)).resize(W, H, { fit: "fill" }).ensureAlpha().raw().toBuffer();
const [plate, dark, clean, states] = await Promise.all(["plate", "dark", "clean", "states"].map(pixels));
const buffer = (data) => sharp(data, { raw: { width: W, height: H, channels: 4 } });
const box = ([x0, y0, x1, y1]) => ({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 });
const save = (data, name) => buffer(data).png({ compressionLevel: 9 }).toFile(path.join(out, `${name}.png`));

// La placa solo aporta alfa: se conservan los colores y bordes de v6. Se protege el damero.
const near = Buffer.from(original), nearDark = Buffer.from(dark);
let transparent = 0;
for (let y = 0; y < 430; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4;
  const [r, g, b] = [plate[i], plate[i + 1], plate[i + 2]];
  const checker = x < 280 && y < 245 && ((original[i] > 145 && original[i + 2] > 110 && original[i + 1] < 95)
    || (original[i] < 65 && original[i + 1] < 65 && original[i + 2] < 75));
  const alpha = !checker && r > 165 && b > 165 && g < 95 ? 0 : 255;
  near[i + 3] = nearDark[i + 3] = alpha;
  if (!alpha) transparent++;
}

// Emisión exacta del original, restringida a cristales de ventanas, faroles y pantalla.
// No se convierte el cielo, el muro blanco, las flores ni el damero en fuentes de luz.
const emitters = [[241, 262, 265, 290], [593, 253, 617, 276], [744, 253, 768, 276], [895, 253, 919, 276],
  [558, 275, 590, 301], [633, 275, 665, 301], [710, 275, 742, 301], [785, 275, 817, 301],
  [862, 275, 894, 301], [936, 275, 968, 301], [402, 277, 422, 288]];
const emissive = Buffer.alloc(W * H * 4);
for (let i = 3; i < emissive.length; i += 4) emissive[i] = 255;
for (const [x0, y0, x1, y1] of emitters) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
  const i = (y * W + x) * 4;
  const [r, g, b] = [original[i], original[i + 1], original[i + 2]];
  const k = Math.max(0, Math.min(1, (g - 100) / 100)) * (r > b * 1.4 || g > r * 1.3 ? 1 : 0);
  for (let c = 0; c < 3; c++) emissive[i + c] = Math.round(original[i + c] * k);
}
await save(original, "base");
await save(dark, "dark");
await save(emissive, "emissive");
for (const [data, name] of [[near, "near"], [nearDark, "near-dark"], [emissive, "near-emissive"]]) {
  await buffer(data).extract(box([0, 0, W, 430])).png().toFile(path.join(out, `${name}.png`));
}

// Se publican solo las regiones editadas, con alfa suave en sus bordes; no el repintado completo.
const crops = { "mine-open": [265, 245, 431, 372], "gate-open": [0, 386, 252, 642], "crate-floor": [423, 419, 603, 616] };
for (const [name, bounds] of Object.entries(crops)) {
  const source = name === "crate-floor" ? clean : states;
  const cropped = await buffer(source).extract(box(bounds)).raw().toBuffer();
  const { width, height } = box(bounds);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // Los bordes que tocan el lienzo no se difuminan.
    const edge = Math.min(bounds[0] === 0 ? 99 : x, width - 1 - x, y, height - 1 - y);
    cropped[(y * width + x) * 4 + 3] = Math.round(255 * Math.min(1, edge / 5));
  }
  await sharp(cropped, { raw: { width, height, channels: 4 } }).png().toFile(path.join(out, `${name}.png`));
  // Oscuridad del recorte sin conservar la puerta/caja cerrada de la textura oscura general.
  const unlit = Buffer.from(cropped), glow = Buffer.from(cropped);
  for (let i = 0; i < cropped.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      unlit[i + c] = Math.round(cropped[i + c] * [0.23, 0.27, 0.48][c]);
      glow[i + c] = 0;
    }
    if (name === "gate-open" && cropped[i + 1] > 170 && cropped[i + 2] > 170 && cropped[i] < 130) {
      for (let c = 0; c < 3; c++) glow[i + c] = cropped[i + c];
    }
  }
  for (const [data, suffix] of [[unlit, "dark"], [glow, "emissive"]]) {
    await sharp(data, { raw: { width, height, channels: 4 } }).png().toFile(path.join(out, `${name}-${suffix}.png`));
  }
}
// Caja original aislada, ordenada por los pies; la placa limpia elimina también su sombra vieja.
const crate = await buffer(original).extract(box([435, 429, 588, 561])).raw().toBuffer();
const silhouette = [[4, 20], [87, 0], [149, 12], [149, 108], [88, 132], [4, 111]];
const inside = (x, y) => {
  let hit = false;
  for (let i = 0, j = silhouette.length - 1; i < silhouette.length; j = i++) {
    const [a, b] = silhouette[i], [c, d] = silhouette[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit;
  }
  return hit;
};
for (let y = 0; y < 132; y++) for (let x = 0; x < 153; x++) crate[(y * 153 + x) * 4 + 3] = inside(x, y) ? 255 : 0;
await sharp(crate, { raw: { width: 153, height: 132, channels: 4 } }).png().toFile(path.join(out, "crate.png"));
// Misma silueta para la capa oscura de la caja.
const crateDark = await buffer(dark).extract(box([435, 429, 588, 561])).raw().toBuffer();
for (let i = 3; i < crate.length; i += 4) crateDark[i] = crate[i];
await sharp(crateDark, { raw: { width: 153, height: 132, channels: 4 } }).png().toFile(path.join(out, "crate-dark.png"));
await buffer(near).extract(box([520, 20, 1160, 780])).png().toFile(path.join(out, "engine-view.png"));
// Reutiliza el cielo nocturno ya encargado/aprobado, sin nueva generación ni ampliar su resolución.
await sharp(path.join(here, "raw/window-sky-night/v1.png")).resize(1200, 515)
  .extend({ bottom: 200, extendWith: "copy" }).png().toFile(path.join(out, "sky-night.png"));
await sharp(path.join(here, "../../public/assets/adventure/background/bg-window-sky.jpg"))
  .extend({ bottom: 200, extendWith: "copy" }).png().toFile(path.join(out, "sky-day.png"));
// Más recorrido lateral sin agrandar montañas/pinos: tres tramos a su escala original.
// Se refleja el tramo contiguo para que los bordes compartidos coincidan exactamente.
for (const name of ["mountains", "skyline"]) {
  const source = path.join(here, `../../public/assets/adventure/background/bg-window-${name}.png`);
  const tile = await sharp(source).png().toBuffer(), mirror = await sharp(source).flop().png().toBuffer();
  const panorama = await sharp({ create: { width: 3600, height: 515, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: mirror, left: 0, top: 0 }, { input: tile, left: 1200, top: 0 }, { input: mirror, left: 2400, top: 0 }])
    .png().toBuffer();
  // El borde inferior se prolonga por debajo de lo que tapa la placa: nunca vuelve a asomar
  // el cielo entre dos capas cuando el parallax desplaza sus bases a distintas velocidades.
  await sharp(panorama).extend({ bottom: 485, extendWith: "copy" }).png().toFile(path.join(out, `${name}-wide.png`));
}
await writeFile(path.join(out, "manifest.json"), JSON.stringify({ source: "raw/bg-town/v6.png", width: W, height: H, transparentPixels: transparent, crops, emitters, rescaled: false }, null, 2));
console.log(`town-v6: ${W}×${H}, ${transparent} píxeles de exterior separados; assets en ${out}`);
