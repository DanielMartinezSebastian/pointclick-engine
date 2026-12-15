import { DataTexture, DoubleSide, SRGBColorSpace, ShaderMaterial, Vector2, Vector3, Vector4, type IUniform, type Texture } from "three";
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
 * Foco por capas: con `USE_BLUR` y `uBlur` > 0 cada capa se lee con un disco de `uBlurTaps`
 * muestras (espiral aurea) de radio `uBlur` (UV), con un sesgo de mipmap `uBlurBias` (1 = media
 * resolucion).
 */
const fragmentShader = /* glsl */ `
  #define MAX_LIGHTS ${MAX_SHADER_LIGHTS}
  #ifndef LIGHT_COUNT
  #define LIGHT_COUNT 0
  #endif
  #define MAX_BLUR_TAPS ${MAX_BLUR_TAPS}
  // Desplazamiento maximo del flujo (UV de la imagen): el del prototipo (0.045) rompia cauces estrechos.
  #define FLOW_AMPLITUDE 0.012
  // Variantes (defines, 20.11): cada material compila solo lo que usa. Sin ellas, una capa con luz
  // muestrea solo su imagen: HAS_DARK, DARK_FROM_FRAME, HAS_EMISSIVE, EMISSIVE_FROM_FRAME, HAS_MASK,
  // HAS_FLOW, HAS_DEPTH_MAP, HAS_ATMOSPHERE, HAS_NIGHT_IMAGE y USE_BLUR.
  uniform sampler2D uLit;
  uniform sampler2D uDark;
  uniform sampler2D uEmissive;
  uniform vec3 uAmbientColor;
  uniform float uAmbientIntensity;
  uniform vec2 uSize;
  uniform int uLightCount;
  uniform vec2 uLightPositions[MAX_LIGHTS];
  uniform vec3 uLightColors[MAX_LIGHTS];
  uniform vec4 uLightParams[MAX_LIGHTS];
  uniform vec3 uLightDirections[MAX_LIGHTS];
  // Grupos (ADR-0016): mascara de bits de cada luz y bit del grupo de esta capa (1 = interior).
  uniform float uLightGroups[MAX_LIGHTS];
  uniform float uGroupBit;
  uniform vec2 uBlur;
  uniform int uBlurTaps;
  uniform float uBlurBias;
  uniform float uLayerOpacity;
  uniform vec4 uRegion;
  uniform vec2 uContentShift;
  uniform vec2 uClipShift;
  uniform sampler2D uMask;
  uniform sampler2D uDepthMap;
  // Atmosfera del grupo (ADR-0016): niebla (color; densidad, near, far), tinte (rgb, fuerza),
  // exposicion, saturacion y noche, la profundidad del plano y su variante de noche.
  uniform vec3 uFogColor;
  uniform vec3 uFogParams;
  uniform vec4 uTint;
  uniform vec3 uGrade;
  uniform float uPlaneDepth;
  uniform sampler2D uNightMap;
  uniform sampler2D uFlowMap;
  uniform float uFlowPhase;
  uniform float uFlowPulse;
  varying vec2 vUv;

  vec4 sampleLayer(sampler2D tex, vec2 uv) {
  #ifndef USE_BLUR
    return texture2D(tex, uv);
  #else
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
  #endif
  }

  // Sin nightImage, la noche multiplica por esto (NIGHT_FALLBACK del core).
  #define NIGHT_FALLBACK vec3(0.22, 0.26, 0.38)
  vec3 gradeColor(vec3 c) {
    vec3 tinted = mix(c, c * uTint.rgb, uTint.a);
    vec3 exposed = tinted * uGrade.x;
    float luma = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luma), exposed, uGrade.y);
  }

  float hermite(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
  }

  // Capa viva (ADR-0015): la imagen fluye a lo largo del mapa (rg = direccion, b = fuerza) con dos
  // fases desfasadas medio ciclo que se mezclan para que no se note el salto (prototipo /lab/magma).
  vec4 sampleFlow(vec2 uv) {
  #ifndef HAS_FLOW
    return sampleLayer(uLit, uv);
  #else
    vec4 f = texture2D(uFlowMap, uv);
    vec2 dir = f.rg * 2.0 - 1.0;
    float phase = fract(uFlowPhase);
    float other = fract(phase + 0.5);
    vec4 a = sampleLayer(uLit, clamp(uv - dir * phase * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 b = sampleLayer(uLit, clamp(uv - dir * other * FLOW_AMPLITUDE * f.b, 0.001, 0.999));
    vec4 c = mix(a, b, abs(phase - 0.5) * 2.0);
    c.rgb *= 1.0 + f.b * uFlowPulse;
    return c;
  #endif
  }

  void main() {
    // Planos (ADR-0015): el contenido se desplaza uContentShift (UV) y el recorte uClipShift.
    // Fuera de la imagen desplazada no hay nada. Las luces se calculan sobre el contenido, asi que
    // siguen al plano. Sin desplazamiento ni mascara, es el plano de siempre.
    // Profundidad de este pixel respecto a la del plano (1 sin mapa): la usa la niebla.
    float depthFactor = 1.0;
  #ifdef HAS_DEPTH_MAP
    // Parallax por pixel (20.15): cada fragmento se desplaza segun su gris (0 = con el fondo,
    // 1 = el depth del plano). Dos pasos: se lee la profundidad donde caeria el pixel y se
    // corrige, para que los bordes entre profundidades no se rasguen.
    float d0 = texture2D(uDepthMap, clamp(vUv - uContentShift, 0.0, 1.0)).r;
    float d1 = texture2D(uDepthMap, clamp(vUv - uContentShift * d0, 0.0, 1.0)).r;
    vec2 uv = vUv - uContentShift * d1;
    depthFactor = d1;
  #else
    vec2 uv = vUv - uContentShift;
  #endif
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    // El recorte va en coordenadas del encuadre (uRegion lleva el plano a su sitio en el).
    vec2 frameUv = vec2(uRegion.x + vUv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + vUv.y * uRegion.w);
  #ifdef HAS_MASK
    float maskAlpha = texture2D(uMask, frameUv - uClipShift).r;
  #else
    float maskAlpha = 1.0;
  #endif
    vec4 lit = sampleFlow(uv);
    vec2 sceneUv = vec2(uRegion.x + uv.x * uRegion.z, 1.0 - uRegion.y - uRegion.w + uv.y * uRegion.w);
    vec2 p = (sceneUv - 0.5) * uSize;
    float total = uAmbientIntensity;
    vec3 sum = uAmbientColor * uAmbientIntensity;
    // Bucle de longitud fija (LIGHT_COUNT, define): el compilador lo desenrolla; con un break segun
    // un uniforme, los renderers de software lo ejecutan mucho mas lento (20.11).
    for (int i = 0; i < LIGHT_COUNT; i++) {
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
      // Solo si la luz llega al grupo de esta capa (el bit uGroupBit de su mascara).
      a *= mod(floor(uLightGroups[i] / uGroupBit + 0.001), 2.0);
      sum += uLightColors[i] * a;
      total += a;
    }
    float light = min(1.0, total);
    vec3 color = total > 0.0 ? sum / total : uAmbientColor;
    // Una capa recortada del fondo usa las capas oscura y emisiva del fondo en su sitio del encuadre.
  #if defined(HAS_EMISSIVE) && defined(EMISSIVE_FROM_FRAME)
    vec3 e3 = sampleLayer(uEmissive, sceneUv).rgb;
  #elif defined(HAS_EMISSIVE)
    vec3 e3 = sampleLayer(uEmissive, uv).rgb;
  #else
    vec3 e3 = vec3(0.0);
  #endif
    float emissive = max(e3.r, max(e3.g, e3.b));
  #if defined(HAS_DARK) && defined(DARK_FROM_FRAME)
    vec3 dark = sampleLayer(uDark, sceneUv).rgb;
  #elif defined(HAS_DARK)
    vec3 dark = sampleLayer(uDark, uv).rgb;
  #else
    vec3 dark = vec3(0.0);
  #endif
    vec3 shaded = lit.rgb * mix(color, vec3(1.0), emissive);
    vec3 outColor = mix(dark, shaded, clamp(light + emissive, 0.0, 1.0));
  #ifdef HAS_ATMOSPHERE
    // Atmosfera del grupo (ADR-0016, applyAtmosphere del core): tinte, exposicion y saturacion;
    // la noche (su variante o, sin ella, oscurecer y enfriar), que no toca lo emisivo; la niebla
    // por la profundidad del pixel.
    outColor = gradeColor(outColor);
  #ifdef HAS_NIGHT_IMAGE
    vec3 nightLit = sampleLayer(uNightMap, uv).rgb;
    vec3 nightColor = gradeColor(mix(dark, nightLit * mix(color, vec3(1.0), emissive), clamp(light + emissive, 0.0, 1.0)));
  #else
    vec3 nightColor = outColor * NIGHT_FALLBACK;
  #endif
    outColor = mix(outColor, nightColor, uGrade.z * (1.0 - clamp(emissive, 0.0, 1.0)));
    float fogDistance = max(0.0, -uPlaneDepth * depthFactor);
    float fogT = clamp((fogDistance - uFogParams.y) / max(1e-6, uFogParams.z - uFogParams.y), 0.0, 1.0);
    outColor = mix(outColor, uFogColor, clamp(uFogParams.x, 0.0, 1.0) * fogT);
  #endif
    gl_FragColor = vec4(outColor, lit.a * uLayerOpacity * inside * maskAlpha);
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
  uLightGroups: IUniform<Float32Array>;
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
    uLightGroups: { value: data.groups },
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

/**
 * Ajusta la variante del material al numero de luces de este frame (`uLightCount` de los
 * uniformes compartidos). Solo recompila cuando cambia: three guarda un programa por variante, asi
 * que volver a un numero ya visto es inmediato.
 */
export function syncLightCount(material: ShaderMaterial): void {
  const count = String(Math.max(0, Math.min(MAX_SHADER_LIGHTS, material.uniforms.uLightCount?.value ?? 0)));
  if (material.defines.LIGHT_COUNT === count) return;
  material.defines.LIGHT_COUNT = count;
  material.needsUpdate = true;
}

/** Defines de la variante del shader que necesita una capa. Puro. */
export function lightingDefines(layers: {
  dark?: Texture | null;
  emissive?: Texture | null;
  mask?: Texture | null;
  flow?: Texture | null;
  depthMap?: Texture | null;
  atmosphere?: boolean;
  night?: Texture | null;
  darkFromFrame?: boolean;
  emissiveFromFrame?: boolean;
  blur?: boolean;
}): Record<string, string> {
  const defines: Record<string, string> = { LIGHT_COUNT: "0" };
  if (layers.dark) defines.HAS_DARK = "";
  if (layers.dark && layers.darkFromFrame) defines.DARK_FROM_FRAME = "";
  if (layers.emissive) defines.HAS_EMISSIVE = "";
  if (layers.emissive && layers.emissiveFromFrame) defines.EMISSIVE_FROM_FRAME = "";
  if (layers.mask) defines.HAS_MASK = "";
  if (layers.flow) defines.HAS_FLOW = "";
  if (layers.depthMap) defines.HAS_DEPTH_MAP = "";
  if (layers.atmosphere) defines.HAS_ATMOSPHERE = "";
  if (layers.atmosphere && layers.night) defines.HAS_NIGHT_IMAGE = "";
  if (layers.blur) defines.USE_BLUR = "";
  return defines;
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
    /** Mapa de profundidad de un plano (20.15): gris por pixel, 0 = con el fondo, 1 = `depth`. */
    depthMap?: Texture | null;
    /** Compila el paso de atmosfera (ADR-0016): el plano es de un grupo con `atmosphere`. */
    atmosphere?: boolean;
    /** Variante de noche de la imagen (`nightImage`); solo con `atmosphere`. */
    night?: Texture | null;
    /** Bit del grupo de la capa (`groupBit`); por defecto 1, el interior. */
    groupBit?: number;
    /**
     * `dark` es la version oscura del fondo entero: se lee en la posicion del encuadre, no en la
     * de la capa (capas y planos recortados del fondo sin version oscura propia).
     */
    darkFromFrame?: boolean;
    /** Igual que `darkFromFrame`, para `emissive` (la mascara emisiva del fondo entero). */
    emissiveFromFrame?: boolean;
    /**
     * Compila el desenfoque del foco por capas (`uBlur`). Sin el, cada textura se lee una vez.
     * Solo hace falta mientras el foco por capas esta activo.
     */
    blur?: boolean;
  },
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: lightingDefines(layers),
    uniforms: {
      ...shared,
      uLit: { value: asColorTexture(layers.lit) },
      uDark: { value: layers.dark ? asColorTexture(layers.dark) : black() },
      uEmissive: { value: layers.emissive ?? black() },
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
      uDepthMap: { value: layers.depthMap ?? black() },
      // Grupo y atmosfera (ADR-0016); neutros por defecto. Los pone el plano cada frame.
      uGroupBit: { value: layers.groupBit ?? 1 },
      uFogColor: { value: new Vector3(1, 1, 1) },
      uFogParams: { value: new Vector3(0, 0, 1) },
      uTint: { value: new Vector4(1, 1, 1, 0) },
      uGrade: { value: new Vector3(1, 1, 0) },
      uPlaneDepth: { value: 0 },
      uNightMap: { value: layers.night ? asColorTexture(layers.night) : black() },
      // Capa viva: fase del flujo (ciclos) y latido del brillo, los pone el plano cada frame.
      uFlowMap: { value: layers.flow ?? black() },
      uFlowPhase: { value: 0 },
      uFlowPulse: { value: 0 },
    },
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: layers.transparent ?? false,
  });
}
