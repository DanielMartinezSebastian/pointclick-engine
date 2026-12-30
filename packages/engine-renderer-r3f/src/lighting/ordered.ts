/**
 * For a shader: the order in which the pixels of a cell light up, from 0 to 1. Between two steps of light there is a pattern, not a third colour. `coarsely`, in cells of 4 x 4; `finely`,
 * of 8 x 8.
 */
export const ORDERED_DITHER = /* glsl */ `
float quarter(vec2 c) { vec2 h = mod(c, 2.0); return 2.0 * abs(h.x - h.y) + h.y; }
float coarsely(vec2 p) { vec2 c = floor(p); return (4.0 * quarter(c) + quarter(floor(c / 2.0)) + 0.5) / 16.0; }
float finely(vec2 p) { vec2 c = floor(p); return (16.0 * quarter(c) + 4.0 * quarter(floor(c / 2.0)) + quarter(floor(c / 4.0)) + 0.5) / 64.0; }`;

const quarter = (x: number, y: number) => 2 * Math.abs((x % 2) - (y % 2)) + (y % 2);
/** The same as `coarsely`, for what is painted on a canvas: whole columns and rows, from 0. */
export const orderedAt = (x: number, y: number): number => (4 * quarter(x, y) + quarter(Math.floor(x / 2), Math.floor(y / 2)) + 0.5) / 16;
