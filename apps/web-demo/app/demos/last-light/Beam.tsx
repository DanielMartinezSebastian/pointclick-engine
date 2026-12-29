"use client";
// The light of the lighthouse as it turns: two beams with body, that thin out in the damp air and widen as they come round, and what a camera sees when one of them points at
// it: the glare, its rays, the streak across the picture and the reflections inside the lens. It is worked out for each pixel of the game, on a canvas of 320 x 180.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Mesh, PlaneGeometry, type MeshBasicMaterial, type Object3D, ShaderMaterial, Vector2 } from "three";
import { getPauseState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { LANTERN_ROOM, LENS } from "../../../demo-content/last-light";
import { onScreen } from "./screen";

/** Seconds per turn. Each beam points at the camera once a turn, slowly: it dazzles, it does not flash. */
const TURN = 13, ORDER = 15000, /** How long the lamp takes to reach its full light. */ WARM_UP = 1.6;

/** What is out at sea and gets the light as a beam goes by, and which way the beam goes when it is seen over it: across the picture, and towards
 * whoever looks. */
const LIT = [["scene-sprite:ship", 0.98, 0.2], ["scene-sprite:rocks", -0.98, 0.2], ["scene-sprite:rocks-small", -0.95, 0.31]] as const;
/** Few steps, as with everything that is drawn here. */
const STEPS = 6;

const FRAGMENT = /* glsl */ `
uniform vec2 uLens, uSize;
uniform float uAngle, uTime, uPower;
const vec3 WARM = vec3(1.0, 0.90, 0.68), WHITE = vec3(1.0, 0.97, 0.90);
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float haze(vec2 p) { return noise(p) * 0.6 + noise(p * 2.3 + 7.0) * 0.4; }

/** One beam: how much of it points across the picture (with its sign), and how much towards whoever looks. */
vec3 beam(vec2 d, float across, float towards) {
  float along = d.x * sign(across), reach = abs(across);
  if (along < 0.0) return vec3(0.0);
  float wide = 4.0 + along * (0.045 + 0.30 * pow(1.0 - reach, 1.5)), off = (d.y - along * 0.03 * max(towards, 0.0)) / wide;
  // A bright heart in a soft body, that fades away sooner the more it is seen from the front.
  float body = exp(-off * off * 1.6), heart = exp(-off * off * 14.0), far = exp(-along / (60.0 + 330.0 * reach));
  float air = 0.62 + 0.76 * haze(vec2(d.x * 0.035 - uTime * 0.10, d.y * 0.07 + uTime * 0.03));
  // Light scatters forwards: the beam that comes is brighter than the one that goes.
  float seen = towards > 0.0 ? 0.55 + 0.55 * towards : 0.42 + 0.16 * towards;
  return (WARM * body * 0.50 + WHITE * heart * 0.42) * far * air * seen * smoothstep(0.0, 0.16, reach);
}

/** A reflection inside the lens of the camera: a soft disc with a brighter edge. */
vec3 ghost(vec2 p, vec2 at, float radius, vec3 tint) {
  float r = length(p - at) / radius;
  return tint * (smoothstep(1.0, 0.82, r) * 0.45 + smoothstep(0.16, 0.0, abs(r - 0.88)) * 0.55);
}

vec3 glare(vec2 p, float across, float towards) {
  // Only when it is almost straight ahead, and right on the lamp: it does not travel across the room before it dazzles.
  float g = smoothstep(0.86, 0.995, towards); if (g <= 0.0) return vec3(0.0);
  vec2 source = uLens + vec2(across * 24.0, 0.0), d = p - source, middle = vec2(uSize.x * 0.5, uSize.y * 0.62); float r = length(d), a = atan(d.y, d.x);
  vec3 c = WHITE * (exp(-r / 7.0) * 1.5 + exp(-r / 22.0) * 0.55) + WARM * exp(-r / 85.0) * 0.26;
  // The rays of the diaphragm, uneven, and the long streak of a film camera.
  float ray = pow(abs(cos(a * 3.0 + 0.35)), 60.0) * 0.8 + pow(abs(cos(a * 7.0 + 1.1)), 90.0) * 0.35;
  c += WARM * ray * exp(-r / 48.0) * smoothstep(3.0, 12.0, r);
  c += vec3(0.62, 0.80, 1.0) * exp(-abs(d.y) / 1.1) * exp(-abs(d.x) / 120.0) * 0.62;
  // A ring with the colours apart, as in a wet glass.
  c += vec3(smoothstep(5.0, 0.0, abs(r - 74.0)), smoothstep(5.0, 0.0, abs(r - 71.0)), smoothstep(5.0, 0.0, abs(r - 68.0))) * 0.10;
  // The reflections go in line with the middle of the picture, on the other side of the light.
  vec2 line = middle - source;
  c += ghost(p, source + line * 0.55, 6.0, vec3(1.0, 0.72, 0.40)) * 0.24 + ghost(p, source + line * 1.25, 15.0, vec3(0.42, 0.86, 0.72)) * 0.13;
  c += ghost(p, source + line * 1.62, 5.0, vec3(0.55, 0.70, 1.0)) * 0.30 + ghost(p, source + line * 2.15, 24.0, vec3(0.95, 0.55, 0.42)) * 0.10 + ghost(p, source + line * 2.6, 9.0, vec3(0.70, 0.60, 1.0)) * 0.18;
  // And everything pales for a moment.
  return c * g + WARM * 0.13 * g * g;
}

/** The glass itself: its rings catch the light where the lamp is turning. */
vec3 prisms(vec2 d, float across, float towards) {
  float inside = smoothstep(1.0, 0.90, length(d / vec2(40.0, 58.0))); if (inside <= 0.0) return vec3(0.0);
  float rings = 0.55 + 0.45 * cos(length(d * vec2(1.0, 0.86)) * 0.95), spot = exp(-pow((d.x - across * 20.0) / 13.0, 2.0) - pow(d.y / 34.0, 2.0));
  return WARM * inside * (0.10 + rings * spot * (0.36 + 0.10 * max(towards, 0.0)) + exp(-length(d - vec2(across * 14.0, 0.0)) / 6.0) * 0.6);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), d = p - uLens; float across = cos(uAngle), towards = sin(uAngle);
  vec3 c = beam(d, across, towards) + beam(d, -across, -towards) + prisms(d, across, towards) + prisms(d, -across, -towards) * 0.7 + glare(p, across, towards) + glare(p, -across, -towards);
  // The floor and the low wall brighten where the beam that comes goes by.
  float side = towards > 0.0 ? across : -across, near = abs(towards), pool = exp(-pow((d.x - side * 170.0) / (46.0 + 60.0 * near), 2.0)) * smoothstep(118.0, 150.0, p.y);
  gl_FragColor = vec4(min(c + WARM * pool * near * 0.16, vec3(1.0)) * uPower, 1.0);
}`;

export function Beam({ still }: { /** For whoever prefers less movement, it does not turn or dazzle. */ still: boolean }) {
  const seen = useSceneStore((s) => s.sceneId === LANTERN_ROOM), lit = useWorldStateStore((s) => Boolean(s.flags.lens));
  return seen && lit ? <Light still={still} /> : null;
}

function Light({ still }: { still: boolean }) {
  const mesh = useRef<Mesh>(null), time = useRef(0);
  const { geometry, material } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2),
    material: new ShaderMaterial({
      uniforms: { uLens: { value: new Vector2() }, uSize: { value: new Vector2(1, 1) }, uAngle: { value: 0 }, uTime: { value: 0 }, uPower: { value: 0 } },
      vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: FRAGMENT, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false,
    }),
  }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  const lit = useRef(new Map<string, Object3D>());
  useEffect(() => { const all = lit.current; return () => { for (const one of all.values()) ((one as Mesh).material as MeshBasicMaterial).color.set(1, 1, 1); all.clear(); }; }, []);
  useFrame(({ gl, scene }, delta) => {
    if (!getPauseState().paused) time.current += Math.min(delta, 0.1);
    const { uniforms } = mesh.current!.material as ShaderMaterial, t = time.current;
    gl.getDrawingBufferSize(uniforms.uSize!.value); uniforms.uLens!.value.set(...onScreen(LENS));
    // It starts across the picture, and comes round.
    uniforms.uAngle!.value = still ? 0.12 : 0.25 + (t / TURN) * Math.PI * 2; uniforms.uTime!.value = still ? 0 : t; uniforms.uPower!.value = Math.min(1, t / WARM_UP) ** 2 * (still ? 0.75 : 1);
    const angle = uniforms.uAngle!.value as number;
    for (const [name, across, towards] of LIT) {
      let one = lit.current.get(name); if (!one?.parent) { one = scene.getObjectByName(name); if (!one) continue; lit.current.set(name, one); }
      // Two beams, one on each side: whichever points closer to it.
      const facing = Math.abs(Math.cos(angle) * across + Math.sin(angle) * towards), near = Math.min(1, Math.max(0, (facing - 0.66) / 0.3)), sign = still ? 0 : Math.round(near * near * (3 - 2 * near) * STEPS) / STEPS * (uniforms.uPower!.value as number);
      ((one as Mesh).material as MeshBasicMaterial).color.setRGB(1 + sign * 1.9, 1 + sign * 1.6, 1 + sign);
    }
  });
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={ORDER} frustumCulled={false} raycast={() => null} />;
}
