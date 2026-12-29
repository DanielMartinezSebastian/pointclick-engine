// A still picture on the screen of a monitor, fitted and curved as on a tube. `components/screen-effect` brings the lines, the colour and the glass,
// as in the games.

/** How the picture falls on the screen: `zoom` 1 shows it whole; `x` and `y` shift it, as fractions of the screen. */
export interface Fit { zoom: number; x: number; y: number; /** The zoom is just enough to leave no black, and changes with the curve and the place. */ fill?: boolean }
export const WHOLE: Fit = { zoom: 1, x: 0, y: 0 };

const WIDTH = 1280, MAX_BEND = 0.12;

/** The smallest zoom at which the picture fills a screen of proportions `screen` (width over height), corners of the tube included. */
export function fillZoom(picture: HTMLImageElement, screen: number, { x, y }: Fit, /** From 0 to 1. */ curve: number): number {
  const own = picture.naturalWidth / picture.naturalHeight, across = Math.min(1, own / screen), down = Math.min(1, screen / own), corner = 1 + curve * MAX_BEND;
  return Math.max((corner + 2 * Math.abs(x)) / across, (corner + 2 * Math.abs(y)) / down);
}

/** `screen`: proportions of the screen (width over height). `curve`, from 0 to 1. */
export function drawTube(canvas: HTMLCanvasElement, picture: HTMLImageElement, screen: number, fit: Fit, curve: number): void {
  const height = Math.round(WIDTH / screen), scale = Math.min(WIDTH / picture.naturalWidth, height / picture.naturalHeight) * fit.zoom, w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
  const left = (WIDTH - w) / 2 + fit.x * WIDTH, top = (height - h) / 2 + fit.y * height, ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  canvas.width = WIDTH; canvas.height = height;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, WIDTH, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(picture, left, top, w, h);
  if (!curve) return;
  // In the corners, the curve shows what lies beyond the edge: that margin is drawn too.
  const bend = curve * MAX_BEND, mx = Math.ceil((bend * WIDTH) / 2) + 1, my = Math.ceil((bend * height) / 2) + 1, wide = WIDTH + 2 * mx, tall = height + 2 * my, beyond = new OffscreenCanvas(wide, tall).getContext("2d", { willReadFrequently: true })!;
  beyond.fillStyle = "#000"; beyond.fillRect(0, 0, wide, tall);
  beyond.imageSmoothingEnabled = false;
  beyond.drawImage(picture, left + mx, top + my, w, h);
  const from = beyond.getImageData(0, 0, wide, tall), to = ctx.createImageData(WIDTH, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < WIDTH; x++) {
    // From the centre, from -1 to 1. The tube bulges: the edges take the picture from further out.
    const u = (x / WIDTH) * 2 - 1, v = (y / height) * 2 - 1, su = u * (1 + bend * v * v), sv = v * (1 + bend * u * u), at = (y * WIDTH + x) * 4;
    to.data[at + 3] = 255;
    const source = ((Math.floor(((sv + 1) / 2) * height) + my) * wide + Math.floor(((su + 1) / 2) * WIDTH) + mx) * 4;
    for (let k = 0; k < 3; k++) to.data[at + k] = from.data[source + k]!;
  }
  ctx.putImageData(to, 0, 0);
}
