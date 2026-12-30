// Shader of the screen weather (ADR-0023): a full-screen quad, without textures or buffers. Haze (drifting fractal noise), rain (strokes in cells
// slanted by the wind), snow and ash (specks in cells that sway), beams of light and lightning. The layers are composed in premultiplied alpha: haze
// and precipitation cover, beams and lightning add light.

import { ORDERED_DITHER } from "./ordered";

export const WEATHER_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/**
 * Chance for a shader, from 0 to 1: `hash11` of a number and `hash21` of a point. With whole numbers, that every graphics card works out the same: the
 * usual `fract(sin(n) * 43758.5)` needs more decimals than some phones keep, and there it draws a pattern.
 */
export const SHADER_CHANCE = /* glsl */ `
highp float hash21(highp vec2 p) {
  highp uvec2 v = uvec2(ivec2(floor(p * 1024.0 + 0.5)));
  highp uint n = v.x * 1597334677u ^ v.y * 3812015801u;
  n = (n ^ (n >> 15u)) * 2246822519u;
  n = (n ^ (n >> 13u)) * 3266489917u;
  return float((n ^ (n >> 16u)) >> 8u) / 16777216.0;
}
highp float hash11(highp float n) { return hash21(vec2(n, 0.5)); }`;
const HASH = SHADER_CHANCE;

/** Drops and flakes, as they are seen from near (`depth` 0) to far (1). `layer` tells one curtain from another. */
const FALLING = /* glsl */ `
// Rain: columns of cells sheared by the wind; each cell can hold a falling stroke.
float rainLayer(vec2 uv, float depth, float layer, float amount) {
  float cols = mix(46.0, 110.0, depth);
  float rows = mix(5.0, 10.0, depth);
  float slant = 0.08 + uWind * 0.45;
  vec2 p = vec2(uv.x * uAspect + uv.y * slant, uv.y);
  p.x += layer * 13.7;
  float cx = floor(p.x * cols);
  float fx = fract(p.x * cols);
  float speed = mix(2.6, 1.7, depth) * uPrecipSpeed;
  float yy = p.y * rows + uTime * speed * (0.85 + 0.3 * hash11(cx + layer * 7.0)) + hash11(cx * 1.7) * 20.0;
  float cy = floor(yy);
  float fy = fract(yy);
  float present = step(hash21(vec2(cx, cy + layer * 31.0)), amount * mix(0.34, 0.2, depth));
  float offset = (hash21(vec2(cx + 5.0, cy)) - 0.5) * 0.4;
  float w = mix(0.1, 0.07, depth);
  float across = 1.0 - smoothstep(w * 0.5, w, abs(fx - 0.5 - offset));
  float along = smoothstep(0.0, 0.08, fy) * (1.0 - smoothstep(0.55, 0.9, fy));
  return present * across * along * mix(0.5, 0.28, depth);
}

// Snow and ash: specks on a grid that fall, drift with the wind and sway.
float flakeLayer(vec2 uv, float depth, float layer, float amount, float cells, float fall, float sway, float radius) {
  float n = cells * mix(1.0, 1.9, depth);
  vec2 p = vec2(uv.x * uAspect, uv.y) * n;
  p.y += uTime * fall * mix(1.0, 0.65, depth) * uPrecipSpeed * n * 0.05;
  p.x -= uTime * uWind * 0.9 * mix(1.0, 0.6, depth) * n * 0.04;
  p += vec2(layer * 19.3, layer * 7.9);
  vec2 id = floor(p);
  vec2 f = fract(p);
  float r = hash21(id);
  // Small cells (flakes of some 9 px at 1080p in the near layer): few of them taken, for the same density.
  float present = step(hash21(id + 11.0), amount * 0.32);
  float phase = r * 6.2831 + uTime * (0.6 + r);
  vec2 centre = vec2(0.5) + (vec2(hash21(id + 3.0), hash21(id + 7.0)) - 0.5) * 0.45
              + vec2(sin(phase) * sway, cos(phase * 0.7) * sway * 0.4);
  float rad = radius * (0.55 + 0.9 * hash21(id + 5.0)) * mix(1.0, 0.7, depth);
  float d = length(f - centre);
  return present * (1.0 - smoothstep(rad * 0.45, rad, d)) * mix(0.95, 0.55, depth);
}`;

export const WEATHER_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform float uWind;
uniform int uOctaves;
uniform int uLayers;
uniform vec4 uMist;        // rgb, density
uniform vec3 uMistParams;  // scale, height, 0
uniform vec3 uPrecip;      // rain, snow, ash
uniform float uPrecipSpeed;
uniform vec3 uPrecipColor;
uniform vec4 uShafts;      // rgb, strength
uniform float uShaftAngle; // radians
uniform vec4 uLightning;   // rgb, brightness (strength included)
uniform vec4 uGloom;       // rgb, opacity

${HASH}

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5, norm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uOctaves) break;
    sum += amp * vnoise(p);
    norm += amp;
    p = p * 2.03 + vec2(17.1, 9.3);
    amp *= 0.5;
  }
  return sum / norm;
}

// Bank of haze: two layers at different scales and speeds (parallax), pushed by the wind.
float mistField(vec2 uv) {
  float scale = uMistParams.x;
  float drift = 0.012 + uWind * 0.07;
  vec2 p = vec2(uv.x * uAspect, uv.y);
  float nearN = fbm(p * 1.6 / scale + vec2(-uTime * drift * 1.6, uTime * 0.004));
  float farN = fbm(p * 0.9 / scale + vec2(31.7 - uTime * drift, 5.2 - uTime * 0.003));
  float n = mix(farN, nearN, 0.55);
  float body = smoothstep(0.32, 0.78, n);
  float h = uMistParams.y;
  float mask = h >= 0.999 ? 1.0 : 1.0 - smoothstep(h * 0.3, h, uv.y);
  return body * mask;
}

${FALLING}

// Beams: slanted bands that start at the top, with a slow flicker.
float shaftField(vec2 uv) {
  float a = uShaftAngle;
  float u = (uv.x * uAspect) * cos(a) + uv.y * sin(a);
  float bands = vnoise(vec2(u * 5.0, uTime * 0.05)) * 0.65 + vnoise(vec2(u * 11.0 + 4.0, uTime * 0.08)) * 0.35;
  float body = smoothstep(0.42, 0.85, bands);
  float fade = smoothstep(0.05, 1.0, uv.y);
  return body * fade * (0.8 + 0.2 * sin(uTime * 0.3 + u * 3.0));
}

void main() {
  vec2 uv = vUv;
  vec3 rgb = vec3(0.0);
  float alpha = 0.0;

  // Leaden veil of the sky (under everything).
  float gloomA = uGloom.a;
  rgb = uGloom.rgb * gloomA;
  alpha = gloomA;

  // Haze.
  if (uMist.a > 0.002) {
    float a = clamp(mistField(uv) * uMist.a, 0.0, 1.0);
    rgb = rgb * (1.0 - a) + uMist.rgb * a;
    alpha = alpha + a * (1.0 - alpha);
  }

  // Precipitation: in layers, from the far one to the near one.
  float precipA = 0.0;
  for (int i = 0; i < 3; i++) {
    if (i >= uLayers) break;
    float layer = float(uLayers - 1 - i), depth = layer / max(1.0, float(uLayers) - 1.0);
    if (uPrecip.x > 0.002) precipA += rainLayer(uv, depth, layer, uPrecip.x);
    if (uPrecip.y > 0.002) precipA += flakeLayer(uv, depth, layer, uPrecip.y, 26.0, 1.0, 0.28, 0.13);
    if (uPrecip.z > 0.002) precipA += flakeLayer(uv, depth, layer, uPrecip.z, 20.0, 0.55, 0.4, 0.11);
  }
  precipA = clamp(precipA, 0.0, 0.85);
  rgb = rgb * (1.0 - precipA) + uPrecipColor * precipA;
  alpha = alpha + precipA * (1.0 - alpha);

  // Light that adds up: beams and lightning (alpha untouched: they brighten without covering).
  if (uShafts.a > 0.002) rgb += uShafts.rgb * shaftField(uv) * uShafts.a * 0.55;
  rgb += uLightning.rgb * uLightning.a * 0.75;
  alpha = clamp(alpha, 0.0, 1.0);

  gl_FragColor = vec4(rgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One curtain on its own, at the distance `uSheet`, that stays in the scene when the camera moves. */
export const PRECIPITATION_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uTime, uAspect, uWind, uPrecipSpeed, uSheet, uSeed;
uniform vec3 uPrecip;      // rain, snow, ash
uniform vec3 uPrecipColor;
uniform vec2 uShift;       // of the camera, in screens
${HASH}
${FALLING}
void main() {
  vec2 uv = vUv + uShift; float a = 0.0;
  if (uPrecip.x > 0.002) a += rainLayer(uv, uSheet, uSeed, uPrecip.x);
  if (uPrecip.y > 0.002) a += flakeLayer(uv, uSheet, uSeed, uPrecip.y, 26.0, 1.0, 0.28, 0.13);
  if (uPrecip.z > 0.002) a += flakeLayer(uv, uSheet, uSeed, uPrecip.z, 20.0, 0.55, 0.4, 0.11);
  a = clamp(a, 0.0, 0.85); gl_FragColor = vec4(uPrecipColor * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The stars, in pixels of the game: `uCell` is what one measures in the canvas. */
export const STARS_FRAGMENT = /* glsl */ `
uniform float uTime, uCell, uAmount, uDown, uShow;
uniform vec2 uSize, uShift, uWay;
uniform vec3 uColor, uFall;   // head of the one that falls, and how much of its life is gone (below 0, there is none)
${HASH}
void main() {
  // Rows from the top.
  vec2 seen = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uCell), p = seen + vec2(uShift.x, -uShift.y); float rows = uSize.y / uCell, light = 0.0;
  // At most one in each square of the sky, fewer and fewer towards the horizon.
  vec2 square = floor(p / 11.0), in_ = p - square * 11.0; float n = hash21(square), few = 1.0 - smoothstep(uDown * 0.55, uDown, seen.y / rows);
  vec2 at = floor(vec2(hash21(square + 31.0), hash21(square + 67.0)) * 9.0) + 1.0; float size = hash21(square + 113.0);
  if (n < uAmount * 0.75 * few) {
    // Most are dim; a few are bright, and those twinkle, in steps.
    float bright = size > 0.93 ? 1.0 : size > 0.7 ? 0.62 : 0.32, beat = sin(uTime * (0.5 + 1.7 * hash21(square + 7.0)) + n * 90.0); if (size > 0.55) bright *= beat > 0.82 ? 0.45 : beat < -0.7 ? 1.25 : 1.0;
    vec2 d = abs(in_ - at); if (d.x + d.y < 0.5) light = bright; else if (size > 0.965 && d.x + d.y < 1.5 && beat < 0.3) light = 0.3;
  }
  // The one that falls: a head and a tail that gets thinner, as long as it has come.
  if (uFall.z >= 0.0) {
    vec2 back = uFall.xy - seen; float along = dot(back, uWay), aside = abs(back.x * uWay.y - back.y * uWay.x), tail = rows * 0.17 * min(1.0, uFall.z * 4.0) * (1.0 - uFall.z * 0.5);
    if (along >= -0.5 && along < tail && aside < 0.62) light = max(light, (along < 1.5 ? 1.0 : ceil((1.0 - along / tail) * 4.0) / 4.0 * 0.75) * (1.0 - step(0.8, uFall.z) * 0.5));
  }
  gl_FragColor = vec4(uColor * min(light, 1.0) * uShow, 1.0);
}`;

/** The moon, in pixels of the game. Its light in the air is added to what is there; its disc covers it. */
export const MOON_FRAGMENT = /* glsl */ `
uniform vec2 uSize, uMoon;
uniform float uRadius, uCell, uGlow;
uniform vec3 uColor;
${ORDERED_DITHER}
/** A soft stain, from 0 to 1. */
float stain(vec2 d, vec2 at, float size) { return smoothstep(size, size * 0.3, length(d - at)); }
void main() {
  vec2 p = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uCell) + 0.5, d = p - uMoon; float far = length(d);
  if (far < uRadius) {
    // Fullest above and to the left, thinner towards its edge, and with its seas: they are measured in a disc of radius 27.4.
    d *= 27.4 / uRadius; float full = 4.6 - 1.8 * smoothstep(8.0, 34.0, length(d + vec2(6.0, 7.0))) - 1.5 * max(max(stain(d, vec2(-9.0, -5.0), 9.0), stain(d, vec2(8.0, 3.0), 11.0)), max(stain(d, vec2(-4.0, 13.0), 7.0), stain(d, vec2(13.0, -12.0), 6.0)));
    gl_FragColor = vec4(min(vec3(1.0), vec3(0.690, 0.700, 0.640) + vec3(0.066, 0.064, 0.062) * floor(max(full, 0.0) + finely(p) * 0.98)) * uColor, 1.0); return;
  }
  // Many thin steps, close together, that end in a few loose points.
  float left = uGlow > 0.0 ? max(0.0, 1.0 - (far - uRadius) / uGlow) : 0.0, n = floor(9.0 * pow(left, 2.6) + finely(p) * 0.99) / 9.0;
  gl_FragColor = vec4(mix(vec3(0.115, 0.215, 0.260), vec3(0.330, 0.385, 0.350), n) * n * uColor, 0.0);
}`;

/** The sky that flashes, far away: a flat light. */
export const LIGHTNING_FRAGMENT = /* glsl */ `
uniform vec4 uLightning;
void main() {
  gl_FragColor = vec4(uLightning.rgb * uLightning.a * 0.75, 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Each drop that lands is a small square of the frame, 9 x 5 pixels, with its feet on the point where it hits. Most of the time it is folded and draws nothing. */
export const SPLASH_VERTEX = /* glsl */ `
attribute vec2 aPlace;
attribute float aSeed;
/** 1, close; the smaller, the further away. */
attribute float aNear;
uniform float uTime, uAmount;
uniform vec2 uPixel, uShift;
varying vec2 vCell;
varying float vAge;
varying float vNear;
${HASH}
void main() {
  // Lasts 0.32 s; in each turn of its clock, it falls or not.
  float turn = uTime / 0.32 + aSeed * 37.0, slot = floor(turn); vAge = fract(turn); vCell = uv * vec2(9.0, 5.0);
  bool lands = hash11(aSeed * 91.7 + mod(slot, 977.0) * 0.137) < uAmount * 0.55 * aNear * aNear; vNear = aNear;
  gl_Position = lands ? projectionMatrix * modelViewMatrix * vec4(aPlace + uShift + position.xy * vec2(9.0, 5.0) * uPixel + vec2(0.0, uPixel.y), 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

/** On hard ground, a drop that breaks into two that jump apart; on water, a ring that opens and thins out. In four drawings, like a sprite. */
export const SPLASH_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uRipple, uStrength;
varying vec2 vCell;
varying float vAge;
varying float vNear;
void main() {
  vec2 c = floor(vCell) - vec2(4.0, 1.0); float f = floor(vAge * 4.0), side = abs(c.x), a = 0.0;
  // Far away there is no drawing to be seen: a point, or a short stroke.
  if (vNear < 0.45) a = side < 0.5 && c.y == 0.0 && f < 1.5 ? 0.8 : 0.0;
  else if (vNear < 0.75) a = c.y == 0.0 && side < (f < 0.5 ? 0.5 : 1.5) && f < 2.5 ? 0.8 - 0.2 * f : 0.0;
  else if (uRipple < 0.5) {
    if (f < 0.5) a = side < 0.5 && c.y >= 0.0 && c.y < 1.5 ? 1.0 : 0.0;
    else if (f < 1.5) a = (side == 1.0 && c.y == 1.0) || (side < 0.5 && c.y == 0.0) ? 0.9 : 0.0;
    else if (f < 2.5) a = side == 2.0 && c.y == 2.0 ? 0.7 : side == 1.0 && c.y == 0.0 ? 0.4 : 0.0;
    else a = side == 3.0 && c.y == 1.0 ? 0.4 : 0.0;
  } else {
    if (f < 0.5) a = side < 0.5 && c.y == 0.0 ? 1.0 : 0.0;
    else if (f < 1.5) a = side < 1.5 && c.y == 0.0 && side > 0.5 ? 0.85 : 0.0;
    else if (f < 2.5) a = (side < 1.5 && abs(c.y) == 1.0) || (side == 2.0 && c.y == 0.0) ? 0.6 : 0.0;
    else a = (side < 2.5 && abs(c.y) == 1.0) || ((side == 3.0 || side == 4.0) && c.y == 0.0) ? 0.3 : 0.0;
  }
  if (a <= 0.0) discard; a *= uStrength * vNear; gl_FragColor = vec4(uColor * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
