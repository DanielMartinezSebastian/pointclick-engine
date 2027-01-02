import { ORDERED_DITHER } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { MARKS } from "./trail";

export const THINGS = 4;
export const VERTEX = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
/** Whole pixels, as big as they have to be. */
export const ENLARGE = /* glsl */ `
uniform sampler2D uPicture; uniform float uPixel; uniform vec2 uCells;
void main() { ivec2 at = ivec2(floor(gl_FragCoord.xy / uPixel)); gl_FragColor = texelFetch(uPicture, min(at, ivec2(uCells) - 1), 0); }`;

/**
 * The room and she come apart, each with its depth. What is broken is broken in the world: each pixel finds out which point of the room it is, in which slab of its surface, and whether that slab has
 * given in; if so, it shows what there is a little further along the surface. That is why the trail stays on its tiles when the view moves.
 */
export const COMPOSE = /* glsl */ `
precision highp float;
uniform sampler2D uRoom, uRoomDepth, uHer, uHerDepth;
uniform mat4 uToClip, uToWorld;
uniform vec2 uCells, uOrigin;
uniform vec4 uMarks[${MARKS}]; uniform int uCount;
uniform vec4 uNear[${THINGS}]; uniform vec3 uFar[${THINGS}]; uniform int uThings;
/** Her feet and her height, in cells; and how much of her is a stain. */
uniform vec3 uBody; uniform float uUnrest, uStage;
uniform float uTime, uWidth, uChunk, uForce, uLight, uLines; uniform bool uDither, uStill;
${ORDERED_DITHER}
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 placeOf(vec2 uv, float depth) { vec4 w = uToWorld * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
float bright(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Each thing holds what it has for a moment, and not all of them change at once. */
float turnOf(float id) { return uStill ? 0.0 : floor(uTime / mix(0.22, 0.75, hash(vec3(id, 3.0, 9.0))) + id * 7.3); }

/** How out of order a point of the room is. */
float unrest(vec3 p) {
  float found = 0.0, low = 1.0 - smoothstep(0.6, 3.4, p.y);
  if (low > 0.0) for (int i = 0; i < uCount; i++) { vec4 m = uMarks[i]; float wide = uWidth * mix(0.55, 1.5, m.w); found = max(found, m.z * (1.0 - smoothstep(wide * 0.45, wide, distance(p.xz, m.xy)))); }
  found *= low;
  for (int i = 0; i < uThings; i++) { vec3 a = uNear[i].xyz, b = uFar[i]; if (all(greaterThan(p, a)) && all(lessThan(p, b))) found = max(found, uNear[i].w); }
  return found;
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy), uv = (cell + 0.5) / uCells;
  float depth = texture2D(uRoomDepth, uv).r; vec3 place = placeOf(uv, depth);
  vec3 right = placeOf(uv + vec2(1.0 / uCells.x, 0.0), texture2D(uRoomDepth, uv + vec2(1.0 / uCells.x, 0.0)).r), above = placeOf(uv + vec2(0.0, 1.0 / uCells.y), texture2D(uRoomDepth, uv + vec2(0.0, 1.0 / uCells.y)).r);
  vec3 normal = normalize(cross(right - place, above - place) + 1e-6); vec3 look = abs(normal);
  bool isFloor = look.y > 0.6, aside = !isFloor && look.x > look.z;
  vec3 along = aside ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  float value = bright(texture2D(uRoom, uv).rgb);

  // From the big slabs to the splinters: the biggest one that has given in is the one that is seen, and the small ones break it further.
  vec3 from = place; float edge = 0.0, dark = 1.0, lit = 0.0;
  for (int k = 0; k < 3; k++) {
    float size = uChunk * (k == 0 ? 1.0 : k == 1 ? 0.45 : 0.17), id = float(k) * 17.0 + (isFloor ? 0.0 : aside ? 5.0 : 11.0);
    vec2 grain = isFloor ? vec2(2.3, 1.5) * size : vec2(1.9, 0.62) * size;
    vec2 at = isFloor ? from.xz : vec2(aside ? from.z : from.x, from.y);
    float row = floor(at.y / grain.y), wide = grain.x * mix(0.55, 1.7, hash(vec3(row, id, 1.0))), shift = hash(vec3(row, id, 2.0)) * wide, column = floor((at.x + shift) / wide);
    vec2 middle = vec2((column + 0.5) * wide - shift, (row + 0.5) * grain.y);
    vec3 centre = isFloor ? vec3(middle.x, 0.0, middle.y) : aside ? vec3(place.x, middle.y, middle.x) : vec3(middle.x, middle.y, place.z);
    float wrong = unrest(centre) * uForce; if (wrong <= 0.0) continue;
    float who = hash(vec3(row, column, id)), turn = turnOf(who * 50.0), luck = hash(vec3(row + turn * 3.0, column - turn, id + 4.0));
    if (luck > wrong * (k == 0 ? 0.62 : k == 1 ? 0.6 : 0.5)) continue;
    float way = hash(vec3(column, row, id + turn)) * 2.0 - 1.0;
    from += along * sign(way) * mix(0.25, 0.9, abs(way)) * wide;
    vec2 inside = vec2(fract((at.x + shift) / wide), fract(at.y / grain.y));
    if (k < 2) { edge = max(edge, step(1.0 - inside.y, isFloor ? 0.16 : 0.1) * step(0.35, who) * wrong); float tone = hash(vec3(row, column, id + 9.0)); if (tone > 0.66) { dark = 0.06; lit = 0.0; } else if (tone < 0.3) { dark = 1.0; lit = 0.16 * wrong; } }
  }
  if (from != place) { vec4 clip = uToClip * vec4(from, 1.0); vec2 there = clip.xy / clip.w * 0.5 + 0.5; value = bright(texture2D(uRoom, clamp(there, 0.001, 0.999)).rgb) * dark + lit + edge * 0.3; }

  // In the dark, the edges of things are still told apart.
  float reach = distance(place, right) + distance(place, above), flatness = reach / max(0.001, length(place - placeOf(uv, 0.0)) * 0.012);
  float line = !isFloor || reach > 1.2 ? uLines * smoothstep(2.0, 7.0, flatness) : 0.0;

  // She: cut in strips of several sizes, each one on its own.
  vec2 there = cell + 0.5; float height = (there.y - uBody.y) / uBody.z;
  if (uUnrest > 0.0 && height > -0.1 && height < 1.15) for (int k = 0; k < 3; k++) {
    float strips = min(k == 0 ? 5.0 : k == 1 ? 11.0 : 24.0, uBody.z / 3.0), t = (there.y - uBody.y) / uBody.z, row = floor(t * strips + 0.6 * sin(t * 9.0 + float(k) * 2.0)), id = float(k) * 29.0 + 101.0, turn = turnOf(row + id);
    if (hash(vec3(row, turn, id)) > uUnrest * (k == 0 ? 0.6 : k == 1 ? 0.5 : 0.28)) continue;
    float push = hash(vec3(turn, row, id + 1.0)) * 2.0 - 1.0, side = (hash(vec3(row, id, turn)) - 0.5) * 0.3;
    push = sign(push) * mix(0.05, k == 0 ? 0.17 : k == 1 ? 0.24 : 0.34, abs(push)) * uBody.z * min(1.3, 0.5 + uUnrest);
    float across = (there.x - push - uBody.x) / uBody.z; if (abs(across - side) < (k == 0 ? 0.3 : k == 1 ? 0.2 : 0.14)) there.x -= push;
  }
  bool isShe = false; vec2 hers = there / uCells; vec4 her = texture2D(uHer, hers);
  if (her.a > 0.5 && texture2D(uHerDepth, hers).r <= depth + 0.0002) {
    vec2 one = 1.0 / uCells; float around = min(min(texture2D(uHer, hers + vec2(one.x, 0.0)).a, texture2D(uHer, hers - vec2(one.x, 0.0)).a), texture2D(uHer, hers + vec2(0.0, one.y)).a);
    float t = (there.y - uBody.y) / uBody.z, across = (there.x - uBody.x) / uBody.z, strip = floor(t * 15.0);
    bool rim = around < 0.5, seen = uStage > 1.5 || (uStage > 0.5 && across + (hash(vec3(strip, 5.0, 2.0)) - 0.5) * 0.14 > 0.0);
    isShe = true; value = seen ? bright(her.rgb) : 0.0;
    if (rim && (uStage > 1.5 || hash(vec3(strip, turnOf(strip), 8.0)) > 0.18)) value = max(value, uStage > 1.5 ? 0.3 : 0.62);
  }

  // What is hardly lit is black, whole: only from there on does the pattern begin.
  value = 1.0 - exp(-value * uLight * 2.2); value = pow(clamp((value - 0.045) / 0.955, 0.0, 1.0), 0.8); if (!isShe) value = max(value, line * 0.4);
  if (!uDither) { gl_FragColor = vec4(vec3(mix(0.035, 0.95, value)), 1.0); return; }
  // Four tones. The pattern is fixed to the room too: it does not swim when the view moves.
  float steps = value * 3.0, tone = min(3.0, floor(steps) + step(coarsely(cell + uOrigin + 4096.0), fract(steps)));
  gl_FragColor = vec4(vec3(tone < 0.5 ? 0.035 : tone < 1.5 ? 0.333 : tone < 2.5 ? 0.667 : 0.949), 1.0);
}`;
