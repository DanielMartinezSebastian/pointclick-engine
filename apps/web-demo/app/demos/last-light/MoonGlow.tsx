"use client";
// The moon as something that shines: its disc, brighter than any other thing in the night, and the damp air around it. It is painted right after the sky, so whatever is closer goes
// before its light: the clouds that cross it, the rocks, the frame of a window. In flat steps, with a pattern between one and the next, inside the disc too.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { spriteRenderOrder } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { MOON_DEPTH, MOON_PLACES } from "../../../demo-content/last-light";
import { onScreen } from "./screen";
import { ORDERED } from "./ordered";

const FRAGMENT = /* glsl */ `
uniform vec2 uSize, uMoon;
${ORDERED}
/** A soft stain, from 0 to 1. */
float stain(vec2 d, vec2 at, float size) { return smoothstep(size, size * 0.3, length(d - at)); }
void main() {
  vec2 p = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y)) + 0.5, d = p - uMoon; float far = length(d); vec3 light;
  if (far < 27.6) {
    // Fullest above and to the left, thinner towards its edge, and with its seas.
    float full = 3.7 - 1.7 * smoothstep(8.0, 34.0, length(d + vec2(6.0, 7.0))) - 1.3 * max(max(stain(d, vec2(-9.0, -5.0), 9.0), stain(d, vec2(8.0, 3.0), 11.0)), max(stain(d, vec2(-4.0, 13.0), 7.0), stain(d, vec2(13.0, -12.0), 6.0)));
    light = vec3(0.090, 0.088, 0.074) * floor(max(full, 0.0) + ordered(p) * 0.96);
  } else {
    // Its light in the air: close to it almost its own colour, and then that of the night.
    float n = floor(3.3 * exp(-(far - 27.6) / 21.0) + ordered(p) * 0.96);
    light = n < 0.5 ? vec3(0.0) : n < 1.5 ? vec3(0.045, 0.080, 0.100) : n < 2.5 ? vec3(0.105, 0.160, 0.180) : n < 3.5 ? vec3(0.200, 0.260, 0.255) : vec3(0.320, 0.370, 0.330);
  }
  // The edge of the painted disc is half sky: here it gets what it lacks.
  if (far >= 26.4 && far < 28.2) light = max(light, vec3(0.250, 0.290, 0.260));
  gl_FragColor = vec4(light, 1.0);
}`;

export function MoonGlow() { const room = useSceneStore((s) => s.sceneId), at = MOON_PLACES[room]; return at ? <Glow key={room} at={at} /> : null; }

function Glow({ at }: { at: readonly [number, number] }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), order = spriteRenderOrder({ id: "moon-glow", depth: MOON_DEPTH }, 0, planes);
  const { geometry, material } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2),
    material: new ShaderMaterial({ uniforms: { uSize: { value: new Vector2(1, 1) }, uMoon: { value: new Vector2() } }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: FRAGMENT, transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }),
  }), []);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ gl }) => {
    const { uniforms } = mesh.current!.material as ShaderMaterial, [x, y] = onScreen(at, MOON_DEPTH); gl.getDrawingBufferSize(uniforms.uSize!.value);
    // The middle of the disc, in the picture of the sky.
    (uniforms.uMoon!.value as Vector2).set(Math.round(x) + 0.5, Math.round(y) + 1);
  });
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={order} frustumCulled={false} raycast={() => null} />;
}
