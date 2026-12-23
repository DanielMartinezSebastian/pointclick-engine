// Funciones puras del pipeline del bosque nocturno (Fase 24). Sin E/S: las usa forest-layers.mjs y se prueban
// en forest-lib.test.mjs. Los colores van en 0..1.

export const ramp = (x, a, z) => Math.max(0, Math.min(1, (x - a) / (z - a)));
export const smoothstep = (t) => t * t * (3 - 2 * t);

/** Cuanto de magenta tiene un pixel (0..1): min(R,B) por encima de G. El marron, el verde y el azul de piedra dan 0. */
export function magentaness(r, g, b) {
  return Math.max(0, Math.min(r, b) - g);
}

/** Alfa tras quitar el magenta: 0 en el magenta puro y en su mezcla fuerte, 1 en lo que no lo tiene; rampa en el borde. */
export function keyAlpha(r, g, b) {
  return 1 - ramp(magentaness(r, g, b), 0.12, 0.45);
}

/** Quita el flequillo violeta de un pixel que se queda: baja R y B hacia G en lo que tengan de magenta. */
export function despill(r, g, b) {
  const spill = magentaness(r, g, b);
  return [r - spill * 0.95, g, b - spill * 0.95];
}

/** Version "noche" de un color: desatura, multiplica por el tinte frio y baja el contraste. Conserva el alfa fuera. */
export const DARK = { desaturate: 0.35, gain: [0.28, 0.34, 0.5], contrast: 0.8, lift: 0.012 };
export function grade(r, g, b, p = DARK) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b].map((c, i) => {
    const desat = c + (lum - c) * p.desaturate;
    return Math.max(0, Math.min(1, p.lift + desat * p.gain[i] * p.contrast));
  });
}

/** Superficie amarilla/ambar plana (ventanas, cristal de farol): 0..1. */
export function glows(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const sat = max > 0 ? (max - min) / max : 0;
  if (!(r > 0.72 && g > 0.42 && b < 0.72 && r - b > 0.28)) return 0;
  return ramp(sat, 0.3, 0.5) * ramp(r, 0.72, 0.85);
}

/** Disco claro de la luna: casi blanco y sin saturar. */
export function moonGlow(r, g, b) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  return ramp(lum, 0.72, 0.85) * (1 - ramp(sat, 0.2, 0.4));
}

/** Parallax relativo de una fila del suelo: 0 en la fila inferior (pegada al plano de delante), 1 en la superior. */
export function groundDepth(y, top, bottom) {
  return smoothstep(1 - ramp(y, top, bottom));
}

/**
 * Altura del borde superior (0..1 de la imagen) del suelo jugable en la columna x (0..1): el bosque de fondo de
 * forest-main se corta por encima de la hierba, salvo donde sobresalen el poste, el santuario y la valla.
 */
export function mainCutY(x) {
  const bump = (c, half, soft) => 1 - ramp(Math.abs(x - c), half, half + soft);
  const wobble = 0.007 * Math.sin(x * 97) + 0.005 * Math.sin(x * 41 + 1.3);
  const base = 0.53 + wobble;
  const sign = bump(0.1, 0.06, 0.012);
  const shrine = bump(0.757, 0.052, 0.012);
  return Math.min(base + (0.46 - base) * sign, base + (0.395 - base) * shrine);
}

/** Etiqueta las componentes conexas (4 vecinos) de una mascara binaria; devuelve etiquetas y cajas. */
export function components(mask, w, h) {
  const label = new Int32Array(w * h).fill(-1);
  const list = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s] >= 0) continue;
    const id = list.length;
    const stack = [s];
    label[s] = id;
    let count = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    while (stack.length) {
      const p = stack.pop();
      count++;
      const x = p % w, y = (p - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && mask[p - 1] && label[p - 1] < 0) { label[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && mask[p + 1] && label[p + 1] < 0) { label[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && mask[p - w] && label[p - w] < 0) { label[p - w] = id; stack.push(p - w); }
      if (y < h - 1 && mask[p + w] && label[p + w] < 0) { label[p + w] = id; stack.push(p + w); }
    }
    list.push({ id, count, x0, y0, x1: x1 + 1, y1: y1 + 1 });
  }
  return { label, list };
}
