// Una pantalla de tubo sobre una imagen fija, para decidir el aspecto antes de hacerlo en el juego.

/** Cada efecto, de 0 a 1. */
export interface Tube { curve: number; lines: number; shade: number; glow: number }
export const NO_TUBE: Tube = { curve: 0, lines: 0, shade: 0, glow: 0 };
export const SOFT_TUBE: Tube = { curve: 0.2, lines: 0.35, shade: 0.35, glow: 0.25 };
export const STRONG_TUBE: Tube = { curve: 0.7, lines: 0.8, shade: 0.7, glow: 0.5 };

/** Cómo cae la imagen en la pantalla: `zoom` 1 la enseña entera; `x` e `y` la corren, en tantos por uno de la pantalla. */
export interface Fit { zoom: number; x: number; y: number }
export const WHOLE: Fit = { zoom: 1, x: 0, y: 0 };
/** El zoom con el que la imagen llena una pantalla de proporción `screen` (ancho entre alto), sin bandas. */
export const fillZoom = (picture: HTMLImageElement, screen: number) => { const own = picture.naturalWidth / picture.naturalHeight; return Math.max(own / screen, screen / own); };

const WIDTH = 1280, MAX_BEND = 0.12, MAX_LINE = 0.55, MAX_SHADE = 0.75, MAX_GLOW = 0.6, GLOW_BLUR_PX = 9;

/** `screen`: proporción de la pantalla (ancho entre alto). `rows`: cuántas líneas tiene la imagen original. */
export function drawTube(canvas: HTMLCanvasElement, picture: HTMLImageElement, screen: number, rows: number, fit: Fit, { curve, lines, shade, glow }: Tube): void {
  const height = Math.round(WIDTH / screen), scale = Math.min(WIDTH / picture.naturalWidth, height / picture.naturalHeight) * fit.zoom, w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
  const left = (WIDTH - w) / 2 + fit.x * WIDTH, top = (height - h) / 2 + fit.y * height, ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  canvas.width = WIDTH; canvas.height = height;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WIDTH, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture, left, top, w, h);
  if (!curve && !lines && !shade && !glow) return;
  const from = ctx.getImageData(0, 0, WIDTH, height), to = ctx.createImageData(WIDTH, height), bend = curve * MAX_BEND;
  for (let y = 0; y < height; y++) for (let x = 0; x < WIDTH; x++) {
    // Del centro, de -1 a 1. El tubo se abomba: los bordes toman la imagen de más afuera, y las esquinas quedan negras.
    const u = (x / WIDTH) * 2 - 1, v = (y / height) * 2 - 1, su = u * (1 + bend * v * v), sv = v * (1 + bend * u * u), at = (y * WIDTH + x) * 4;
    to.data[at + 3] = 255;
    if (Math.abs(su) >= 1 || Math.abs(sv) >= 1) continue;
    // El cristal es de la pantalla; las líneas, de la imagen.
    const row = (sv + 1) / 2, source = (Math.floor(row * height) * WIDTH + Math.floor(((su + 1) / 2) * WIDTH)) * 4;
    const line = 1 - lines * MAX_LINE * (0.5 + 0.5 * Math.cos(((row * height - top) / h) * rows * 2 * Math.PI)), edge = 1 - shade * MAX_SHADE * Math.min(1, (u * u + v * v) / 2) ** 1.5;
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
