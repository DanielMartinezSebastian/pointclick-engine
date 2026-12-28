// Una imagen fija en la pantalla de un monitor, encajada y curvada como en un tubo. Las líneas, el color y el cristal los pone
// `components/screen-effect`, igual que en los juegos.

/** Cómo cae la imagen en la pantalla: `zoom` 1 la enseña entera; `x` e `y` la corren, en tantos por uno de la pantalla. */
export interface Fit { zoom: number; x: number; y: number; /** El zoom es el justo para que no quede negro, y cambia con la curvatura y el sitio. */ fill?: boolean }
export const WHOLE: Fit = { zoom: 1, x: 0, y: 0 };

const WIDTH = 1280, MAX_BEND = 0.12;

/** El menor zoom con el que la imagen llena una pantalla de proporción `screen` (ancho entre alto), esquinas del tubo incluidas. */
export function fillZoom(picture: HTMLImageElement, screen: number, { x, y }: Fit, /** De 0 a 1. */ curve: number): number {
  const own = picture.naturalWidth / picture.naturalHeight, across = Math.min(1, own / screen), down = Math.min(1, screen / own), corner = 1 + curve * MAX_BEND;
  return Math.max((corner + 2 * Math.abs(x)) / across, (corner + 2 * Math.abs(y)) / down);
}

/** `screen`: proporción de la pantalla (ancho entre alto). `curve`, de 0 a 1. */
export function drawTube(canvas: HTMLCanvasElement, picture: HTMLImageElement, screen: number, fit: Fit, curve: number): void {
  const height = Math.round(WIDTH / screen), scale = Math.min(WIDTH / picture.naturalWidth, height / picture.naturalHeight) * fit.zoom, w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
  const left = (WIDTH - w) / 2 + fit.x * WIDTH, top = (height - h) / 2 + fit.y * height, ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  canvas.width = WIDTH; canvas.height = height;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WIDTH, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture, left, top, w, h);
  if (!curve) return;
  // La curvatura enseña en las esquinas lo que hay más allá del borde: se dibuja también ese margen.
  const bend = curve * MAX_BEND, mx = Math.ceil((bend * WIDTH) / 2) + 1, my = Math.ceil((bend * height) / 2) + 1, wide = WIDTH + 2 * mx, tall = height + 2 * my, beyond = new OffscreenCanvas(wide, tall).getContext("2d", { willReadFrequently: true })!;
  beyond.fillStyle = "#000"; beyond.fillRect(0, 0, wide, tall);
  beyond.imageSmoothingEnabled = false;
  beyond.drawImage(picture, left + mx, top + my, w, h);
  const from = beyond.getImageData(0, 0, wide, tall), to = ctx.createImageData(WIDTH, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < WIDTH; x++) {
    // Del centro, de -1 a 1. El tubo se abomba: los bordes toman la imagen de más afuera.
    const u = (x / WIDTH) * 2 - 1, v = (y / height) * 2 - 1, su = u * (1 + bend * v * v), sv = v * (1 + bend * u * u), at = (y * WIDTH + x) * 4;
    to.data[at + 3] = 255;
    const source = ((Math.floor(((sv + 1) / 2) * height) + my) * wide + Math.floor(((su + 1) / 2) * WIDTH) + mx) * 4;
    for (let k = 0; k < 3; k++) to.data[at + k] = from.data[source + k]!;
  }
  ctx.putImageData(to, 0, 0);
}
