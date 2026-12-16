// Versiones oscuras de la mina por capas (Q-043, Q-044), derivadas del arte aprobado.
//
// Mismo criterio que las capas oscuras de Q-018..Q-027: lo que se ve sin luz, con un ambiente
// frio tenue (marrones y gris azulado profundos, poco contraste, sin la luz calida del farol).
// - mine-posts-dark: de raw/mine-posts/v1.png; el fondo magenta queda #FF00FF exacto.
// - mine-no-posts-dark: de raw/mine-no-posts/v2.png; lo que brilla por si mismo (el farol, el
//   brillo violeta del fondo, la caja cian, la malla de alambre y el tablero a cuadros) se conserva.
//
// - mine-base-dark / mine-props-dark (20.23): del fondo vacio y de los objetos sobre magenta.
//
// Uso (desde apps/web-demo): node assets-src/generated/mine-dark.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, "raw");

/** Ambiente frio tenue: desatura, oscurece, tinta hacia gris azulado y baja el contraste. */
const DARK = { desaturate: 0.55, gain: 0.3, tint: [0.84, 0.9, 1.12], lift: 0.018, contrast: 0.9 };

function grade(r, g, b) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b].map((c, i) => {
    const desat = c + (lum - c) * DARK.desaturate;
    const v = DARK.lift + desat * DARK.gain * DARK.tint[i] * DARK.contrast;
    return Math.max(0, Math.min(1, v));
  });
}

const isMagenta = (r, g, b) => r > 0.78 && g < 0.28 && b > 0.78;

/** Cuanto brilla por si mismo un pixel del tunel (0..1): violeta, cian, tablero rosa, bombilla. */
function emissive(r, g, b) {
  // El fondo magenta de las piezas no brilla (el tablero rosa se parece, pero el magenta puro no).
  if (isMagenta(r, g, b)) return 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max > 0 ? (max - min) / max : 0;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const ramp = (x, a, z) => Math.max(0, Math.min(1, (x - a) / (z - a)));
  // Brillo violeta del fondo: azul y rojo por encima del verde, bien saturado.
  const violet = b > g * 1.5 && r > g * 1.15 && b > 0.25 ? ramp(sat, 0.35, 0.6) * ramp(b, 0.25, 0.45) : 0;
  // Caja cian y malla de alambre: verde y azul altos, rojo bajo.
  const cyan = g > 0.4 && b > 0.4 && r < g * 0.75 ? ramp(Math.min(g, b) - r, 0.12, 0.3) : 0;
  // Tablero a cuadros rosa: rojo alto, azul medio y verde bajo (la roca naranja no tiene azul).
  const pink = r > 0.5 && b > 0.3 && g < b * 0.75 ? ramp(b - g, 0.12, 0.3) : 0;
  // La bombilla del farol: lo mas brillante y calido.
  const bulb = r > 0.85 && g > 0.6 ? ramp(lum, 0.72, 0.88) : 0;
  return Math.max(violet, cyan, pink, bulb);
}

/** Difumina una mascara de un canal (caja 2r+1, dos pasadas) para que el corte no se note. */
function blurMask(mask, w, h, radius) {
  const tmp = new Float32Array(mask.length);
  const out = new Float32Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k;
        if (xx >= 0 && xx < w) { s += mask[y * w + xx]; n++; }
      }
      tmp[y * w + x] = s / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; }
      }
      out[y * w + x] = s / n;
    }
  }
  return out;
}

async function darken(input, output, { keepMagenta, keepEmissive }) {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = w * h;
  let mask = null;
  if (keepEmissive) {
    mask = new Float32Array(px);
    for (let i = 0; i < px; i++) mask[i] = emissive(data[i * 3] / 255, data[i * 3 + 1] / 255, data[i * 3 + 2] / 255);
    // Mas ancha que el detalle: el borde del brillo tambien se conserva.
    mask = blurMask(mask, w, h, 3).map((m) => Math.min(1, m * 1.6));
  }
  const out = Buffer.alloc(px * 3);
  for (let i = 0; i < px; i++) {
    const r = data[i * 3] / 255, g = data[i * 3 + 1] / 255, b = data[i * 3 + 2] / 255;
    if (keepMagenta && isMagenta(r, g, b)) {
      out[i * 3] = 255; out[i * 3 + 1] = 0; out[i * 3 + 2] = 255;
      continue;
    }
    const d = grade(r, g, b);
    const m = mask ? mask[i] : 0;
    out[i * 3] = Math.round((d[0] + (r - d[0]) * m) * 255);
    out[i * 3 + 1] = Math.round((d[1] + (g - d[1]) * m) * 255);
    out[i * 3 + 2] = Math.round((d[2] + (b - d[2]) * m) * 255);
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  await sharp(out, { raw: { width: w, height: h, channels: 3 } }).png().toFile(output);
  console.log(`${path.relative(HERE, output)} (${w}x${h})`);
}

await darken(path.join(RAW, "mine-posts/v1.png"), path.join(RAW, "mine-posts-dark/v1.png"), { keepMagenta: true, keepEmissive: false });
await darken(path.join(RAW, "mine-no-posts/v2.png"), path.join(RAW, "mine-no-posts-dark/v1.png"), { keepMagenta: false, keepEmissive: true });
// 20.23: la mina por piezas. El fondo vacio (sin farol: violeta, damero y malla brillan) y los objetos
// sobre magenta (el farol y la caja cian conservan su brillo).
await darken(path.join(RAW, "mine-base/v2.png"), path.join(RAW, "mine-base-dark/v1.png"), { keepMagenta: false, keepEmissive: true });
await darken(path.join(RAW, "mine-props/v1.png"), path.join(RAW, "mine-props-dark/v1.png"), { keepMagenta: true, keepEmissive: true });
