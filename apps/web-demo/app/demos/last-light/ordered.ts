/** For a shader: the order in which the pixels of a 4 x 4 cell light up, from 0 to 1. Between two steps of light there is a pattern, not a third colour. */
export const ORDERED = /* glsl */ `
float ordered(vec2 p) { vec2 c = mod(floor(p), 4.0), h = mod(c, 2.0), k = floor(c / 2.0); return (4.0 * (2.0 * abs(h.x - h.y) + h.y) + 2.0 * abs(k.x - k.y) + k.y + 0.5) / 16.0; }`;
