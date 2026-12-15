import { DataTexture, DoubleSide, SRGBColorSpace, ShaderMaterial, Vector2, Vector4, type IUniform, type Texture } from "three";
import { parseHexColor, type SceneLighting } from "@pointclick-engine/engine-core";

import { MAX_SHADER_LIGHTS, type LightUniformData } from "./backgroundLights";
import { MAX_BLUR_TAPS } from "./cameraEffects";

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
 *               (area: intensidad * caida desde el borde del rectangulo, ver `lightContribution`)
 *   total     = ambiente + sum(a_i);  luz = min(1, total)
 *   color     = (color_ambiente * ambiente + sum(color_i * a_i)) / total
 *   pixel     = mix(oscuro, lit * color, clamp(luz + emisivo, 0, 1))
 * Sin version oscura pintada, `oscuro` es negro: sin luces queda `lit * ambiente`. Lo emisivo se
 * ve tal cual (sin teñir) y no se apaga. Con ambiente blanco a 1 y sin luces, el plano sale tal
 * cual: asi lo usa el foco por capas en una escena sin `lighting`.
 *
 * Foco por capas: con `uBlur` > 0 cada capa se lee con un disco de `uBlurTaps` muestras (espiral
 * aurea) de radio `uBlur` (UV), con un sesgo de mipmap `uBlurBias` (1 = media resolucion).
 */
const fragmentShader = /* glsl */ `
  #define MAX_LIGHTS ${MAX_SHADER_LIGHTS}
  #define MAX_BLUR_TAPS ${MAX_BLUR_TAPS}
  // Desplazamiento maximo del flujo (UV de la imagen): el del prototipo (0.045) rompia cauces estrechos.
  #define FLOW_AMPLITUDE 0.012
  uniform sampler2D uLit;
  uniform sampler2D uDark;
  uniform sampler2D uEmissive;
  uniform float uHasDark;
  uniform float uDarkFromFrame;
  uniform float uHasEmissive;
  uniform float uEmissiveFromFrame;
  uniform vec3 uAmbientColor;
  uniform float uAmbientIntensity;
  uniform vec2 uSize;
  uniform int uLightCount;
  uniform vec2 uLightPositions[MAX_LIGHTS];
  uniform vec3 uLightColors[MAX_LIGHTS];
  uniform vec4 uLightParams[MAX_LIGHTS];
  uniform vec3 uLightDirections[MAX_LIGHTS];
  uniform vec2 uBlur;
  uniform int uBlurTaps;
  uniform float uBlurBias;
  uniform float uLayerOpacity;
  uniform vec4 uRegion;
  uniform vec2 uContentShift;
  uniform vec2 uClipShift;
  uniform sampler2D uMask;
  uniform float uHasMask;
  uniform sampler2D uFlowMap;
  uniform float uHasFlow;
  uniform float uFlowPhase;
  uniform float uFlowPulse;
  varying vec2 vUv;

  vec4 sampleLayer(sampler2D tex, vec2 uv) {
    if (uBlur.x <= 0.0 && uBlur.y <= 0.0) return texture2D(tex, uv);
    vec4 acc = texture2D(tex, uv, uBlurBias);
    float n = 1.0;
    for (int i = 0; i < MAX_BLUR_TAPS; i++) {
      if (i >= uBlurTaps) break;
      float fi = float(i);
      float r = sqrt((fi + 0.5) / float(uBlurTaps));
      float a = fi * 2.39996323;
      acc += texture2D(tex, uv + vec2(cos(a), sin(a)) * r * uBlur, uBlurBias);
      n += 1.0;
    }
    return acc / n;
  }

  float hermite(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  // Capa viva (ADR-0015): la imagen fluye a lo largo del mapa (rg = direccion, b = fuerza) con dos
  // fases desfasadas medio ciclo que se mezclan para que no se note el salto (prototipo /lab/magma).
  vec4 sampleFlow(vec2 uv) {
    if (uHasFlow < 0.5) return sampleLayer(uLit, uv);
    vec4 f = texture2D(uFlowMap, uv);
    vec2 dir = f.rg * 2.0 - 1.0;
    float phase = fract(uFlowPhase);
    float other = fract(phase + 0.5);
    vec4 a = sampleLayer(uLit, clamp(uv - dir * phase * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 b = sampleLayer(uLit, clamp(uv - dir * other * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 c = mix(a, b, abs(phase - 0.5) * 2.0);
    c.rgb *= 1.0 + f.b * uFlowPulse;
    return c;
  }

  void main() {
    // Planos (ADR-0015): el contenido se desplaza uContentShift (UV) y el recorte uClipShift.
    // Fuera de la imagen desplazada no hay nada. Las luces se calculan sobre el contenido, asi que
    // siguen al plano. Sin desplazamiento ni mascara, es el plano de siempre.
    vec2 uv = vUv - uContentShift;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // El recorte va en coordenadas del encuadre (uRegion lleva el plano a su sitio en el).
    vec2 frameUv = vec2(uRegion.x + vUv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + vUv.y * uRegion.w);
    float maskAlpha = uHasMask > 0.5 ? texture2D(uMask, frameUv - uClipShift).r : 1.0;
    vec4 lit = sampleFlow(uv);
    vec2 sceneUv = vec2(uRegion.x + uv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + uv.y * uRegion.w);
    vec2 p = (sceneUv - 0.5) * uSize;
    float total = uAmbientIntensity;
    vec3 sum = uAmbientColor * uAmbientIntensity;
    for (int i = 0; i < MAX_LIGHTS; i++) {
      if (i >= uLightCount) break;
      vec4 prm = uLightParams[i];
      vec2 toPoint = p - uLightPositions[i];
      vec3 dir = uLightDirections[i];
      float a;
      if (dir.z > 1.5) {
        // Area: distancia al rectangulo (semi-tamano en dir.xy) y caida a lo largo de radio * suavidad.
        float da = length(max(abs(toPoint) - dir.xy, 0.0));
        float reach = prm.y * prm.w;
        float areaFalloff = da <= 0.0 ? 1.0 : (reach > 0.0 ? hermite(reach, 0.0, da) : 0.0);
        a = prm.x * areaFalloff;
      } else {
        float d = length(toPoint);
        float falloff = hermite(prm.y, 0.0, d);
        float cone = 1.0;
        if (dir.z > 0.5 && d > 0.0) {
          float theta = acos(clamp(dot(toPoint / d, dir.xy), -1.0, 1.0));
          float halfAngle = prm.z;
          float inner = halfAngle * (1.0 - prm.w);
          cone = inner >= halfAngle ? step(theta, halfAngle) : hermite(halfAngle, inner, theta);
        }
        a = prm.x * falloff * cone;
      }
      sum += uLightColors[i] * a;
      total += a;
    }
    float light = min(1.0, total);
    vec3 color = total > 0.0 ? sum / total : uAmbientColor;
    vec3 e3 = uHasEmissive > 0.5 ? sampleLayer(uEmissive, uEmissiveFromFrame > 0.5 ? sceneUv : uv).rgb : vec3(0.0);
    float emissive = max(e3.r, max(e3.g, e3.b));
    // Una capa recortada del fondo usa la version oscura del fondo en su sitio del encuadre.
    vec3 dark = uHasDark > 0.5 ? sampleLayer(uDark, uDarkFromFrame > 0.5 ? sceneUv : uv).rgb : vec3(0.0);
    vec3 shaded = lit.rgb * mix(color, vec3(1.0), emissive);
    gl_FragColor = vec4(mix(dark, shaded, clamp(light + emissive, 0.0, 1.0)), lit.a * uLayerOpacity * inside * maskAlpha);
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

/** Luz neutra: ambiente blanco a 1 y sin luces (el plano se ve tal cual; para el foco sin luz). */
export function setNeutralUniforms(shared: SharedLightingUniforms): void {
  shared.uAmbientColor.value.set([1, 1, 1]);
  shared.uAmbientIntensity.value = 1;
  shared.uLightCount.value = 0;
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
/**
 * Las imagenes de color van en sRGB. R3F lo marca solo en las texturas que recibe por JSX
 * (`map={...}`); en un uniform hay que hacerlo a mano, o el plano sale lavado.
 */
function asColorTexture(texture: Texture): Texture {
  if (texture.colorSpace !== SRGBColorSpace) {
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  }
  return texture;
}

export function createLightingMaterial(
  shared: SharedLightingUniforms,
  layers: {
    lit: Texture;
    dark?: Texture | null;
    emissive?: Texture | null;
    transparent?: boolean;
    rect?: [number, number, number, number];
    /** Recorte de un plano de escena (blanco = visible). */
    mask?: Texture | null;
    /** Mapa de flujo de una capa viva (rg = direccion en UV, b = fuerza). */
    flow?: Texture | null;
    /**
     * `dark` es la version oscura del fondo entero: se lee en la posicion del encuadre, no en la
     * de la capa (capas y planos recortados del fondo sin version oscura propia).
     */
    darkFromFrame?: boolean;
    /** Igual que `darkFromFrame`, para `emissive` (la mascara emisiva del fondo entero). */
    emissiveFromFrame?: boolean;
  },
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...shared,
      uLit: { value: asColorTexture(layers.lit) },
      uDark: { value: layers.dark ? asColorTexture(layers.dark) : black() },
      uEmissive: { value: layers.emissive ?? black() },
      uHasDark: { value: layers.dark ? 1 : 0 },
      uDarkFromFrame: { value: layers.darkFromFrame ? 1 : 0 },
      uEmissiveFromFrame: { value: layers.emissiveFromFrame ? 1 : 0 },
      uHasEmissive: { value: layers.emissive ? 1 : 0 },
      // Propios de cada material: el radio depende de la capa (fondo o primer plano).
      uBlur: { value: new Vector2(0, 0) },
      uBlurTaps: { value: 12 },
      uBlurBias: { value: 0 },
      uLayerOpacity: { value: 1 },
      uRegion: { value: new Vector4(...(layers.rect ?? [0, 0, 1, 1])) },
      // Propios de un plano de escena (ADR-0015): desplazamiento del contenido y del recorte, en UV.
      uContentShift: { value: new Vector2(0, 0) },
      uClipShift: { value: new Vector2(0, 0) },
      uMask: { value: layers.mask ?? black() },
      uHasMask: { value: layers.mask ? 1 : 0 },
      // Capa viva: fase del flujo (ciclos) y latido del brillo, los pone el plano cada frame.
      uFlowMap: { value: layers.flow ?? black() },
      uHasFlow: { value: layers.flow ? 1 : 0 },
      uFlowPhase: { value: 0 },
      uFlowPulse: { value: 0 },
    },
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: layers.transparent ?? false,
  });
}
