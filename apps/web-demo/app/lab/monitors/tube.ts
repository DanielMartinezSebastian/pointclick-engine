// Una pantalla de tubo sobre una imagen fija, para decidir el aspecto antes de hacerlo en el juego.

/** Cada efecto, de 0 a 1. */
export interface Tube { curve: number; lines: number; shade: number; glow: number }
export const NO_TUBE: Tube = { curve: 0, lines: 0, shade: 0, glow: 0 };
export const SOFT_TUBE: Tube = { curve: 0.2, lines: 0.35, shade: 0.35, glow: 0.25 };
export const STRONG_TUBE: Tube = { curve: 0.7, lines: 0.8, shade: 0.7, glow: 0.5 };

const WIDTH = 1280, MAX_BEND = 0.12, MAX_LINE = 0.55, MAX_SHADE = 0.75, MAX_GLOW = 0.6, GLOW_BLUR_PX = 9;

/** `rows`: cuántas líneas tiene la imagen original. */
export function drawTube(canvas: HTMLCanvasElement, picture: HTMLImageElement, rows: number, { curve, lines, shade, glow }: Tube): void {
  const height = Math.round((WIDTH * picture.naturalHeight) / picture.naturalWidth), ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  canvas.width = WIDTH; canvas.height = height;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture, 0, 0, WIDTH, height);
  if (!curve && !lines && !shade && !glow) return;
  const from = ctx.getImageData(0, 0, WIDTH, height), to = ctx.createImageData(WIDTH, height), bend = curve * MAX_BEND;
  for (let y = 0; y < height; y++) for (let x = 0; x < WIDTH; x++) {
    // Del centro, de -1 a 1. El tubo se abomba: los bordes toman la imagen de más afuera, y las esquinas quedan negras.
    const u = (x / WIDTH) * 2 - 1, v = (y / height) * 2 - 1, su = u * (1 + bend * v * v), sv = v * (1 + bend * u * u), at = (y * WIDTH + x) * 4;
    to.data[at + 3] = 255;
    if (Math.abs(su) >= 1 || Math.abs(sv) >= 1) continue;
    const row = (sv + 1) / 2, source = (Math.floor(row * height) * WIDTH + Math.floor(((su + 1) / 2) * WIDTH)) * 4;
    const line = 1 - lines * MAX_LINE * (0.5 + 0.5 * Math.cos(row * rows * 2 * Math.PI)), edge = 1 - shade * MAX_SHADE * Math.min(1, (u * u + v * v) / 2) ** 1.5;
    for (let k = 0; k < 3; k++) to.data[at + k] = from.data[source + k]! * line * edge;
  }
  ctx.putImageData(to, 0, 0);
  if (!glow) return;
  // Los claros se derraman sobre lo que tienen al lado.
  ctx.save();
  ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = glow * MAX_GLOW; ctx.filter = `blur(${GLOW_BLUR_PX}px)`; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
}
