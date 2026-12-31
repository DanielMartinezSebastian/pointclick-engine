"use client";
// The light over the night that is seen from the window: the moon, on what looks at it and in a path over the water, and the beam of the lighthouse, that comes from behind whoever looks and
// runs over the horizon. Pixel by pixel, like that of the lamp (`Beam`), with the relief of each rock: they are dark against the sky, with a thread of moon on their edge, and only their cracks
// and corners come out when the beam or lightning gets to them.
import { useEffect, useMemo, useRef } from "react";
import { NearestFilter, TextureLoader, type IUniform, Vector2, Vector3, Vector4 } from "three";
import { getPauseState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { lightningGlow } from "@pointclick-engine/engine-core/advanced";
import { getLivingTime, getStudioOverrides, lightPasses, ORDERED_DITHER, PicturePass } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { BOLTS, LOOKOUT, VIEW } from "../../../demo-content/last-light";
import { ROOT } from "../../../demo-content/last-light/robot";
import { onScreen } from "./screen";

/** Seconds per turn, and times a second that it moves. After the scenery, and in the air before what is closest. */
const TURN = 14, PACE = 12, ON_THINGS = -99, IN_THE_AIR = 9000;

const SHARED = /* glsl */ `
uniform vec2 uSize, uMoon;
/** Where the beam gets to on the horizon, and how much of it there is. */
uniform vec3 uHead;
uniform float uTime;
${ORDERED_DITHER}
/** Light is broken in strokes by the water. */
float stroke(vec2 p) { return sin(p.x / 5.0 + p.y * 2.3 + uTime * 1.7) * sin(p.y * 1.1 - p.x / 17.0 - uTime * 0.9); }
`;
/** Which rock is seen at each pixel, and which way it looks. */
const ROCKS = /* glsl */ `
uniform sampler2D ${VIEW.stones.map((_, i) => `uRock${i}`).join(", ")};
uniform vec4 ${VIEW.stones.map((_, i) => `uRockAt${i}`).join(", ")};
vec4 rock(sampler2D map, vec4 at, vec2 p) { vec2 uv = (p - at.xy) / at.zw; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0); vec4 t = texture2D(map, vec2(uv.x, 1.0 - uv.y)); return t.a > 0.5 ? vec4(normalize(t.xyz * 2.0 - 1.0), 1.0) : vec4(0.0); }
/** From near to far, the first one that is there: n, how it looks; wide, how wide the beam is there; crack, how sharply it turns at this pixel; rim, whether the sky is next to it on the side of the moon. */
bool stone(vec2 p, vec2 moon, out vec3 n, out float wide, out float crack, out float rim) {
  ${VIEW.stones.map(({ wide }, i) => `{ vec4 r = rock(uRock${i}, uRockAt${i}, p); if (r.a > 0.5) {
    vec4 a = rock(uRock${i}, uRockAt${i}, p + vec2(1.0, 0.0)), b = rock(uRock${i}, uRockAt${i}, p + vec2(0.0, 1.0)), c = rock(uRock${i}, uRockAt${i}, p + moon * 1.5);
    n = r.xyz; wide = ${wide.toFixed(1)}; crack = smoothstep(0.35, 1.15, a.a * length(a.xyz - n) + b.a * length(b.xyz - n)); rim = 1.0 - c.a; return true; } }`).join("\n  ")}
  return false;
}
`;
/** What is seen of them. It is added, because in the dark they have no colour of their own to be lit. */
const EDGES = /* glsl */ `
${SHARED}
${ROCKS}
/** How much lightning there is. */
uniform float uBolt;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), moon = normalize(uMoon - p); vec3 n; float wide, crack, rim;
  if (!stone(p, moon, n, wide, crack, rim)) discard;
  // Against the light: a thread on the edge that the moon looks at, that fades with the distance.
  float cold = rim * (0.36 + 0.44 * exp(-length(uMoon - p) / 110.0));
  float off = (p.x - uHead.x) / wide, beam = exp(-off * off) * uHead.z, faces = pow(max(0.0, dot(n, normalize(vec3((uSize.x * 0.5 - p.x) / 420.0, 0.5, 0.8)))), 3.0);
  float seen = max(0.0, crack - 0.12) * 0.58 + faces * 0.1, warm = beam * seen; cold += uBolt * (max(0.0, crack - 0.12) * 0.5 + rim * 0.4);
  vec2 levels = floor(min(vec2(cold, warm), 1.0) * 5.0 + coarsely(p) * 0.92) / 5.0;
  gl_FragColor = vec4(vec3(0.3, 0.5, 0.62) * levels.x + vec3(0.56, 0.46, 0.29) * levels.y, 1.0);
}`;
const THINGS = /* glsl */ `
${SHARED}
${ROCKS}
uniform vec2 uSea;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); vec3 n; float wide, crack, rim, cold = 0.0, warm = 0.0;
  if (p.y > uSea.y + 1.0 && !stone(p, vec2(0.0), n, wide, crack, rim)) {
    float down = (p.y - uSea.y) / 129.0, s = stroke(p), path = (p.x - uMoon.x) / (6.0 + 74.0 * down);
    cold = exp(-path * path) * smoothstep(-0.1, 0.75, s) * (1.0 - 0.6 * down) * 0.85;
    float off = (p.x - mix(uHead.x, uSize.x * 0.5, down * 0.8)) / (16.0 + 90.0 * down); warm = exp(-off * off) * exp(-down * 4.2) * (0.55 + 0.45 * s) * 1.1 * uHead.z;
  }
  vec2 levels = floor(min(vec2(cold, warm), 1.0) * 4.0 + coarsely(p) * 0.92) / 4.0;
  gl_FragColor = vec4(min(vec3(0.62, 0.86, 1.0) * levels.x + vec3(1.0, 0.86, 0.56) * levels.y, 1.0), 1.0);
}`;
const AIR = /* glsl */ `
${SHARED}
/** The lamp, above and behind whoever looks. */
uniform vec2 uLamp;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), way = uHead.xy - uLamp, d = p - uLamp; float far = clamp(dot(d, way) / dot(way, way), 0.0, 1.0), off = length(d - way * far);
  // It is wide close by and a thread out there, where there is more air to be lit.
  float wide = mix(74.0, 6.0, pow(far, 0.6)), light = exp(-pow(off / wide, 2.0)) * (0.16 + 0.62 * far * far) * uHead.z;
  float n = floor(min(light, 1.0) * 5.0 + coarsely(p) * 0.92); vec3 lit = n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.05, 0.075, 0.075) : n < 2.5 ? vec3(0.13, 0.15, 0.125) : n < 3.5 ? vec3(0.3, 0.28, 0.19) : vec3(0.52, 0.46, 0.3);
  gl_FragColor = vec4(lit, 1.0);
}`;
const relief = (name: string): IUniform => ({ value: new TextureLoader().load(`${ROOT}/${name}-normal.png`, (t) => { t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }) });

export function LookoutLight({ still }: { still: boolean }) {
  const seen = useSceneStore((s) => s.sceneId === LOOKOUT), lit = useWorldStateStore((s) => Boolean(s.flags.lens));
  return seen ? <Light still={still} lit={lit} /> : null;
}

function Light({ still, lit }: { still: boolean; lit: boolean }) {
  const time = useRef(0);
  const { shared, things, stones, air } = useMemo(() => {
    const uniforms: Record<string, IUniform> = {
      uSize: { value: new Vector2(1, 1) }, uMoon: { value: new Vector2() }, uHead: { value: new Vector3() }, uTime: { value: 0 }, uBolt: { value: 0 }, uSea: { value: new Vector2() }, uLamp: { value: new Vector2() },
      ...Object.fromEntries(VIEW.stones.flatMap(({ name }, i): [string, IUniform][] => [[`uRock${i}`, relief(name)], [`uRockAt${i}`, { value: new Vector4() }]])),
    };
    return { shared: uniforms, stones: [lightPasses(uniforms, EDGES)[1]], things: [lightPasses(uniforms, THINGS)[0], lightPasses(uniforms, THINGS)[0]], air: [lightPasses(uniforms, AIR)[1]] };
  }, []);
  useEffect(() => () => { for (const { value } of Object.values(shared)) if (value?.isTexture) value.dispose(); }, [shared]);
  return <>
    <PicturePass materials={things} renderOrder={ON_THINGS} onFrame={(u, _, delta) => {
      if (!getPauseState().paused && getStudioOverrides().time) time.current += Math.min(delta, 0.1);
      const t = Math.floor(time.current * PACE) / PACE, angle = still ? 0.35 : (t / TURN) * Math.PI * 2 - 1.1, ahead = Math.cos(angle), middle = VIEW.size[0] / 2;
      u.uBolt!.value = still ? 0 : Math.min(1, lightningGlow(getLivingTime(), BOLTS.intervalSec, BOLTS.seed, 0.3, 1.1));
      u.uTime!.value = still ? 0 : Math.floor(t * 4) / 4;
      (u.uMoon!.value as Vector2).set(...onScreen(VIEW.moon, -0.94)); (u.uSea!.value as Vector2).set(...onScreen([0, VIEW.horizon], -0.7)); (u.uLamp!.value as Vector2).set(...onScreen([middle, -70], 0));
      // Out of the picture it goes on turning; behind us, there is nothing of it to be seen.
      const x = middle + 300 * Math.tan(Math.max(-1.45, Math.min(1.45, Math.atan2(Math.sin(angle), Math.max(0.05, ahead)))));
      (u.uHead!.value as Vector3).set(...onScreen([x, VIEW.horizon - 5], -0.8), lit ? Math.min(1, Math.max(0, ahead * 4)) : 0);
      VIEW.stones.forEach(({ at, size, depth }, i) => (u[`uRockAt${i}`]!.value as Vector4).set(...onScreen(at, depth), ...size));
    }} />
    <PicturePass materials={stones} renderOrder={ON_THINGS + 0.5} />
    <PicturePass materials={air} renderOrder={IN_THE_AIR} />
  </>;
}
