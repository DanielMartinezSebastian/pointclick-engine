import { DataTexture, DoubleSide, ShaderMaterial, Vector2, type IUniform, type Texture } from "three";
import { parseHexColor, type SceneLighting } from "@pointclick-engine/engine-core";

import { MAX_SHADER_LIGHTS, type LightUniformData } from "./backgroundLights";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Composicion de ADR-0012, con la formula de `evaluateLight` del core en el plano del fondo:
 *   a_i       = intensidad * smoothstep(radio, 0, d) * cono
 *   total     = ambiente + sum(a_i);  luz = min(1, total)
 *   color     = (color_ambiente * ambiente + sum(color_i * a_i)) / total
 *   pixel     = mix(oscuro, lit * color, clamp(luz + emisivo, 0, 1))
 * Sin version oscura pintada, `oscuro` es negro: sin luces queda `lit * ambiente`. Lo emisivo se
 * ve tal cual (sin teñir) y no se apaga.
 */
const fragmentShader = /* glsl */ `
  #define MAX_LIGHTS ${MAX_SHADER_LIGHTS}
  uniform sampler2D uLit;
  uniform sampler2D uDark;
  uniform sampler2D uEmissive;
  uniform float uHasDark;
  uniform float uHasEmissive;
  uniform vec3 uAmbientColor;
  uniform float uAmbientIntensity;
  uniform vec2 uSize;
  uniform int uLightCount;
  uniform vec2 uLightPositions[MAX_LIGHTS];
  uniform vec3 uLightColors[MAX_LIGHTS];
  uniform vec4 uLightParams[MAX_LIGHTS];
  uniform vec3 uLightDirections[MAX_LIGHTS];
  varying vec2 vUv;

  float hermite(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  void main() {
    vec4 lit = texture2D(uLit, vUv);
    vec2 p = (vUv - 0.5) * uSize;
    float total = uAmbientIntensity;
    vec3 sum = uAmbientColor * uAmbientIntensity;
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec4 prm = uLightParams[i];
      vec2 toPoint = p - uLightPositions[i];
      float d = length(toPoint);
      float falloff = hermite(prm.y, 0.0, d);
      float cone = 1.0;
      vec3 dir = uLightDirections[i];
      if (dir.z > 0.5 && d > 0.0) {
        float theta = acos(clamp(dot(toPoint / d, dir.xy), -1.0, 1.0));
        float halfAngle = prm.z;
        float inner = halfAngle * (1.0 - prm.w);
        cone = inner >= halfAngle ? step(theta, halfAngle) : hermite(halfAngle, inner, theta);
      }
      float a = prm.x * falloff * cone;
      sum += uLightColors[i] * a;
      total += a;
    }
    float light = min(1.0, total);
    vec3 color = total > 0.0 ? sum / total : uAmbientColor;
    vec3 e3 = uHasEmissive > 0.5 ? texture2D(uEmissive, vUv).rgb : vec3(0.0);
    float emissive = max(e3.r, max(e3.g, e3.b));
    vec3 dark = uHasDark > 0.5 ? texture2D(uDark, vUv).rgb : vec3(0.0);
    vec3 shaded = lit.rgb * mix(color, vec3(1.0), emissive);
    gl_FragColor = vec4(mix(dark, shaded, clamp(light + emissive, 0.0, 1.0)), lit.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

let blackTexture: DataTexture | null = null;
/** Textura negra de 1x1 para los samplers sin imagen. */
function black(): DataTexture {
  if (!blackTexture) {
    blackTexture = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    blackTexture.needsUpdate = true;
  }
  return blackTexture;
}

/** Uniformes compartidos por el fondo y sus capas: ambiente, tamano del plano y luces. */
export type SharedLightingUniforms = {
  uAmbientColor: IUniform<Float32Array>;
  uAmbientIntensity: IUniform<number>;
  uSize: IUniform<Vector2>;
  uLightCount: IUniform<number>;
  uLightPositions: IUniform<Float32Array>;
  uLightColors: IUniform<Float32Array>;
  uLightParams: IUniform<Float32Array>;
  uLightDirections: IUniform<Float32Array>;
};

export function createSharedLightingUniforms(data: LightUniformData): SharedLightingUniforms {
  return {
    uAmbientColor: { value: new Float32Array([1, 1, 1]) },
    uAmbientIntensity: { value: 1 },
    uSize: { value: new Vector2(1, 1) },
    uLightCount: { value: 0 },
    uLightPositions: { value: data.positions },
    uLightColors: { value: data.colors },
    uLightParams: { value: data.params },
    uLightDirections: { value: data.directions },
  };
}

/** Copia el ambiente de la escena a los uniformes (un color no valido cuenta como blanco). */
export function setAmbientUniforms(shared: SharedLightingUniforms, lighting: SceneLighting): void {
  const c = parseHexColor(lighting.ambient.color) ?? [1, 1, 1];
  shared.uAmbientColor.value.set(c);
  shared.uAmbientIntensity.value = Math.max(0, lighting.ambient.intensity);
}

/**
 * Material con luz para un plano del fondo o de una capa. Comparte los objetos de `shared`, asi
 * que actualizar sus valores una vez por frame ilumina a la vez el fondo y todas sus capas.
 */
export function createLightingMaterial(
  shared: SharedLightingUniforms,
  layers: { lit: Texture; dark?: Texture | null; emissive?: Texture | null; transparent?: boolean },
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...shared,
      uLit: { value: layers.lit },
      uDark: { value: layers.dark ?? black() },
      uEmissive: { value: layers.emissive ?? black() },
      uHasDark: { value: layers.dark ? 1 : 0 },
      uHasEmissive: { value: layers.emissive ? 1 : 0 },
    },
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: layers.transparent ?? false,
  });
}
