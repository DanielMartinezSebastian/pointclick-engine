// What floats and what the sea hits, in "The Last Light": a water line that moves like a wave over the foot of a drawing, with its crest of foam. Under it there is nothing: the
// sea of the scene is seen. All of it goes round without a jump. Pure: pixels in, pixels out.

/** One of two waves that never stop, one slow and long, another one short: how much the water rises at `x`, at `turn` (from 0 to 1) of its cycle. */
const swell = (x, turn, height) => height * (.65 * Math.sin(x / 9.5 - turn * Math.PI * 2) + .35 * Math.sin(x / 4.1 + turn * Math.PI * 4 + 1.3));
/** The same noise every time, from 0 to 1. */
const grain = (x, n) => { const v = Math.sin(x * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * `image` ({ p, w, h }, RGBA) in a canvas with `side` more pixels at each side, sunk `down` pixels, with the water at the row `line` of the canvas. `crest` is the colour of the
 * foam and `under` that of its shadow. The canvas is as high as the drawing.
 */
export function inWater({ p, w, h }, { side, down = 0, line, height, turn, crest, under }) {
  const W = w + side * 2, out = Buffer.alloc(W * h * 4), surface = (x) => Math.round(line + swell(x, turn, height)), put = (x, y, [r, g, b]) => { if (x >= 0 && y >= 0 && x < W && y < h) out.set([r, g, b, 255], (y * W + x) * 4); };
  // How far the hull or the rock reaches at the water: the foam is thick there, and thins out on both sides.
  let left = W, right = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, X = x + side, Y = y + down; if (!p[i + 3] || Y >= h || Y >= surface(X)) continue;
    p.copy(out, (Y * W + X) * 4, i, i + 4); if (Y >= line - 4) { left = Math.min(left, X); right = Math.max(right, X); }
  }
  if (right < 0) return { p: out, w: W, h };
  for (let x = left - side; x <= right + side; x++) {
    const beyond = Math.max(left - x, x - right, 0) / side, y = surface(x), wave = Math.sin(x / 5.3 + turn * Math.PI * 2);
    if (beyond && grain(Math.floor(x / 3), 7) < beyond * .9) continue;
    put(x, y, crest); if (!beyond && wave > .55) put(x, y - 1, crest);
    // Its own shadow under the crest, in broken strokes.
    if (wave < .1) put(x, y + 1, under); if (!beyond && Math.sin(x / 3.4 - turn * Math.PI * 2 + 2) > .62) put(x, y + 3, under);
  }
  return { p: out, w: W, h };
}
