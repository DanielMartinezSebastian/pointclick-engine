import { Color, DataTexture, Matrix3, Matrix4, MeshBasicMaterial, NoColorSpace, Vector2, Vector3, Vector4, type Material, type Texture } from "three";
import { type SceneAmbientLight, type SceneLight } from "@pointclick-engine/engine-core";
import { DEFAULT_AREA_SOFTNESS, DEFAULT_SPOT_ANGLE, DEFAULT_SPOT_SOFTNESS } from "@pointclick-engine/engine-core/advanced";
import { MAX_SHADER_LIGHTS } from "./backgroundLights";
import type { SpriteRimLight } from "../sprite/character";

/** Lights already filtered by conditions/quality/profiles. It also works outside the runtime. */
export interface SpriteVolumeLighting {
  ambient: SceneAmbientLight;
  lights: readonly SceneLight[];
}

const VARYINGS = /* glsl */ `
varying vec2 vVolumeUv;
varying vec3 vVolumePosition;
`;
const DECLARATIONS = /* glsl */ `
uniform sampler2D uVolumeNormal;
uniform float uVolumeOn;
uniform float uVolumeStrength;
uniform mat3 uVolumeBasis;
uniform vec3 uVolumeAmbient;
uniform int uVolumeCount;
uniform vec3 uVolumePositions[${MAX_SHADER_LIGHTS}];
uniform vec3 uVolumeColors[${MAX_SHADER_LIGHTS}];
uniform vec4 uVolumeParams[${MAX_SHADER_LIGHTS}];
uniform vec3 uVolumeDirections[${MAX_SHADER_LIGHTS}];
uniform vec2 uVolumeAreas[${MAX_SHADER_LIGHTS}];
uniform float uVolumeKinds[${MAX_SHADER_LIGHTS}];
uniform float uVolumeHardness[${MAX_SHADER_LIGHTS}];
uniform sampler2D uVolumeAlpha;
uniform vec3 uVolumeRim;

float volumeHermite(float outer, float inner, float distance) {
  if (outer == inner) return distance <= inner ? 1.0 : 0.0;
  float t = clamp((distance - outer) / (inner - outer), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float volumeAlpha(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture2D(uVolumeAlpha, uv).a;
}
vec3 volumeLight(out vec3 rim) {
  rim = vec3(0.0);
  vec3 n = texture2D(uVolumeNormal, vVolumeUv).rgb * 2.0 - 1.0;
  n.xy *= uVolumeStrength;
  n = length(n) > 0.00001 ? normalize(uVolumeBasis * n) : normalize(uVolumeBasis[2]);
  vec3 sum = uVolumeAmbient;
  vec3 front = normalize(uVolumeBasis[2]);
  float edge = 0.0;
  vec3 edgeNormal = -front;
  if (uVolumeRim.x > 0.0) {
    float left = volumeAlpha(vVolumeUv - vec2(uVolumeRim.y, 0.0));
    float right = volumeAlpha(vVolumeUv + vec2(uVolumeRim.y, 0.0));
    float down = volumeAlpha(vVolumeUv - vec2(0.0, uVolumeRim.z));
    float up = volumeAlpha(vVolumeUv + vec2(0.0, uVolumeRim.z));
    edge = 1.0 - min(min(left, right), min(up, down));
    vec2 outward = vec2(left - right, down - up);
    edgeNormal = normalize(uVolumeBasis * vec3(outward, -0.75));
  }
  for (int i = 0; i < ${MAX_SHADER_LIGHTS}; i++) {
    if (i >= uVolumeCount) break;
    vec4 prm = uVolumeParams[i];
    vec3 delta = uVolumePositions[i] - vVolumePosition;
    float d = length(delta);
    float a = prm.x * pow(volumeHermite(prm.y, 0.0, d), uVolumeHardness[i]);
    if (uVolumeKinds[i] > 1.5) {
      vec2 edge = max(abs(delta.xy) - uVolumeAreas[i], 0.0);
      float da = length(vec3(edge, delta.z));
      a = prm.x * pow(da <= 0.0 ? 1.0 : volumeHermite(prm.y * prm.w, 0.0, da), uVolumeHardness[i]);
    } else if (uVolumeKinds[i] > 0.5 && d > 0.00001) {
      float theta = acos(clamp(dot(-delta / d, uVolumeDirections[i]), -1.0, 1.0));
      a *= volumeHermite(prm.z, prm.z * (1.0 - prm.w), theta);
    }
    float lambert = d > 0.00001 ? max(dot(n, delta / d), 0.0) : 1.0;
    sum += uVolumeColors[i] * a * lambert;
    if (uVolumeRim.x > 0.0 && d > 0.00001) {
      vec3 incoming = delta / d;
      float behind = smoothstep(0.0, 0.2, -dot(front, incoming));
      rim += uVolumeColors[i] * a * behind * edge * max(dot(edgeNormal, incoming), 0.0) * uVolumeRim.x;
    }
  }
  return clamp(sum, 0.0, 1.0);
}
`;

function createUniforms() {
  // Neutral: transparency still comes from the colour alone.
  const normal = new DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  normal.colorSpace = NoColorSpace;
  normal.needsUpdate = true;
  return {
    uVolumeNormal: { value: normal as Texture },
    uVolumeAlpha: { value: normal as Texture },
    uVolumeRim: { value: new Vector3() },
    uVolumeOn: { value: 0 },
    uVolumePlaced: { value: 0 },
    uVolumePlace: { value: new Matrix4() },
    uVolumeStrength: { value: 1 },
    uVolumeBasis: { value: new Matrix3() },
    uVolumeAmbient: { value: new Color(1, 1, 1) },
    uVolumeCount: { value: 0 },
    uVolumePositions: { value: Array.from({ length: MAX_SHADER_LIGHTS }, () => new Vector3()) },
    uVolumeColors: { value: Array.from({ length: MAX_SHADER_LIGHTS }, () => new Color()) },
    uVolumeParams: { value: Array.from({ length: MAX_SHADER_LIGHTS }, () => new Vector4()) },
    uVolumeDirections: { value: Array.from({ length: MAX_SHADER_LIGHTS }, () => new Vector3()) },
    uVolumeAreas: { value: Array.from({ length: MAX_SHADER_LIGHTS }, () => new Vector2()) },
    uVolumeKinds: { value: new Float32Array(MAX_SHADER_LIGHTS) },
    uVolumeHardness: { value: new Float32Array(MAX_SHADER_LIGHTS).fill(1) },
  };
}
export type SpriteVolumeUniforms = ReturnType<typeof createUniforms>;
const states = new WeakMap<Material, { uniforms: SpriteVolumeUniforms; normal: Texture | null }>();

/** Additive patch: it chains with the blur, in either order. */
export function ensureSpriteVolume(material: MeshBasicMaterial): SpriteVolumeUniforms {
  const existing = states.get(material);
  if (existing) return existing.uniforms;
  const uniforms = createUniforms();
  const fallback = uniforms.uVolumeNormal.value;
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    previousCompile.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `${VARYINGS}uniform float uVolumePlaced;\nuniform mat4 uVolumePlace;\n` + shader.vertexShader.replace("#include <begin_vertex>", /* glsl */ `
      #include <begin_vertex>
      vVolumeUv = uv;
      vVolumePosition = uVolumePlaced > 0.5 ? (uVolumePlace * vec4(position, 1.0)).xyz : (modelMatrix * vec4(position, 1.0)).xyz;
    `);
    shader.fragmentShader = VARYINGS + DECLARATIONS + shader.fragmentShader.replace("#include <color_fragment>", /* glsl */ `
      #include <color_fragment>
      if (uVolumeOn > 0.5) {
        vec3 volumeRim;
        diffuseColor.rgb = diffuseColor.rgb * volumeLight(volumeRim) + volumeRim;
      }
    `);
  };
  material.customProgramCacheKey = () => `${previousKey}|sprite-volume-v3`;
  // `dispose` frees the GPU, but Three lets the material be reused; keep the patch.
  material.addEventListener("dispose", () => { fallback.dispose(); });
  states.set(material, { uniforms, normal: null });
  material.needsUpdate = true;
  return uniforms;
}

export function setSpriteNormalFrame(material: MeshBasicMaterial, normal: Texture | null, strength = 1, rim?: SpriteRimLight): void {
  if (!normal && !states.has(material)) return;
  const uniforms = ensureSpriteVolume(material);
  states.get(material)!.normal = normal;
  if (normal) uniforms.uVolumeNormal.value = normal;
  else uniforms.uVolumeOn.value = 0;
  uniforms.uVolumeStrength.value = strength;
  uniforms.uVolumeAlpha.value = material.map ?? uniforms.uVolumeNormal.value;
  const image = material.map?.image as { width?: number; height?: number } | undefined;
  const width = (rim?.width ?? 1.5) / 256;
  uniforms.uVolumeRim.value.set(rim?.strength ?? 0, width * (image?.height ?? 1) / (image?.width ?? 1), width);
}

export function hasSpriteNormalFrame(material: Material): boolean {
  return states.get(material)?.normal != null;
}

/** Where the light finds it, if it is not where it is painted (`standingPlace`). */
export function setSpriteVolumePlace(material: Material, place: Matrix4 | null): void {
  const u = states.get(material)?.uniforms; if (!u) return;
  u.uVolumePlaced.value = place ? 1 : 0; if (place) u.uVolumePlace.value.copy(place);
}

/** Without a map it goes back to the old tint. The base includes the X reflection only once. */
export function updateSpriteVolume(
  material: Material,
  basis: Matrix3,
  lighting: SpriteVolumeLighting | null,
  transmission?: (light: SceneLight) => number,
): boolean {
  const state = states.get(material);
  if (!state?.normal) return false;
  const u = state.uniforms;
  u.uVolumeOn.value = lighting ? 1 : 0;
  if (!lighting) return true;
  u.uVolumeBasis.value.copy(basis);
  u.uVolumeAmbient.value.set(lighting.ambient.color).multiplyScalar(Math.max(0, lighting.ambient.intensity));
  u.uVolumeCount.value = Math.min(MAX_SHADER_LIGHTS, lighting.lights.length);
  for (let i = 0; i < u.uVolumeCount.value; i++) {
    const light = lighting.lights[i];
    u.uVolumePositions.value[i].set(...light.position);
    u.uVolumeColors.value[i].set(light.color);
    const factor = Math.min(1, Math.max(0, transmission?.(light) ?? 1));
    const radius = Math.max(0, light.radius);
    u.uVolumeParams.value[i].set(radius > 0 ? Math.max(0, light.intensity) * factor : 0, radius,
      (light.angle ?? DEFAULT_SPOT_ANGLE) / 2,
      Math.min(1, Math.max(0, light.softness ?? (light.kind === "area" ? DEFAULT_AREA_SOFTNESS : DEFAULT_SPOT_SOFTNESS))));
    const direction = u.uVolumeDirections.value[i].set(...(light.direction ?? [0, 0, 0]));
    direction.normalize();
    u.uVolumeAreas.value[i].set(Math.max(0, light.size?.[0] ?? 0) / 2, Math.max(0, light.size?.[1] ?? 0) / 2);
    u.uVolumeKinds.value[i] = light.kind === "area" ? 2 : light.kind === "spot" && direction.lengthSq() > 0 ? 1 : 0;
    u.uVolumeHardness.value[i] = light.hardness ?? 1;
  }
  return true;
}

/** Orthonormal base of the piece: it does not flatten the relief when the drawing is scaled on the screen. */
export function spriteVolumeBasis(matrix: { elements: ArrayLike<number> }, target = new Matrix3()): Matrix3 {
  const e = matrix.elements;
  const x = Math.hypot(e[0], e[1], e[2]) || 1;
  const y = Math.hypot(e[4], e[5], e[6]) || 1;
  const z = Math.hypot(e[8], e[9], e[10]) || 1;
  return target.set(e[0] / x, e[4] / y, e[8] / z, e[1] / x, e[5] / y, e[9] / z, e[2] / x, e[6] / y, e[10] / z);
}
