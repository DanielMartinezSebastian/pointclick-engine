"use client";
// The light of the lighthouse as it turns: two beams that widen as they come round, and what a camera sees when one of them points at it. It is pixel art like the rest: six steps
// of light in the colours of a ramp, a pattern of 4 x 4 between one and the next, hard edges, and it moves at the pace of a drawing. One pass over a canvas of 320 x 180, without
// textures or noise: it costs less than a sprite sheet.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Mesh, PlaneGeometry, type MeshBasicMaterial, type Object3D, ShaderMaterial, Vector2 } from "three";
import { getPauseState, useSceneStore, useWorldStateStore } from "@pointclick-engine/engine-core";
import { LANTERN_ROOM, LENS } from "../../../demo-content/last-light";
import { onScreen } from "./screen";

/** Seconds per turn. Each beam points at the camera once a turn, slowly: it dazzles, it does not flash. */
const TURN = 13, ORDER = 15000, /** How long the lamp takes to reach its full light. */ WARM_UP = 1.6, /** Times a second that it moves. */ PACE = 12;

/** What is out at sea and gets the light as a beam goes by, and which way the beam goes when it is seen over it: across the picture, and towards
 * whoever looks. */
const LIT = [["scene-sprite:ship", 0.98, 0.2], ["scene-sprite:rocks", -0.98, 0.2], ["scene-sprite:rocks-small", -0.95, 0.31]] as const;
/** Few steps, as with everything that is drawn here. */
const STEPS = 6;

const FRAGMENT = /* glsl */ `
uniform vec2 uLens, uSize;
uniform float uAngle, uPower;

/** The order in which the pixels of a 4 x 4 cell light up, from 0 to 1: between two steps of light there is a pattern, not a third colour. */
float order(vec2 p) { vec2 c = mod(floor(p), 4.0), h = mod(c, 2.0), q = floor(c / 2.0); return (4.0 * (2.0 * abs(h.x - h.y) + h.y) + 2.0 * abs(q.x - q.y) + q.y + 0.5) / 16.0; }
/** What each step of light adds: cold and thin in the air, brass where it thickens, almost white at the heart. */
vec3 ramp(float n) {
  return n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.055, 0.085, 0.085) : n < 2.5 ? vec3(0.15, 0.17, 0.14) : n < 3.5 ? vec3(0.34, 0.31, 0.21) : n < 4.5 ? vec3(0.62, 0.54, 0.34) : vec3(1.0, 0.94, 0.74);
}

/** One beam: how much of it points across the picture (with its sign), and how much towards whoever looks. It is a wedge with a heart. */
float beam(vec2 d, float across, float towards) {
  float along = d.x * sign(across), reach = abs(across); if (along < 0.0) return 0.0;
  float wide = 3.0 + along * (0.05 + 0.30 * pow(1.0 - reach, 1.5)), off = abs(d.y - along * 0.03 * max(towards, 0.0)) / wide;
  float body = off < 0.34 ? 1.0 : off < 0.72 ? 0.62 : off < 1.15 ? 0.30 : 0.0, far = exp(-along / (70.0 + 330.0 * reach));
  // Light scatters forwards: the beam that comes is brighter than the one that goes.
  return body * far * (towards > 0.0 ? 0.72 + 0.4 * towards : 0.55 + 0.2 * towards) * smoothstep(0.0, 0.16, reach);
}

/** What a camera sees when a beam looks at it: discs of light, a star of thin rays, and a streak from side to side. Never a blur. */
float glare(vec2 p, float across, float towards) {
  float g = smoothstep(0.86, 0.995, towards); if (g <= 0.0) return 0.0;
  vec2 d = p - floor(uLens + vec2(across * 24.0, 0.0)); float r = length(d), light = r < 15.0 ? 1.2 : 0.95 * exp(-(r - 15.0) / 26.0), size = 34.0 + 62.0 * g;
  // Eight rays: four long ones, straight and on the diagonal, one pixel wide at the tip.
  vec2 e = abs(d), t = abs(vec2(d.x - d.y, d.x + d.y)) * 0.7071; float straight = min(e.x, e.y), diagonal = min(t.x, t.y);
  if (e.x > e.y && straight < 2.2 * (1.0 - r / (size * 1.5)) + 0.4 && r < size * 1.5) light = max(light, 0.95 - 0.55 * r / (size * 1.5)); if (e.y >= e.x && straight < 1.8 * (1.0 - r / size) + 0.4 && r < size) light = max(light, 0.85 - 0.55 * r / size); if (diagonal < 1.8 * (1.0 - r / size) + 0.3 && r < size) light = max(light, 0.75 - 0.5 * r / size);
  if (e.y < 0.9) light = max(light, 0.62 - 0.4 * e.x / 240.0);
  // And the whole picture pales a step, all at once.
  return max(light * g, g > 0.75 ? 0.2 : 0.0);
}
/** A reflection in the lens of the camera: a ring and every other pixel inside. */
vec3 ghost(vec2 p, vec2 at, float radius, vec3 tint) { float r = length(p - floor(at)); return r > radius ? vec3(0.0) : r > radius - 1.3 ? tint : mod(p.x - 0.5 + p.y - 0.5, 2.0) < 0.5 ? tint * 0.55 : vec3(0.0); }
vec3 ghosts(vec2 p, float across, float towards) {
  float g = step(0.95, towards); if (g <= 0.0) return vec3(0.0); vec2 source = uLens + vec2(across * 24.0, 0.0), line = vec2(uSize.x * 0.5, uSize.y * 0.62) - source;
  return ghost(p, source + line * 1.25, 13.0, vec3(0.10, 0.24, 0.20)) + ghost(p, source + line * 1.62, 5.0, vec3(0.18, 0.24, 0.32)) + ghost(p, source + line * 2.6, 8.0, vec3(0.24, 0.19, 0.30)) + ghost(p, source + line * 0.55, 5.0, vec3(0.34, 0.22, 0.12));
}

/** The glass itself: its rings catch the light where the lamp is turning. */
float prisms(vec2 d, float across) {
  if (length(d / vec2(40.0, 58.0)) > 0.95) return 0.0; float ring = step(0.0, cos(length(d * vec2(1.0, 0.86)) * 0.95)), spot = exp(-pow((d.x - across * 20.0) / 15.0, 2.0) - pow(d.y / 34.0, 2.0));
  return 0.10 + spot * (0.22 + 0.34 * ring) + (length(d - vec2(across * 14.0, 0.0)) < 6.5 ? 0.7 : 0.0);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y), d = p - uLens; float across = cos(uAngle), towards = sin(uAngle);
  float light = max(max(beam(d, across, towards), beam(d, -across, -towards)), max(max(prisms(d, across), prisms(d, -across) * 0.7), max(glare(p, across, towards), glare(p, -across, -towards))));
  // The floor and the low wall brighten where the beam that comes goes by.
  float side = towards > 0.0 ? across : -across, near = abs(towards); if (p.y > 118.0) light = max(light, 0.24 * near * exp(-pow((d.x - side * 170.0) / (46.0 + 60.0 * near), 2.0)) * smoothstep(112.0, 150.0, p.y));
  gl_FragColor = vec4(ramp(floor(min(light * uPower, 1.0) * 5.0 + order(p) * 0.92)) + (ghosts(p, across, towards) + ghosts(p, -across, -towards)) * uPower, 1.0);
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
      uniforms: { uLens: { value: new Vector2() }, uSize: { value: new Vector2(1, 1) }, uAngle: { value: 0 }, uPower: { value: 0 } },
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
    uniforms.uAngle!.value = still ? 0.12 : 0.25 + (Math.floor(t * PACE) / PACE / TURN) * Math.PI * 2; uniforms.uPower!.value = Math.min(1, t / WARM_UP) ** 2 * (still ? 0.75 : 1);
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
