// How much two pictures of the same size differ, and where. Pure.
export interface Difference {
  /** Pixels that are not the same. */
  pixels: number;
  /** What part of the picture they are, from 0 to 1. */
  share: number;
  /** What contains them all; `null`, the pictures are the same. */
  box: { x: number; y: number; width: number; height: number } | null;
}

/** `tolerance`: how far apart the two colours can be (red, green and blue, added up) and still be the same. */
export function differs(a: Uint8ClampedArray, b: Uint8ClampedArray, width: number, tolerance = 0): Difference {
  let pixels = 0, left = width, right = -1, top = Infinity, bottom = -1;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) <= tolerance) continue;
    const at = i / 4, x = at % width, y = (at - x) / width;
    pixels++; if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  return { pixels, share: a.length ? pixels / (a.length / 4) : 0, box: pixels ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } : null };
}
