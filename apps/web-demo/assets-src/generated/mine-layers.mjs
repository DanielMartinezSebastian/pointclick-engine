// La mina montada por piezas (20.23): del arte aprobado (Q-041, Q-045, Q-046) a lo que carga el juego.
//
// - Fondo vacio (raw/mine-base, sin postes, cajas, farol ni nota), iluminado y oscuro, a 1920x1080,
//   con su mascara de brillo (violeta, damero y malla) y el tramo lejano del tunel como plano trasero
//   con su mapa de profundidad.
// - Los postes (raw/mine-posts, magenta #FF00FF) recortados a transparente y troceados por marco:
//   el mas cercano a cada lado, el segundo y el lejano.
// - Los objetos (raw/mine-props, sobre magenta): cajas TODO con el pico, PLACEHOLDER, caja de cristal
//   cian, nota TODO y farol con su cadena. Cada uno con su version oscura; el farol y el cristal con
//   su emisiva.
// Las versiones oscuras salen de mine-dark.mjs (ejecutalo antes). Salida: public/assets/adventure/
// background/ y mine-layers.json (cajas de las piezas, en px del original; lo importa mine.ts).
// Uso (desde apps/web-demo): node assets-src/generated/mine-dark.mjs && node assets-src/generated/mine-layers.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");
const OUT = path.resolve(HERE, "../../public/assets/adventure/background");
const OW = 1920, OH = 1080;

const ramp = (x, a, z) => Math.max(0, Math.min(1, (x - a) / (z - a)));
const isMagenta = (r, g, b) => r > 0.78 && g < 0.28 && b > 0.78;
// Lo que brilla por si mismo (copia de mine-dark.mjs): violeta, cian, tablero rosa y bombilla.
function emissive(r, g, b) {
  if (isMagenta(r, g, b)) return 0;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const sat = max > 0 ? (max - min) / max : 0;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const violet = b > g * 1.5 && r > g * 1.15 && b > 0.25 ? ramp(sat, 0.35, 0.6) * ramp(b, 0.25, 0.45) : 0;
  const cyan = g > 0.4 && b > 0.4 && r < g * 0.75 ? ramp(Math.min(g, b) - r, 0.12, 0.3) : 0;
  const pink = r > 0.5 && b > 0.3 && g < b * 0.75 ? ramp(b - g, 0.12, 0.3) : 0;
  const bulb = r > 0.85 && g > 0.6 ? ramp(lum, 0.72, 0.88) : 0;
  return Math.max(violet, cyan, pink, bulb);
}

const read = async (file) => {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};
const save = (name) => path.join(OUT, name);

/** Difumina una mascara de un canal (caja 2r+1, dos pasadas). */
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += src[y * w + xx]; n++; } }
    tmp[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; } }
    out[y * w + x] = s / n;
  }
  return out;
}
/** Mascara de brillo de una imagen: la de mine-dark.mjs (borde ensanchado). */
function emissiveMask(img) {
  const px = img.width * img.height;
  const mask = new Float32Array(px);
  for (let i = 0; i < px; i++) mask[i] = emissive(img.data[i * 3] / 255, img.data[i * 3 + 1] / 255, img.data[i * 3 + 2] / 255);
  return boxBlur(mask, img.width, img.height, 3).map((m) => Math.min(1, m * 1.6));
}

// ---------------------------------------------------------------------------------------------
// Fondo vacio
// ---------------------------------------------------------------------------------------------
const base = await read(path.join(RAW, "mine-base/v2.png"));
const baseDark = await read(path.join(RAW, "mine-base-dark/v1.png"));
const W = base.width, H = base.height; // 1671x941: un pixel menos que el resto, se escala igual
const toFull = (img) => sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } }).resize(OW, OH);
await toFull(base).jpeg({ quality: 92 }).toFile(save("mine-base.jpg"));
await toFull(baseDark).jpeg({ quality: 92 }).toFile(save("mine-base-dark.jpg"));
const baseMask = emissiveMask(base);
/** Cuánto del brillo propio de la caja de cristal se conserva. */
const GLASS_GLOW = 0.4;
const emissiveImage = (img, mask) => {
  const out = Buffer.alloc(img.width * img.height * 3);
  for (let i = 0; i < img.width * img.height; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(img.data[i * 3 + c] * mask[i]);
  return { data: out, width: img.width, height: img.height };
};
const baseEmissive = emissiveImage(base, baseMask);
await toFull(baseEmissive).jpeg({ quality: 88 }).toFile(save("mine-base-emissive.jpg"));

// ---------------------------------------------------------------------------------------------
// Piezas sobre magenta: postes y objetos
// ---------------------------------------------------------------------------------------------
const isKey = (d, i) => d[i * 3] > 170 && d[i * 3 + 1] < 130 && d[i * 3 + 2] > 170;
/** Opacos (no magenta), comiendo dos pixeles de borde (halo del antialias). */
function opaqueMask(img) {
  const { width: w, height: h } = img;
  let opaque = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) opaque[i] = isKey(img.data, i) ? 0 : 1;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8Array(opaque);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (opaque[i] && (!opaque[i - 1] || !opaque[i + 1] || !opaque[i - w] || !opaque[i + w])) next[i] = 0;
    }
    opaque = next;
  }
  return opaque;
}
/** Componentes conexas de los opacos (con `groupOf` opcional por pixel, que las separa). */
function components(opaque, w, h, groupOf = null) {
  const label = new Int32Array(w * h).fill(-1);
  const list = [];
  for (let start = 0; start < w * h; start++) {
    if (!opaque[start] || label[start] >= 0) continue;
    const id = list.length;
    const stack = [start];
    label[start] = id;
    let count = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    const g = groupOf ? groupOf[start] : 0;
    while (stack.length) {
      const p = stack.pop();
      count++;
      const x = p % w, y = (p - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (opaque[n] && label[n] < 0 && (!groupOf || groupOf[n] === g)) { label[n] = id; stack.push(n); }
      }
    }
    list.push({ id, count, x0, y0, x1: x1 + 1, y1: y1 + 1, group: g });
  }
  return { label, list };
}

const report = {};
const MARGIN = 2;
/** Guarda una pieza (clara y oscura, y su emisiva) recortada a la caja de su componente. */
async function savePiece(name, component, label, lit, dark, emissiveMaskFor = null) {
  const w0 = lit.width, h0 = lit.height;
  const x0 = Math.max(0, component.x0 - MARGIN), y0 = Math.max(0, component.y0 - MARGIN);
  const x1 = Math.min(w0, component.x1 + MARGIN), y1 = Math.min(h0, component.y1 + MARGIN);
  const w = x1 - x0, h = y1 - y0;
  const size = [Math.round((w * OW) / w0), Math.round((h * OH) / h0)];
  const pieceFrom = (src, mask = null) => {
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y0 + y) * w0 + x0 + x, o = (y * w + x) * 4;
      if (label[i] !== component.id) continue;
      const k = mask ? mask[i] : 1;
      rgba[o] = Math.round(src.data[i * 3] * k); rgba[o + 1] = Math.round(src.data[i * 3 + 1] * k); rgba[o + 2] = Math.round(src.data[i * 3 + 2] * k); rgba[o + 3] = 255;
    }
    return sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).resize(size[0], size[1]).png({ compressionLevel: 9 });
  };
  await pieceFrom(lit).toFile(save(`mine-${name}.png`));
  await pieceFrom(dark).toFile(save(`mine-${name}-dark.png`));
  if (emissiveMaskFor) await pieceFrom(lit, emissiveMaskFor).toFile(save(`mine-${name}-emissive.png`));
  report[name] = {
    box: [x0, y0, x1, y1],
    rect: [x0 / w0, y0 / h0, w / w0, h / h0].map((n) => Number(n.toFixed(5))),
    footRow1080: Math.round((component.y1 * OH) / h0),
  };
}

// Postes: dos cortes entre marcos (el brazo del poste exterior llega hasta la viga del segundo marco).
{
  const posts = await read(path.join(RAW, "mine-posts/v1.png"));
  const postsDark = await read(path.join(RAW, "mine-posts-dark/v1.png"));
  const { width: w, height: h } = posts;
  const opaque = opaqueMask(posts);
  const cutLeft = (y) => (y < 300 ? 440 : 415);
  const cutRight = (y) => (y < 300 ? 1207 : 1300);
  const group = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (opaque[i]) group[i] = x < cutLeft(y) ? 1 : x >= cutRight(y) ? 2 : 0;
  }
  const { label, list } = components(opaque, w, h, group);
  const big = list.filter((c) => c.count > 4000).sort((a, b) => a.x0 - b.x0);
  const left = big.find((c) => c.group === 1), right = big.find((c) => c.group === 2);
  const centrals = big.filter((c) => c.group === 0).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0));
  for (const [component, name] of [[left, "post-left"], [right, "post-right"], [centrals[0], "post-second"], [centrals[1], "post-far"]]) {
    await savePiece(name, component, label, posts, postsDark);
  }
}

// Objetos: cinco grupos sobre magenta.
{
  const props = await read(path.join(RAW, "mine-props/v1.png"));
  const propsDark = await read(path.join(RAW, "mine-props-dark/v1.png"));
  const { width: w, height: h } = props;
  const opaque = opaqueMask(props);
  const { label, list } = components(opaque, w, h);
  const big = list.filter((c) => c.count > 1500);
  console.log("objetos", big.map((c) => `${c.id}:${c.count}@${c.x0},${c.y0}-${c.x1},${c.y1}`).join(" | "));
  const pick = (test, what) => {
    const found = big.filter(test);
    if (found.length !== 1) throw new Error(`se esperaba un ${what}, hay ${found.length}`);
    return found[0];
  };
  const lantern = pick((c) => c.y1 < 330, "farol");
  const glass = pick((c) => c.x0 > 1050, "cristal");
  const note = pick((c) => c.x0 < 300 && c.y1 < 420 && c.y1 >= 330, "nota");
  const crates = pick((c) => c.x0 < 300 && c.y1 >= 600, "cajas");
  const placeholder = pick((c) => c.x0 >= 400 && c.x0 < 700 && c.y1 > 350, "PLACEHOLDER");
  const mask = emissiveMask(props);
  await savePiece("lantern", lantern, label, props, propsDark, mask);
  // El cristal es un elemento roto de la demo: brilla, pero sin hacer de lámpara (owner, 2026-12-16).
  await savePiece("glass", glass, label, props, propsDark, mask.map((m) => m * GLASS_GLOW));
  await savePiece("note", note, label, props, propsDark);
  await savePiece("crates", crates, label, props, propsDark);
  await savePiece("placeholder", placeholder, label, props, propsDark);
}
fs.writeFileSync(path.join(HERE, "mine-layers.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report));

// ---------------------------------------------------------------------------------------------
// El tramo lejano del tunel (vigas lejanas, railes y brillo violeta) como plano trasero, con su mapa
// de profundidad: blanco junto al punto de fuga, negro a 200 px de el (lo cercano no se desplaza, asi
// el corte con el fondo no se nota). Imagen mas ancha que el hueco, para el parallax.
// ---------------------------------------------------------------------------------------------
const FAR = { x0: 485, y0: 216, w: 702, h: 395 }; // en px del original
const VANISH = [836, 455];
const FAR_RADIUS = 200;
const cropFar = async (img, name, quality = 92) => {
  const out = Buffer.alloc(FAR.w * FAR.h * 3);
  for (let y = 0; y < FAR.h; y++) {
    const src = ((FAR.y0 + y) * img.width + FAR.x0) * 3;
    img.data.copy(out, y * FAR.w * 3, src, src + FAR.w * 3);
  }
  const rw = Math.round((FAR.w * OW) / W), rh = Math.round((FAR.h * OH) / H);
  await sharp(out, { raw: { width: FAR.w, height: FAR.h, channels: 3 } }).resize(rw, rh).jpeg({ quality }).toFile(save(name));
  return [rw, rh];
};
const farSize = await cropFar(base, "mine-far.jpg");
await cropFar(baseDark, "mine-far-dark.jpg");
await cropFar(baseEmissive, "mine-far-emissive.jpg", 88);
{
  const depth = Buffer.alloc(FAR.w * FAR.h);
  for (let y = 0; y < FAR.h; y++) for (let x = 0; x < FAR.w; x++) {
    const d = Math.hypot(FAR.x0 + x - VANISH[0], (FAR.y0 + y - VANISH[1]) * 1.35) / FAR_RADIUS;
    const t = Math.max(0, Math.min(1, 1 - d));
    depth[y * FAR.w + x] = Math.round(255 * t * t * (3 - 2 * t));
  }
  await sharp(depth, { raw: { width: FAR.w, height: FAR.h, channels: 1 } }).resize(farSize[0], farSize[1]).png().toFile(save("mine-far-depth.png"));
}
console.log("tramo lejano", farSize.join("x"), "rect", [FAR.x0 / W, FAR.y0 / H, FAR.w / W, FAR.h / H].map((n) => Number(n.toFixed(5))).join(","));
