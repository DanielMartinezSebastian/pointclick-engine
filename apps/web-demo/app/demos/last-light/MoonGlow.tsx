"use client";
// The moon as something that shines: its disc, brighter than any other thing in the night, and the damp air around it. It is painted right after the sky, so whatever is closer goes
// before its light: the clouds that cross it, the rocks, the frame of a window. In flat steps, with a pattern between one and the next, inside the disc too.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { useSceneStore } from "@pointclick-engine/engine-core";
import { spriteRenderOrder } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { MOON_DEPTH, MOON_PLACES } from "../../../demo-content/last-light";
import { onScreen } from "./screen";
import { ORDERED } from "./ordered";

const FRAGMENT = /* glsl */ `
uniform vec2 uSize, uMoon;
uniform float uRadius;
${ORDERED}
/** A soft stain, from 0 to 1. */
float stain(vec2 d, vec2 at, float size) { return smoothstep(size, size * 0.3, length(d - at)); }
void main() {
  vec2 p = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y)) + 0.5, d = p - uMoon; float far = length(d);
  if (far < uRadius) {
    // Fullest above and to the left, thinner towards its edge, and with its seas. The same white in every room.
    d *= 27.4 / uRadius; float full = 4.6 - 1.8 * smoothstep(8.0, 34.0, length(d + vec2(6.0, 7.0))) - 1.5 * max(max(stain(d, vec2(-9.0, -5.0), 9.0), stain(d, vec2(8.0, 3.0), 11.0)), max(stain(d, vec2(-4.0, 13.0), 7.0), stain(d, vec2(13.0, -12.0), 6.0)));
    gl_FragColor = vec4(min(vec3(1.0), vec3(0.690, 0.700, 0.640) + vec3(0.066, 0.064, 0.062) * floor(max(full, 0.0) + finely(p) * 0.98)), 1.0); return;
  }
  // Its light in the air, that adds to whatever is there: many thin steps, close together, that end in a few loose points.
  float left = max(0.0, 1.0 - (far - uRadius) / 104.0), n = floor(9.0 * pow(left, 2.6) + finely(p) * 0.99) / 9.0;
  gl_FragColor = vec4(mix(vec3(0.115, 0.215, 0.260), vec3(0.330, 0.385, 0.350), n) * n, 0.0);
}`;

export function MoonGlow() { const room = useSceneStore((s) => s.sceneId), place = MOON_PLACES[room]; return place ? <Glow key={room} {...place} /> : null; }

function Glow({ at, radius }: { at: readonly [number, number]; radius: number }) {
  const mesh = useRef<Mesh>(null), planes = useSceneStore((s) => s.scene.planes), /** Right after the stars, that are as far. */ order = spriteRenderOrder({ id: "moon-glow", depth: MOON_DEPTH }, 1, planes);
  const { geometry, material } = useMemo(() => ({
    geometry: new PlaneGeometry(2, 2),
    material: new ShaderMaterial({ uniforms: { uSize: { value: new Vector2(1, 1) }, uMoon: { value: new Vector2() }, uRadius: { value: radius } }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: FRAGMENT, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false }),
  }), [radius]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ gl }) => {
    const { uniforms } = mesh.current!.material as ShaderMaterial, [x, y] = onScreen(at, MOON_DEPTH); gl.getDrawingBufferSize(uniforms.uSize!.value);
    // The middle of the disc falls where it did in the painting.
    (uniforms.uMoon!.value as Vector2).set(Math.round(x) + 0.5, Math.round(y) + 1);
  });
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={order} frustumCulled={false} raycast={() => null} />;
}
