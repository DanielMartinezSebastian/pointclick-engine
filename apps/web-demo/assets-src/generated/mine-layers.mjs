// La mina por capas (20.20): del arte aprobado (Q-041..Q-044, 1672x941) a lo que carga el juego.
//
// - Fondo sin postes, iluminado y oscuro, a 1920x1080 (+ mascara de lo que brilla por si solo).
// - Los postes (raw/mine-posts, fondo magenta #FF00FF) recortados a transparente y troceados por
//   marco de madera: el mas cercano a cada lado, el segundo y el lejano. Una pieza por marco, con
//   su version oscura. La nota TODO clavada en el poste izquierdo no esta en la pieza: se repone
//   encima (recortada del fondo sin postes).
// - Las placas de suelo limpio bajo las cajas y las rocas (hechas sobre el fondo anterior) con su
//   version oscura, con el mismo gradiente de mine-dark.mjs.
//
// Salida: public/assets/adventure/background/ y mine-layers.json (cajas de las piezas, en px del
// original 1672x941, que lee adventure-content/mine.ts a mano: aqui solo se imprime).
// Uso (desde apps/web-demo): node assets-src/generated/mine-layers.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");
const OUT = path.resolve(HERE, "../../public/assets/adventure/background");
const W = 1672, H = 941, OW = 1920, OH = 1080;

// El mismo gradiente que mine-dark.mjs (ambiente frio tenue).
const DARK = { desaturate: 0.55, gain: 0.3, tint: [0.84, 0.9, 1.12], lift: 0.018, contrast: 0.9 };
const grade = (r, g, b) => {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b].map((c, i) => Math.max(0, Math.min(1, DARK.lift + (c + (lum - c) * DARK.desaturate) * DARK.gain * DARK.tint[i] * DARK.contrast)));
};
const ramp = (x, a, z) => Math.max(0, Math.min(1, (x - a) / (z - a)));
// Lo que brilla por si mismo (copia de mine-dark.mjs): violeta, cian, tablero rosa y bombilla.
function emissive(r, g, b) {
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

// ---------------------------------------------------------------------------------------------
// Fondo
// ---------------------------------------------------------------------------------------------
const lit = await read(path.join(RAW, "mine-no-posts/v2.png"));
const dark = await read(path.join(RAW, "mine-no-posts-dark/v1.png"));
const toFull = (img) => sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } }).resize(OW, OH);
await toFull(lit).jpeg({ quality: 92 }).toFile(save("mine-tunnel.jpg"));
await toFull(dark).jpeg({ quality: 92 }).toFile(save("mine-tunnel-dark.jpg"));
{
  // La mascara de brillo, en el original y ya con su borde ensanchado como en la version oscura.
  const px = W * H;
  let mask = new Float32Array(px);
  for (let i = 0; i < px; i++) mask[i] = emissive(lit.data[i * 3] / 255, lit.data[i * 3 + 1] / 255, lit.data[i * 3 + 2] / 255);
  const box = (src, r) => {
    const tmp = new Float32Array(px), out = new Float32Array(px);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < W) { s += src[y * W + xx]; n++; } }
      tmp[y * W + x] = s / n;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < H) { s += tmp[yy * W + x]; n++; } }
      out[y * W + x] = s / n;
    }
    return out;
  };
  mask = box(mask, 3).map((m) => Math.min(1, m * 1.6));
  const out = Buffer.alloc(px * 3);
  for (let i = 0; i < px; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(lit.data[i * 3 + c] * mask[i]);
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(OW, OH).jpeg({ quality: 88 }).toFile(save("mine-tunnel-emissive.jpg"));
}

// ---------------------------------------------------------------------------------------------
// Postes
// ---------------------------------------------------------------------------------------------
const posts = await read(path.join(RAW, "mine-posts/v1.png"));
const postsDark = await read(path.join(RAW, "mine-posts-dark/v1.png"));
const isKey = (d, i) => d[i * 3] > 170 && d[i * 3 + 1] < 130 && d[i * 3 + 2] > 170;
let opaque = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) opaque[i] = isKey(posts.data, i) ? 0 : 1;
// Se come un pixel de borde (halo magenta del antialias) dos veces.
for (let pass = 0; pass < 2; pass++) {
  const next = new Uint8Array(opaque);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (opaque[i] && (!opaque[i - 1] || !opaque[i + 1] || !opaque[i - W] || !opaque[i + W])) next[i] = 0;
  }
  opaque = next;
}

// Cortes entre marcos: por encima de y = 300 el brazo del poste exterior llega hasta la viga del
// segundo marco; por debajo, entre el poste exterior y el interior no hay madera.
const cutLeft = (y) => (y < 300 ? 440 : 415);
const cutRight = (y) => (y < 300 ? 1207 : 1300);
const label = new Int32Array(W * H).fill(-1);
const group = new Uint8Array(W * H); // 1 exterior izquierdo, 2 exterior derecho, 0 el resto
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x;
  if (!opaque[i]) continue;
  group[i] = x < cutLeft(y) ? 1 : x >= cutRight(y) ? 2 : 0;
}
const components = [];
for (let start = 0; start < W * H; start++) {
  if (!opaque[start] || label[start] >= 0) continue;
  const id = components.length;
  const stack = [start];
  label[start] = id;
  let count = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
  while (stack.length) {
    const p = stack.pop();
    count++;
    const x = p % W, y = (p - x) / W;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx;
      if (opaque[n] && label[n] < 0 && group[n] === group[p]) { label[n] = id; stack.push(n); }
    }
  }
  components.push({ id, count, x0, y0, x1: x1 + 1, y1: y1 + 1, group: group[start] });
}
const big = components.filter((c) => c.count > 4000).sort((a, b) => a.x0 - b.x0);
console.log("componentes", components.length, "piezas", big.map((c) => `${c.id}:${c.count}@${c.x0},${c.y0}-${c.x1},${c.y1} g${c.group}`).join(" | "));

// Nombre por posicion: los dos exteriores, el segundo marco (el mas ancho de los centrales) y el lejano.
const exteriorLeft = big.find((c) => c.group === 1);
const exteriorRight = big.find((c) => c.group === 2);
const centrals = big.filter((c) => c.group === 0).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0));
const names = new Map([[exteriorLeft, "left"], [exteriorRight, "right"], [centrals[0], "second"], [centrals[1], "far"]]);

// La nota TODO, recortada del fondo sin postes y puesta sobre el poste izquierdo.
const NOTE = [[178, 270], [205, 268], [206, 258], [235, 258], [236, 268], [260, 270], [262, 330], [278, 345], [250, 358], [193, 362]];
const inPolygon = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

// Las cajas TODO tapan el pie del poste izquierdo (en el dibujo original estan delante): se recortan
// de la pieza.
const CRATES = [[188, 418], [365, 416], [366, 532], [386, 532], [386, 660], [300, 716], [165, 706], [165, 545], [190, 545]];
const report = {};
for (const [component, name] of names) {
  const margin = 2;
  const x0 = Math.max(0, component.x0 - margin), y0 = Math.max(0, component.y0 - margin);
  const x1 = Math.min(W, component.x1 + margin), y1 = Math.min(H, component.y1 + margin);
  const w = x1 - x0, h = y1 - y0;
  for (const [suffix, src, plain] of [["", posts, lit], ["-dark", postsDark, dark]]) {
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = x0 + x, sy = y0 + y, i = sy * W + sx, o = (y * w + x) * 4;
      if (name === "left" && inPolygon(sx, sy, NOTE)) {
        // La nota, encima del poste.
        rgba[o] = plain.data[i * 3]; rgba[o + 1] = plain.data[i * 3 + 1]; rgba[o + 2] = plain.data[i * 3 + 2]; rgba[o + 3] = 255;
      } else if (label[i] === component.id && !(name === "left" && inPolygon(sx, sy, CRATES))) {
        rgba[o] = src.data[i * 3]; rgba[o + 1] = src.data[i * 3 + 1]; rgba[o + 2] = src.data[i * 3 + 2]; rgba[o + 3] = 255;
      }
    }
    await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
      .resize(Math.round((w * OW) / W), Math.round((h * OH) / H))
      .png({ compressionLevel: 9 })
      .toFile(save(`mine-post-${name}${suffix}.png`));
  }
  report[name] = {
    box1672: [x0, y0, x1, y1],
    rect: [x0 / W, y0 / H, w / W, h / H].map((n) => Number(n.toFixed(5))),
    footRow1080: Math.round((component.y1 * OH) / H),
  };
}
// La nota ensancha el cuadro de la pieza izquierda si se sale de el: se avisa.
console.log(JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(HERE, "mine-layers.json"), JSON.stringify(report, null, 2) + "\n");

// ---------------------------------------------------------------------------------------------
// Placas de suelo limpio: su version oscura con el mismo gradiente.
// ---------------------------------------------------------------------------------------------
for (const name of ["bg-mine-clean", "mine-placeholder-clean", "mine-cyan-clean"]) {
  const { data, info } = await sharp(path.join(OUT, `${name}.jpg`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 3) {
    const d = grade(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    out[i] = Math.round(d[0] * 255); out[i + 1] = Math.round(d[1] * 255); out[i + 2] = Math.round(d[2] * 255);
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).jpeg({ quality: 92 }).toFile(path.join(OUT, `${name}-dark.jpg`));
}
console.log("listo");

// ---------------------------------------------------------------------------------------------
// El tramo lejano del túnel (vigas lejanas, raíles y brillo violeta) como plano trasero, con su
// mapa de profundidad: blanco junto al punto de fuga, negro a 200 px de él (lo cercano no se
// desplaza, así el corte con el fondo no se nota). Imagen más ancha que el hueco, para el parallax.
// ---------------------------------------------------------------------------------------------
const FAR = { x0: 485, y0: 216, w: 702, h: 395 }; // en px del original
const VANISH = [836, 455];
const FAR_RADIUS = 200;
const cropFar = async (img, name, quality = 92) => {
  const out = Buffer.alloc(FAR.w * FAR.h * 3);
  for (let y = 0; y < FAR.h; y++) {
    const src = ((FAR.y0 + y) * W + FAR.x0) * 3;
    img.data.copy(out, y * FAR.w * 3, src, src + FAR.w * 3);
  }
  const rw = Math.round((FAR.w * OW) / W), rh = Math.round((FAR.h * OH) / H);
  await sharp(out, { raw: { width: FAR.w, height: FAR.h, channels: 3 } }).resize(rw, rh).jpeg({ quality }).toFile(save(name));
  return [rw, rh];
};
const emissiveImage = await read(path.join(OUT, "mine-tunnel-emissive.jpg"));
const fullEmissive = { data: await sharp(path.join(OUT, "mine-tunnel-emissive.jpg")).resize(W, H).removeAlpha().raw().toBuffer(), width: W, height: H };
void emissiveImage;
const farSize = await cropFar(lit, "mine-far.jpg");
await cropFar(dark, "mine-far-dark.jpg");
await cropFar(fullEmissive, "mine-far-emissive.jpg", 88);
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
