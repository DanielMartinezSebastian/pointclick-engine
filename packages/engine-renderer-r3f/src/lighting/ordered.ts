/** For a shader: the order in which the pixels of a cell light up, from 0 to 1. Between two steps of light there is a pattern, not a third colour. `finely`, in cells of 8 x 8. */
export const ORDERED_DITHER = /* glsl */ `
float quarter(vec2 c) { vec2 h = mod(c, 2.0); return 2.0 * abs(h.x - h.y) + h.y; }
float finely(vec2 p) { vec2 c = floor(p); return (16.0 * quarter(c) + 4.0 * quarter(floor(c / 2.0)) + quarter(floor(c / 4.0)) + 0.5) / 64.0; }`;
