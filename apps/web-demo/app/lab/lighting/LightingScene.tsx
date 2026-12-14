"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import {
  Mesh, MeshBasicMaterial, NearestFilter, ShaderMaterial,
  SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4,
} from "three";
import { evaluateLight, parseHexColor, type NpcFacing } from "@pointclick-engine/engine-core";
import {
  AMBIENT_COLOR, clampPosition, DARK_TINT, INITIAL_POSE, lightsForPose,
  type LightingSettings, type Pose,
} from "./lightingModel";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Misma caída y cono que lightContribution/evaluateLight del core; aquí se evalúan
// sobre el plano de imagen. Sin profundidad, oclusión ni normales estimadas.
const fragmentShader = `
  uniform sampler2D lit;
  uniform float ambient;
  uniform vec3 ambientColor;
  uniform vec3 darkTint;
  uniform bool original;
  uniform int count;
  uniform vec2 positions[2];
  uniform vec2 directions[2];
  uniform vec3 colors[2];
  uniform vec4 params[2]; // intensidad, radio, semiángulo (0 = puntual), suavidad
  varying vec2 vUv;
  void main() {
    vec3 pixel = texture2D(lit, vUv).rgb;
    vec2 p = (vUv - 0.5) * vec2(16.0, 9.0);
    float total = ambient;
    vec3 sum = ambientColor * ambient;
    for (int i = 0; i < 2; i++) {
      if (i >= count) break;
      vec2 delta = p - positions[i];
      float d = length(delta);
      float t = clamp(1.0 - d / params[i].y, 0.0, 1.0);
      float falloff = t * t * (3.0 - 2.0 * t);
      float cone = 1.0;
      float halfAngle = params[i].z;
      if (halfAngle > 0.0 && d > 0.00001) {
        float theta = acos(clamp(dot(normalize(delta), directions[i]), -1.0, 1.0));
        float inner = halfAngle * (1.0 - params[i].w);
        float c = clamp((halfAngle - theta) / max(halfAngle - inner, 0.00001), 0.0, 1.0);
        cone = params[i].w == 0.0 ? step(theta, halfAngle) : c * c * (3.0 - 2.0 * c);
      }
      float amount = params[i].x * falloff * cone;
      total += amount;
      sum += colors[i] * amount;
    }
    vec3 tint = total > 0.0 ? sum / total : ambientColor;
    gl_FragColor = vec4(original ? pixel : mix(pixel * darkTint, pixel * tint, clamp(total, 0.0, 1.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const spritePaths: Record<NpcFacing, string> = {
  north: "/assets/sprites/david/david-walk-north_0001.png",
  south: "/assets/sprites/david/david-walk-south_0003.png",
  east: "/assets/sprites/david/david-walk-west_0001.png",
  west: "/assets/sprites/david/david-walk-west_0001.png",
};

export type Telemetry = Pose & { fps: number };

export default function LightingScene({ background, settings, keys, direction, directionVersion, reset, onTelemetry, onReady }: {
  background: string;
  settings: LightingSettings;
  keys: RefObject<Set<string>>;
  direction: NpcFacing;
  directionVersion: number;
  reset: number;
  onTelemetry: (value: Telemetry) => void;
  onReady: (background: string) => void;
}) {
  const size = useThree((state) => state.size);
  const loaded = useLoader(TextureLoader, [
    `/assets/adventure/background/bg-${background}.jpg`,
    ...Object.values(spritePaths),
  ]);
  // Clones propios: useLoader comparte sus texturas en caché con otros consumidores.
  const textures = useMemo(() => loaded.map((source, i) => {
    const texture = source.clone();
    texture.colorSpace = SRGBColorSpace;
    if (i > 0) texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    return texture;
  }), [loaded]);
  useLayoutEffect(() => () => textures.forEach((texture) => texture.dispose()), [textures]);
  useLayoutEffect(() => { onReady(background); }, [background, onReady]);

  const pose = useRef<Pose>({ ...INITIAL_POSE });
  const target = useRef<{ x: number; y: number } | null>(null);
  const material = useRef<ShaderMaterial>(null);
  const sprite = useRef<Mesh>(null);
  const spriteMaterial = useRef<MeshBasicMaterial>(null);
  const meter = useRef({ elapsed: 0, frames: 0 });
  useLayoutEffect(() => { pose.current.facing = direction; target.current = null; }, [direction, directionVersion]);
  useLayoutEffect(() => {
    pose.current = { ...INITIAL_POSE };
    target.current = null;
    keys.current.clear();
  }, [reset, keys]);

  const uniforms = useMemo(() => ({
    lit: { value: textures[0] }, ambient: { value: 0 },
    ambientColor: { value: new Vector3(...parseHexColor(AMBIENT_COLOR)!) },
    darkTint: { value: new Vector3(...DARK_TINT) }, original: { value: false },
    count: { value: 0 },
    positions: { value: [new Vector2(), new Vector2()] },
    directions: { value: [new Vector2(), new Vector2()] },
    colors: { value: [new Vector3(), new Vector3()] },
    params: { value: [new Vector4(), new Vector4()] },
  }), [textures]);

  useFrame((_, delta) => {
    const held = keys.current;
    const p = pose.current;
    let dx = Number(held.has("d") || held.has("ArrowRight")) - Number(held.has("a") || held.has("ArrowLeft"));
    let dy = Number(held.has("w") || held.has("ArrowUp")) - Number(held.has("s") || held.has("ArrowDown"));
    if (dx || dy) target.current = null;
    else if (target.current) {
      dx = target.current.x - p.x;
      dy = target.current.y - p.y;
      if (Math.hypot(dx, dy) < 0.06) { target.current = null; dx = 0; dy = 0; }
    }
    const length = Math.hypot(dx, dy);
    if (length > 0) {
      p.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "east" : "west") : (dy > 0 ? "north" : "south");
      const step = Math.min(3 * Math.min(delta, 0.05), target.current ? length : Infinity);
      Object.assign(p, clampPosition(p.x + dx / length * step, p.y + dy / length * step));
    }
    const lights = lightsForPose(settings, p);
    const u = material.current?.uniforms;
    if (u) {
      u.ambient.value = settings.ambient;
      u.original.value = settings.original;
      u.count.value = lights.length;
      lights.forEach((light, i) => {
        u.positions.value[i].set(light.position[0], -light.position[2]);
        u.directions.value[i].set(light.direction?.[0] ?? 1, -(light.direction?.[2] ?? 0));
        u.colors.value[i].set(...parseHexColor(light.color)!);
        u.params.value[i].set(light.intensity, light.radius, light.kind === "spot" ? light.angle! / 2 : 0, light.softness ?? 0);
      });
    }
    if (sprite.current && spriteMaterial.current) {
      sprite.current.position.set(p.x, p.y + 0.85, 0.1);
      // Los frames oeste del pack miran a la derecha (como en DAVID.clips).
      sprite.current.scale.x = p.facing === "west" ? -1 : 1;
      const frame = ["north", "south", "east", "west"].indexOf(p.facing) + 1;
      spriteMaterial.current.map = textures[frame];
      const sample = evaluateLight(lights, [p.x, 0, -p.y], { color: AMBIENT_COLOR, intensity: settings.ambient });
      const tint = sample.color.map((c, i) => DARK_TINT[i] * (1 - sample.intensity) + c * sample.intensity);
      if (settings.original) spriteMaterial.current.color.setRGB(1, 1, 1);
      else spriteMaterial.current.color.setRGB(tint[0], tint[1], tint[2]);
    }
    meter.current.elapsed += delta;
    meter.current.frames++;
    if (meter.current.elapsed >= 0.35) {
      onTelemetry({ ...p, fps: Math.round(meter.current.frames / meter.current.elapsed) });
      meter.current = { elapsed: 0, frames: 0 };
    }
  });

  return <>
    <OrthographicCamera makeDefault position={[0, 0, 10]} zoom={size.width / 16} near={0.1} far={20} />
    <mesh onPointerDown={(event) => {
      event.stopPropagation();
      target.current = clampPosition(event.point.x, event.point.y);
    }}>
      <planeGeometry args={[16, 9]} />
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} toneMapped={false} />
    </mesh>
    <mesh ref={sprite} raycast={() => {}}>
      <planeGeometry args={[0.81, 1.7]} />
      <meshBasicMaterial ref={spriteMaterial} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  </>;
}
